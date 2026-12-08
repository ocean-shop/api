import { Logger } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AiInvalidOutputError,
  AiRefusalError,
  AiUnavailableError,
} from '../../../../core/ai/errors/ai/ai.errors';
import { AnthropicService } from '../../../../core/ai/services/anthropic/anthropic.service';
import {
  MODERATE_REVIEW_JOB,
  REVIEW_MODERATION_QUEUE,
} from '../../../../core/queue/constants/queue.constants';
import { PRODUCT_REVIEW_MESSAGES } from '../../constants/product-review-messages.constants';
import {
  REVIEW_MODERATION_JOB_OPTIONS,
  REVIEW_MODERATION_REFUSED_CATEGORY,
  REVIEW_MODERATION_SCHEMA,
  REVIEW_MODERATION_SYSTEM_PROMPT,
} from '../../constants/review-moderation.constants';
import {
  ProductReviewAiVerdict,
  ProductReviewStatus,
} from '../../entities/enums/product-review.enum';
import { ProductReview } from '../../entities/product-review.entity';
import { parseReviewModerationResult } from '../../helpers/review-moderation/review-moderation.helpers';
import { ProductReviewRepository } from '../../repositories/product-review/admin/product-review.repository';
import { ShopSettingsRepository } from '../../../settings/repositories/shop-settings/shop-settings.repository';
import { ReviewModerationService } from './review-moderation.service';

/** Lets fire-and-forget promises settle. */
const flushPromises = (): Promise<void> =>
  new Promise((resolve) => setImmediate(resolve));

