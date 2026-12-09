import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  GENERATE_PRODUCT_LANDING_JOB,
  PRODUCT_LANDING_QUEUE,
} from '../../../../core/queue/constants/queue.constants';
import type { ProductAiLandingJobData } from '../../models/product-ai-landing.models';
import { ProductAiLandingService } from '../../services/product-ai-landing/product-ai-landing.service';

// The decorator call carries an implicit transpilation branch that tests
// cannot exercise, so it is excluded from coverage.
/* v8 ignore start -- @preserve */
@Processor(PRODUCT_LANDING_QUEUE)
/* v8 ignore stop -- @preserve */
export class ProductAiLandingProcessor extends WorkerHost {
  private readonly logger = new Logger(ProductAiLandingProcessor.name);

  constructor(
    private readonly productAiLandingService: ProductAiLandingService,
  ) {
    super();
  }

  /**
   * A thrown error makes BullMQ retry with backoff (see job options); after
   * the last attempt the request is marked failed instead of staying pending.
   */
  async process(job: Job<ProductAiLandingJobData>): Promise<void> {
    if (job.name !== GENERATE_PRODUCT_LANDING_JOB) {
      this.logger.warn(`Unknown job "${job.name}" on the landing queue`);
      return;
    }

    const requestedAt = new Date(job.data.requestedAt);

    try {
      await this.productAiLandingService.generateLanding(
        job.data.productId,
        requestedAt,
      );
    } catch (error) {
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.productAiLandingService.failGeneration(
          job.data.productId,
          requestedAt,
        );
      }

      throw error;
    }
  }
}
