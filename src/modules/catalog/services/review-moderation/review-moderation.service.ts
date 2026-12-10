import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  AiRefusalError,
  AiUnavailableError,
} from '../../../../core/ai/errors/ai/ai.errors';
import { AnthropicService } from '../../../../core/ai/services/anthropic/anthropic.service';
import {
  MODERATE_REVIEW_JOB,
  REVIEW_MODERATION_QUEUE,
} from '../../../../core/queue/constants/queue.constants';
import { isEmailQueueEnabled } from '../../../../core/queue/helpers/queue/queue.helpers';
import { PRODUCT_REVIEW_MESSAGES } from '../../constants/product-review-messages.constants';
import {
  REVIEW_MODERATION_EFFORT,
  REVIEW_MODERATION_FEATURE,
  REVIEW_MODERATION_JOB_OPTIONS,
  REVIEW_MODERATION_REFUSED_CATEGORY,
  REVIEW_MODERATION_SCHEMA,
  REVIEW_MODERATION_SYSTEM_PROMPT,
} from '../../constants/review-moderation.constants';
import { ProductReviewAiVerdict } from '../../entities/enums/product-review.enum';
import { ProductReview } from '../../entities/product-review.entity';
import {
  buildReviewModerationInput,
  parseReviewModerationResult,
  resolveModeratedStatus,
} from '../../helpers/review-moderation/review-moderation.helpers';
import type {
  ReviewModerationJobData,
  ReviewModerationUpdate,
} from '../../models/review-moderation.models';
import { ProductReviewRepository } from '../../repositories/product-review/admin/product-review.repository';
import { ShopSettingsRepository } from '../../../settings/repositories/shop-settings/shop-settings.repository';

/**
 * AI moderation of new reviews. The AI only publishes a review it is confident
 * about; everything else (doubt, a suggested rejection, a failure) leaves the
 * review pending for an admin. Nothing here ever fails review creation.
 */
@Injectable()
export class ReviewModerationService {
  private readonly logger = new Logger(ReviewModerationService.name);

  constructor(
    private readonly productReviewRepository: ProductReviewRepository,
    private readonly anthropicService: AnthropicService,
    private readonly shopSettingsRepository: ShopSettingsRepository,
    // Optional: the queue provider only exists when BullMQ is enabled.
    @Optional()
    @InjectQueue(REVIEW_MODERATION_QUEUE)
    private readonly moderationQueue: Queue<ReviewModerationJobData> | null = null,
  ) {}

  /**
   * Queues moderation (BullMQ) or runs it in the background in-process, when
   * the shop has AI review moderation on. Never throws and never makes the
   * caller wait for the AI.
   */
  async scheduleModeration(
    review: Pick<ProductReview, 'id' | 'shopId'>,
  ): Promise<void> {
    try {
      if (!(await this.isModerationEnabled(review.shopId))) {
        return;
      }

      if (isEmailQueueEnabled() && this.moderationQueue) {
        await this.moderationQueue.add(
          MODERATE_REVIEW_JOB,
          { reviewId: review.id },
          // jobId dedupes repeated scheduling of the same review.
          { ...REVIEW_MODERATION_JOB_OPTIONS, jobId: review.id },
        );
        return;
      }
    } catch (error) {
      this.logFailure(review.id, 'schedule', error);
      return;
    }

    void this.moderateReview(review.id).catch((error: unknown) =>
      this.logFailure(review.id, 'inline', error),
    );
  }

  /** AI must be configured and switched on in the shop's settings. */
  private async isModerationEnabled(shopId: string): Promise<boolean> {
    if (!this.anthropicService.isEnabled()) {
      return false;
    }

    const settings = await this.shopSettingsRepository.findByShopId(shopId);

    return settings?.useAiReviewModeration ?? false;
  }

  /**
   * Moderates one review. Throws on transient failures so the queue retries;
   * a refusal is recorded instead, since retrying would not change it.
   */
  async moderateReview(reviewId: string): Promise<void> {
    const review =
      await this.productReviewRepository.findPendingUnmoderatedById(reviewId);

    if (!review) {
      return;
    }

    const update = await this.assessReview(review);

    if (!update) {
      return;
    }

    const applied = await this.productReviewRepository.applyModeration(
      reviewId,
      update,
    );

    if (applied) {
      this.logger.log(
        `Review ${reviewId} moderated: ${update.aiVerdict ?? 'none'}${
          update.status ? ` -> ${update.status}` : ''
        }`,
      );
    }
  }

  /** Null when AI is not configured: the review simply stays pending. */
  private async assessReview(
    review: ProductReview,
  ): Promise<ReviewModerationUpdate | null> {
    try {
      const { data } = await this.anthropicService.generateStructured({
        context: { feature: REVIEW_MODERATION_FEATURE, shopId: review.shopId },
        system: REVIEW_MODERATION_SYSTEM_PROMPT,
        input: buildReviewModerationInput(review),
        schema: REVIEW_MODERATION_SCHEMA,
        parse: parseReviewModerationResult,
        effort: REVIEW_MODERATION_EFFORT,
      });
      const status = resolveModeratedStatus(data);

      return {
        aiVerdict: data.verdict,
        aiReason: data.reason,
        aiCategories: data.categories,
        aiModeratedAt: new Date(),
        ...(status ? { status } : {}),
      };
    } catch (error) {
      if (error instanceof AiUnavailableError) {
        return null;
      }

      if (error instanceof AiRefusalError) {
        return {
          aiVerdict: ProductReviewAiVerdict.NEEDS_REVIEW,
          aiReason: PRODUCT_REVIEW_MESSAGES.AI_REFUSED,
          aiCategories: [REVIEW_MODERATION_REFUSED_CATEGORY],
          aiModeratedAt: new Date(),
        };
      }

      throw error;
    }
  }

  /** Logs ids and error messages only, never the review text. */
  private logFailure(reviewId: string, mode: string, error: unknown): void {
    this.logger.error(
      `Review ${reviewId} moderation failed (${mode}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
