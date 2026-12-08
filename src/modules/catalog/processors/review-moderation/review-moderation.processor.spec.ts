import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { MODERATE_REVIEW_JOB } from '../../../../core/queue/constants/queue.constants';
import { ReviewModerationJobData } from '../../models/review-moderation.models';
import { ReviewModerationService } from '../../services/review-moderation/review-moderation.service';
import { ReviewModerationProcessor } from './review-moderation.processor';

describe('ReviewModerationProcessor', () => {
  let processor: ReviewModerationProcessor;
  let reviewModerationService: ReviewModerationService;

  beforeEach(async () => {
    const reviewModerationServiceMock = {
      moderateReview: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewModerationProcessor,
        {
          provide: ReviewModerationService,
          useValue: reviewModerationServiceMock,
        },
      ],
    }).compile();

    processor = module.get<ReviewModerationProcessor>(
      ReviewModerationProcessor,
    );
    reviewModerationService = module.get<ReviewModerationService>(
      ReviewModerationService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should moderate the review of a moderate-review job', async () => {
    const job = {
      name: MODERATE_REVIEW_JOB,
      data: { reviewId: 'review-1' },
    } as Job<ReviewModerationJobData>;

    await processor.process(job);

    expect(reviewModerationService.moderateReview).toHaveBeenCalledWith(
      'review-1',
    );
  });

  it('should let failures propagate so BullMQ retries', async () => {
    jest
      .mocked(reviewModerationService.moderateReview)
      .mockRejectedValue(new Error('rate limited'));
    const job = {
      name: MODERATE_REVIEW_JOB,
      data: { reviewId: 'review-1' },
    } as Job<ReviewModerationJobData>;

    await expect(processor.process(job)).rejects.toThrow('rate limited');
  });

  it('should ignore unknown job names', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const job = {
      name: 'unknown-job',
      data: { reviewId: 'review-1' },
    } as Job<ReviewModerationJobData>;

    await processor.process(job);

    expect(reviewModerationService.moderateReview).not.toHaveBeenCalled();
  });
});
