import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { CacheService } from '../../../../core/cache/cache.service';
import { AI_MODELS } from '../../../../core/ai/constants/ai.constants';
import {
  AiIncompleteResponseError,
  AiInvalidOutputError,
  AiRefusalError,
  AiUnavailableError,
} from '../../../../core/ai/errors/ai/ai.errors';
import { AnthropicService } from '../../../../core/ai/services/anthropic/anthropic.service';
import {
  GENERATE_PRODUCT_LANDING_JOB,
  PRODUCT_LANDING_QUEUE,
} from '../../../../core/queue/constants/queue.constants';
import { isEmailQueueEnabled } from '../../../../core/queue/helpers/queue/queue.helpers';
import { PRODUCT_AI_LANDING_MESSAGES } from '../../constants/product-ai-landing-messages.constants';
import {
  PRODUCT_AI_LANDING_EFFORT,
  PRODUCT_AI_LANDING_ERROR_CODES,
  PRODUCT_AI_LANDING_FEATURE,
  PRODUCT_AI_LANDING_JOB_OPTIONS,
  PRODUCT_AI_LANDING_MAX_TOKENS,
  PRODUCT_AI_LANDING_SCHEMA,
  PRODUCT_AI_LANDING_STALE_PENDING_MINUTES,
  PRODUCT_AI_LANDING_SYSTEM_PROMPT,
} from '../../constants/product-ai-landing.constants';
import { ProductAiLandingStatus } from '../../entities/enums/product-ai-landing.enum';
import { ProductAiLanding } from '../../entities/product-ai-landing.entity';
import { Product } from '../../entities/product.entity';
import {
  buildAiLandingInput,
  getAiLandingImageUrls,
  parseAiLandingContent,
} from '../../helpers/product-ai-landing/product-ai-landing.helpers';
import type {
  ProductAiLandingErrorCode,
  ProductAiLandingJobData,
  ProductAiLandingResultUpdate,
} from '../../models/product-ai-landing.models';
import { ProductAiLandingRepository } from '../../repositories/product-ai-landing/product-ai-landing.repository';
import { ProductRepository } from '../../repositories/product/admin/product.repository';

const MS_PER_MINUTE = 60_000;

/**
 * AI landings of products. Generation runs in the background (BullMQ or
 * in-process); each request is identified by `requestedAt`, so only the
 * latest one is ever written.
 */
@Injectable()
export class ProductAiLandingService {
  private readonly logger = new Logger(ProductAiLandingService.name);

  constructor(
    private readonly productAiLandingRepository: ProductAiLandingRepository,
    private readonly productRepository: ProductRepository,
    private readonly anthropicService: AnthropicService,
    private readonly cacheService: CacheService,
    // Optional: the queue provider only exists when BullMQ is enabled.
    @Optional()
    @InjectQueue(PRODUCT_LANDING_QUEUE)
    private readonly landingQueue: Queue<ProductAiLandingJobData> | null = null,
  ) {}

  /**
   * Starts a generation after the flag was switched on. Never throws, so it
   * can't fail the product create/update; does nothing without AI.
   */
  async requestGeneration(
    product: Pick<Product, 'id' | 'shopId'>,
  ): Promise<void> {
    if (!this.anthropicService.isEnabled()) {
      return;
    }

    try {
      await this.startGeneration(product);
    } catch (error) {
      this.logFailure(product.id, 'schedule', error);
    }
  }

  /** Admin "regenerate": validates the state, then starts a generation. */
  async regenerateLanding(productId: string): Promise<ProductAiLanding | null> {
    const product = await this.productRepository.findById(productId);

    if (!product.useAiLanding) {
      throw new BadRequestException(PRODUCT_AI_LANDING_MESSAGES.DISABLED);
    }

    if (!this.anthropicService.isEnabled()) {
      throw new ServiceUnavailableException(
        PRODUCT_AI_LANDING_MESSAGES.AI_UNAVAILABLE,
      );
    }

    const current =
      await this.productAiLandingRepository.findByProductId(productId);

    if (current && this.isGenerationInProgress(current)) {
      throw new ConflictException(PRODUCT_AI_LANDING_MESSAGES.ALREADY_PENDING);
    }

    await this.startGeneration(product);

    return this.productAiLandingRepository.findByProductId(productId);
  }

  /**
   * Generates and stores the landing of one request. Throws on transient
   * failures so the queue retries; permanent ones are recorded as failed.
   */
  async generateLanding(productId: string, requestedAt: Date): Promise<void> {
    const current =
      await this.productAiLandingRepository.findByProductId(productId);

    // A newer request superseded this one (or the product is gone).
    if (current?.requestedAt.getTime() !== requestedAt.getTime()) {
      return;
    }

    const product = await this.productRepository.findById(productId);
    const update = await this.createLanding(product);

    await this.applyResult(product.shopId, productId, requestedAt, update);
  }