describe('ReviewModerationService', () => {
  let service: ReviewModerationService;
  let productReviewRepository: ProductReviewRepository;
  let anthropicService: AnthropicService;
  let shopSettingsRepository: ShopSettingsRepository;
  let queue: { add: jest.Mock };
  const created = { id: 'review-1', shopId: 'shop-1' };

  const review = {
    id: 'review-1',
    shopId: 'shop-1',
    name: 'Олена',
    rating: 5,
    advantages: 'Якість',
    drawbacks: null,
    comment: 'Чудовий товар',
    status: ProductReviewStatus.PENDING,
  } as ProductReview;

  const aiResult = (data: Record<string, unknown>) => ({
    data: {
      verdict: ProductReviewAiVerdict.APPROVE,
      confidence: 'high',
      categories: [],
      reason: 'Звичайний відгук про товар',
      ...data,
    },
    model: 'claude-haiku-5-5',
    usage: {
      inputTokens: 1,
      outputTokens: 1,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    },
  });

  beforeEach(async () => {
    const productReviewRepositoryMock = {
      findPendingUnmoderatedById: jest.fn().mockResolvedValue(review),
      applyModeration: jest.fn().mockResolvedValue(true),
    };
    const anthropicServiceMock = {
      isEnabled: jest.fn().mockReturnValue(true),
      generateStructured: jest.fn().mockResolvedValue(aiResult({})),
    };
    queue = { add: jest.fn().mockResolvedValue(undefined) };
    const shopSettingsRepositoryMock = {
      findByShopId: jest
        .fn()
        .mockResolvedValue({ shopId: 'shop-1', useAiReviewModeration: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewModerationService,
        {
          provide: ProductReviewRepository,
          useValue: productReviewRepositoryMock,
        },
        { provide: AnthropicService, useValue: anthropicServiceMock },
        {
          provide: ShopSettingsRepository,
          useValue: shopSettingsRepositoryMock,
        },
        { provide: getQueueToken(REVIEW_MODERATION_QUEUE), useValue: queue },
      ],
    }).compile();

    service = module.get<ReviewModerationService>(ReviewModerationService);
    productReviewRepository = module.get<ProductReviewRepository>(
      ProductReviewRepository,
    );
    anthropicService = module.get<AnthropicService>(AnthropicService);
    shopSettingsRepository = module.get<ShopSettingsRepository>(
      ShopSettingsRepository,
    );
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    delete process.env.EMAIL_QUEUE_ENABLED;
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('scheduleModeration', () => {
    it('should queue a deduplicated job when BullMQ is enabled', async () => {
      process.env.EMAIL_QUEUE_ENABLED = 'true';

      await service.scheduleModeration(created);

      expect(queue.add).toHaveBeenCalledWith(
        MODERATE_REVIEW_JOB,
        { reviewId: 'review-1' },
        { ...REVIEW_MODERATION_JOB_OPTIONS, jobId: 'review-1' },
      );
      expect(
        productReviewRepository.findPendingUnmoderatedById,
      ).not.toHaveBeenCalled();
    });

    it('should not throw when queueing fails', async () => {
      process.env.EMAIL_QUEUE_ENABLED = 'true';
      queue.add.mockRejectedValue(new Error('redis down'));

      await expect(
        service.scheduleModeration(created),
      ).resolves.toBeUndefined();
      expect(Logger.prototype.error).toHaveBeenCalledWith(
        expect.stringContaining('review-1'),
      );
    });

    it('should moderate in the background without the queue', async () => {
      await service.scheduleModeration(created);
      await flushPromises();

      expect(queue.add).not.toHaveBeenCalled();
      expect(productReviewRepository.applyModeration).toHaveBeenCalled();
    });

    it('should log a background failure instead of throwing', async () => {
      jest
        .mocked(anthropicService.generateStructured)
        .mockRejectedValue(new Error('overloaded'));

      await expect(
        service.scheduleModeration(created),
      ).resolves.toBeUndefined();
      await flushPromises();

      expect(Logger.prototype.error).toHaveBeenCalledWith(
        expect.stringContaining('overloaded'),
      );
      expect(productReviewRepository.applyModeration).not.toHaveBeenCalled();
    });

    it.each([
      ['switched off', { shopId: 'shop-1', useAiReviewModeration: false }],
      ['never saved', null],
    ])(
      'should do nothing when the shop setting is %s',
      async (_case, settings) => {
        jest
          .mocked(shopSettingsRepository.findByShopId)
          .mockResolvedValue(settings as never);

        await service.scheduleModeration(created);
        await flushPromises();

        expect(shopSettingsRepository.findByShopId).toHaveBeenCalledWith(
          'shop-1',
        );
        expect(queue.add).not.toHaveBeenCalled();
        expect(
          productReviewRepository.findPendingUnmoderatedById,
        ).not.toHaveBeenCalled();
      },
    );

    it('should not throw when the settings lookup fails', async () => {
      jest
        .mocked(shopSettingsRepository.findByShopId)
        .mockRejectedValue(new Error('db down'));

      await expect(
        service.scheduleModeration(created),
      ).resolves.toBeUndefined();
      expect(Logger.prototype.error).toHaveBeenCalledWith(
        expect.stringContaining('db down'),
      );
    });

    it('should do nothing when AI is disabled', async () => {
      jest.mocked(anthropicService.isEnabled).mockReturnValue(false);

      await service.scheduleModeration(created);
      await flushPromises();

      expect(queue.add).not.toHaveBeenCalled();
      expect(
        productReviewRepository.findPendingUnmoderatedById,
      ).not.toHaveBeenCalled();
    });
  });

  describe('moderateReview', () => {
    it('should ask the model with the moderation prompt and schema', async () => {
      await service.moderateReview('review-1');

      expect(anthropicService.generateStructured).toHaveBeenCalledWith({
        context: { feature: 'review_moderation', shopId: 'shop-1' },
        system: REVIEW_MODERATION_SYSTEM_PROMPT,
        input: expect.stringContaining('"comment":"Чудовий товар"'),
        schema: REVIEW_MODERATION_SCHEMA,
        parse: parseReviewModerationResult,
        effort: 'medium',
      });
    });

    it('should publish a confidently approved review', async () => {
      await service.moderateReview('review-1');

      expect(productReviewRepository.applyModeration).toHaveBeenCalledWith(
        'review-1',
        {
          aiVerdict: ProductReviewAiVerdict.APPROVE,
          aiReason: 'Звичайний відгук про товар',
          aiCategories: [],
          aiModeratedAt: expect.any(Date),
          status: ProductReviewStatus.APPROVED,
        },
      );
    });

    it('should keep a suggested rejection pending for an admin', async () => {
      jest.mocked(anthropicService.generateStructured).mockResolvedValue(
        aiResult({
          verdict: ProductReviewAiVerdict.REJECT,
          categories: ['spam'],
          reason: 'Посилання на інший магазин',
        }),
      );

      await service.moderateReview('review-1');

      expect(productReviewRepository.applyModeration).toHaveBeenCalledWith(
        'review-1',
        {
          aiVerdict: ProductReviewAiVerdict.REJECT,
          aiReason: 'Посилання на інший магазин',
          aiCategories: ['spam'],
          aiModeratedAt: expect.any(Date),
        },
      );
    });

    it('should record a refusal as needs_review', async () => {
      jest
        .mocked(anthropicService.generateStructured)
        .mockRejectedValue(new AiRefusalError('general_harms'));

      await service.moderateReview('review-1');

      expect(productReviewRepository.applyModeration).toHaveBeenCalledWith(
        'review-1',
        {
          aiVerdict: ProductReviewAiVerdict.NEEDS_REVIEW,
          aiReason: PRODUCT_REVIEW_MESSAGES.AI_REFUSED,
          aiCategories: [REVIEW_MODERATION_REFUSED_CATEGORY],
          aiModeratedAt: expect.any(Date),
        },
      );
    });

    it('should skip a review that is gone, decided or already moderated', async () => {
      jest
        .mocked(productReviewRepository.findPendingUnmoderatedById)
        .mockResolvedValue(null);

      await service.moderateReview('review-1');

      expect(anthropicService.generateStructured).not.toHaveBeenCalled();
      expect(productReviewRepository.applyModeration).not.toHaveBeenCalled();
    });

    it('should leave the review untouched when AI is unavailable', async () => {
      jest
        .mocked(anthropicService.generateStructured)
        .mockRejectedValue(new AiUnavailableError());

      await expect(service.moderateReview('review-1')).resolves.toBeUndefined();

      expect(productReviewRepository.applyModeration).not.toHaveBeenCalled();
    });

    it('should rethrow other failures so the queue can retry', async () => {
      jest
        .mocked(anthropicService.generateStructured)
        .mockRejectedValue(new AiInvalidOutputError());

      await expect(service.moderateReview('review-1')).rejects.toThrow(
        AiInvalidOutputError,
      );
      expect(productReviewRepository.applyModeration).not.toHaveBeenCalled();
    });

    it('should not log a result an admin decision already superseded', async () => {
      jest
        .mocked(productReviewRepository.applyModeration)
        .mockResolvedValue(false);

      await service.moderateReview('review-1');

      expect(Logger.prototype.log).not.toHaveBeenCalled();
    });
  });
});
