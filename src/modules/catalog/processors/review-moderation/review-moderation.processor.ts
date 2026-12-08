import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  MODERATE_REVIEW_JOB,
  REVIEW_MODERATION_QUEUE,
} from '../../../../core/queue/constants/queue.constants';
import type { ReviewModerationJobData } from '../../models/review-moderation.models';
import { ReviewModerationService } from '../../services/review-moderation/review-moderation.service';

// The decorator call carries an implicit transpilation branch that tests
// cannot exercise, so it is excluded from coverage.
/* v8 ignore start -- @preserve */
@Processor(REVIEW_MODERATION_QUEUE)
/* v8 ignore stop -- @preserve */
export class ReviewModerationProcessor extends WorkerHost {
  private readonly logger = new Logger(ReviewModerationProcessor.name);

  constructor(
    private readonly reviewModerationService: ReviewModerationService,
  ) {
    super();
  }

  /** A thrown error makes BullMQ retry with backoff (see job options). */
  async process(job: Job<ReviewModerationJobData>): Promise<void> {
    if (job.name !== MODERATE_REVIEW_JOB) {
      this.logger.warn(`Unknown job "${job.name}" on the moderation queue`);
      return;
    }

    await this.reviewModerationService.moderateReview(job.data.reviewId);
  }
}