  /** Called when retries ran out, so the request doesn't stay pending. */
  async failGeneration(productId: string, requestedAt: Date): Promise<void> {
    const current =
      await this.productAiLandingRepository.findByProductId(productId);

    if (!current) {
      return;
    }

    await this.applyResult(current.shopId, productId, requestedAt, {
      status: ProductAiLandingStatus.FAILED,
      errorCode: PRODUCT_AI_LANDING_ERROR_CODES.ERROR,
    });
  }

  private async startGeneration(
    product: Pick<Product, 'id' | 'shopId'>,
  ): Promise<void> {
    const requestedAt = new Date();

    await this.productAiLandingRepository.upsertPending(
      product.id,
      product.shopId,
      requestedAt,
    );

    if (isEmailQueueEnabled() && this.landingQueue) {
      await this.landingQueue.add(
        GENERATE_PRODUCT_LANDING_JOB,
        { productId: product.id, requestedAt: requestedAt.toISOString() },
        // jobId per request: a regeneration is a new job, a repeat is not.
        {
          ...PRODUCT_AI_LANDING_JOB_OPTIONS,
          jobId: `${product.id}:${requestedAt.getTime()}`,
        },
      );
      return;
    }

    void this.generateLanding(product.id, requestedAt).catch(
      async (error: unknown) => {
        this.logFailure(product.id, 'inline', error);
        await this.failGeneration(product.id, requestedAt).catch(
          (failError: unknown) =>
            this.logFailure(product.id, 'mark-failed', failError),
        );
      },
    );
  }

  private isGenerationInProgress(landing: ProductAiLanding): boolean {
    const ageMs = Date.now() - landing.requestedAt.getTime();

    return (
      landing.status === ProductAiLandingStatus.PENDING &&
      ageMs < PRODUCT_AI_LANDING_STALE_PENDING_MINUTES * MS_PER_MINUTE
    );
  }

  private async createLanding(
    product: Product,
  ): Promise<ProductAiLandingResultUpdate> {
    const imageCount = getAiLandingImageUrls(product).length;

    try {
      const { data, model } = await this.anthropicService.generateStructured({
        context: {
          feature: PRODUCT_AI_LANDING_FEATURE,
          shopId: product.shopId,
        },
        model: AI_MODELS.SMART,
        system: PRODUCT_AI_LANDING_SYSTEM_PROMPT,
        input: buildAiLandingInput(product),
        schema: PRODUCT_AI_LANDING_SCHEMA,
        parse: (value) => parseAiLandingContent(value, imageCount),
        effort: PRODUCT_AI_LANDING_EFFORT,
        maxTokens: PRODUCT_AI_LANDING_MAX_TOKENS,
      });

      return {
        status: ProductAiLandingStatus.READY,
        content: data,
        model,
        errorCode: null,
        generatedAt: new Date(),
      };
    } catch (error) {
      const errorCode = this.toPermanentErrorCode(error);

      if (!errorCode) {
        throw error;
      }

      return { status: ProductAiLandingStatus.FAILED, errorCode };
    }
  }

  /** Errors a retry would not fix; null for transient ones. */
  private toPermanentErrorCode(
    error: unknown,
  ): ProductAiLandingErrorCode | null {
    if (error instanceof AiRefusalError) {
      return PRODUCT_AI_LANDING_ERROR_CODES.REFUSED;
    }

    if (error instanceof AiInvalidOutputError) {
      return PRODUCT_AI_LANDING_ERROR_CODES.INVALID_OUTPUT;
    }

    if (error instanceof AiIncompleteResponseError) {
      return PRODUCT_AI_LANDING_ERROR_CODES.INCOMPLETE;
    }

    if (error instanceof AiUnavailableError) {
      return PRODUCT_AI_LANDING_ERROR_CODES.UNAVAILABLE;
    }

    return null;
  }

  private async applyResult(
    shopId: string,
    productId: string,
    requestedAt: Date,
    update: ProductAiLandingResultUpdate,
  ): Promise<void> {
    const applied = await this.productAiLandingRepository.applyResult(
      productId,
      requestedAt,
      update,
    );

    if (!applied) {
      return;
    }

    this.logger.log(
      `Landing of product ${productId}: ${update.status}${
        update.errorCode ? ` (${update.errorCode})` : ''
      }`,
    );
    await this.cacheService.invalidate(shopId);
  }

  /** Logs ids and error messages only, never product data. */
  private logFailure(productId: string, mode: string, error: unknown): void {
    this.logger.error(
      `Landing generation of product ${productId} failed (${mode}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
