import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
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
import {
  PRODUCT_AI_LANDING_FEATURE,
  PRODUCT_AI_LANDING_JOB_OPTIONS,
  PRODUCT_AI_LANDING_STALE_PENDING_MINUTES,
} from '../../constants/product-ai-landing.constants';
import { ProductAiLandingStatus } from '../../entities/enums/product-ai-landing.enum';
import { ProductAiLandingRepository } from '../../repositories/product-ai-landing/product-ai-landing.repository';
import { ProductRepository } from '../../repositories/product/admin/product.repository';
import { ProductAiLandingService } from './product-ai-landing.service';

const QUEUE_ENV = 'EMAIL_QUEUE_ENABLED';

const flushPromises = (): Promise<void> =>
  new Promise((resolve) => setImmediate(resolve));

describe('ProductAiLandingService', () => {
  let service: ProductAiLandingService;
  let landingRepository: jest.Mocked<ProductAiLandingRepository>;
  let productRepository: jest.Mocked<ProductRepository>;
  let anthropicService: jest.Mocked<AnthropicService>;
  let cacheService: jest.Mocked<CacheService>;
  const queueMock = { add: jest.fn() };

  const product = {
    id: 'p1',
    shopId: 's1',
    name: 'Гідрокостюм',
    description: null,
    price: '100.00',
    oldPrice: null,
    available: true,
    useAiLanding: true,
    images: [{ url: 'https://img/1.jpg', sort: 0 }],
  } as any;
  const requestedAt = new Date('2026-12-09T10:00:00.000Z');
  const content = { version: 1, sections: [] };

  const createService = async (withQueue: boolean): Promise<void> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductAiLandingService,
        {
          provide: ProductAiLandingRepository,
          useValue: {
            findByProductId: jest.fn(),
            upsertPending: jest.fn().mockResolvedValue(undefined),
            applyResult: jest.fn().mockResolvedValue(true),
          },
        },
        { provide: ProductRepository, useValue: { findById: jest.fn() } },
        {
          provide: AnthropicService,
          useValue: {
            isEnabled: jest.fn().mockReturnValue(true),
            generateStructured: jest.fn(),
          },
        },
        {
          provide: CacheService,
          useValue: { invalidate: jest.fn().mockResolvedValue(undefined) },
        },
        ...(withQueue
          ? [
              {
                provide: getQueueToken(PRODUCT_LANDING_QUEUE),
                useValue: queueMock,
              },
            ]
          : []),
      ],
    }).compile();

    service = module.get(ProductAiLandingService);
    landingRepository = module.get(ProductAiLandingRepository);
    productRepository = module.get(ProductRepository);
    anthropicService = module.get(AnthropicService);
    cacheService = module.get(CacheService);
  };

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await createService(false);
  });

  afterEach(() => {
    delete process.env[QUEUE_ENV];
    jest.useRealTimers();
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('requestGeneration', () => {
    it('should do nothing when AI is not configured', async () => {
      anthropicService.isEnabled.mockReturnValue(false);

      await service.requestGeneration(product);

      expect(landingRepository.upsertPending).not.toHaveBeenCalled();
    });

    it('should queue a job when BullMQ is enabled', async () => {
      process.env[QUEUE_ENV] = 'true';
      await createService(true);
      jest.useFakeTimers({ now: requestedAt });

      await service.requestGeneration(product);

      expect(landingRepository.upsertPending).toHaveBeenCalledWith(
        'p1',
        's1',
        requestedAt,
      );
      expect(queueMock.add).toHaveBeenCalledWith(
        GENERATE_PRODUCT_LANDING_JOB,
        { productId: 'p1', requestedAt: requestedAt.toISOString() },
        {
          ...PRODUCT_AI_LANDING_JOB_OPTIONS,
          jobId: `p1:${requestedAt.getTime()}`,
        },
      );
    });

    it('should generate in the background without a queue', async () => {
      landingRepository.findByProductId.mockImplementation(
        async () =>
          ({
            requestedAt: jest.mocked(landingRepository.upsertPending).mock
              .calls[0][2],
          }) as any,
      );
      productRepository.findById.mockResolvedValue(product);
      anthropicService.generateStructured.mockResolvedValue({
        data: content,
        model: AI_MODELS.SMART,
      } as any);

      await service.requestGeneration(product);
      await flushPromises();

      expect(anthropicService.generateStructured).toHaveBeenCalledWith(
        expect.objectContaining({
          context: { feature: PRODUCT_AI_LANDING_FEATURE, shopId: 's1' },
          model: AI_MODELS.SMART,
        }),
      );
      expect(landingRepository.applyResult).toHaveBeenCalledWith(
        'p1',
        expect.any(Date),
        expect.objectContaining({
          status: ProductAiLandingStatus.READY,
          content,
        }),
      );
    });

    it('should mark the request failed when the inline run throws', async () => {
      landingRepository.findByProductId
        .mockRejectedValueOnce(new Error('db down'))
        .mockResolvedValueOnce({ shopId: 's1' } as any);

      await service.requestGeneration(product);
      await flushPromises();

      expect(landingRepository.applyResult).toHaveBeenCalledWith(
        'p1',
        expect.any(Date),
        { status: ProductAiLandingStatus.FAILED, errorCode: 'error' },
      );
    });

    it('should log when marking the inline failure also fails', async () => {
      landingRepository.findByProductId.mockRejectedValue(new Error('db down'));

      await service.requestGeneration(product);
      await flushPromises();

      expect(Logger.prototype.error).toHaveBeenCalledTimes(2);
    });

    it('should never throw when scheduling fails', async () => {
      landingRepository.upsertPending.mockRejectedValue('boom');

      await expect(service.requestGeneration(product)).resolves.toBeUndefined();
      expect(Logger.prototype.error).toHaveBeenCalled();
    });
  });

  describe('regenerateLanding', () => {
    beforeEach(() => {
      productRepository.findById.mockResolvedValue(product);
      process.env[QUEUE_ENV] = 'true';
    });

    it('should reject when the flag is off', async () => {
      productRepository.findById.mockResolvedValue({
        ...product,
        useAiLanding: false,
      });

      await expect(service.regenerateLanding('p1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject when AI is not configured', async () => {
      anthropicService.isEnabled.mockReturnValue(false);

      await expect(service.regenerateLanding('p1')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('should reject while a recent generation is pending', async () => {
      landingRepository.findByProductId.mockResolvedValue({
        status: ProductAiLandingStatus.PENDING,
        requestedAt: new Date(),
      } as any);

      await expect(service.regenerateLanding('p1')).rejects.toThrow(
        ConflictException,
      );
      expect(landingRepository.upsertPending).not.toHaveBeenCalled();
    });

    it('should restart a stale pending generation', async () => {
      await createService(true);
      productRepository.findById.mockResolvedValue(product);
      const stale = {
        status: ProductAiLandingStatus.PENDING,
        requestedAt: new Date(
          Date.now() - (PRODUCT_AI_LANDING_STALE_PENDING_MINUTES + 1) * 60_000,
        ),
      };
      const pending = { status: ProductAiLandingStatus.PENDING };
      landingRepository.findByProductId
        .mockResolvedValueOnce(stale as any)
        .mockResolvedValueOnce(pending as any);

      const result = await service.regenerateLanding('p1');

      expect(result).toBe(pending);
      expect(landingRepository.upsertPending).toHaveBeenCalled();
      expect(queueMock.add).toHaveBeenCalled();
    });

    it('should start a generation when none exists', async () => {
      await createService(true);
      productRepository.findById.mockResolvedValue(product);
      landingRepository.findByProductId.mockResolvedValue(null);

      await service.regenerateLanding('p1');

      expect(landingRepository.upsertPending).toHaveBeenCalled();
    });

    it('should propagate a missing product', async () => {
      productRepository.findById.mockRejectedValue(new NotFoundException());

      await expect(service.regenerateLanding('p1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('generateLanding', () => {
    beforeEach(() => {
      landingRepository.findByProductId.mockResolvedValue({
        requestedAt,
      } as any);
      productRepository.findById.mockResolvedValue(product);
    });

    it('should skip a request superseded by a newer one', async () => {
      landingRepository.findByProductId.mockResolvedValue({
        requestedAt: new Date(requestedAt.getTime() + 1),
      } as any);

      await service.generateLanding('p1', requestedAt);

      expect(productRepository.findById).not.toHaveBeenCalled();
    });

    it('should skip when the landing row is gone', async () => {
      landingRepository.findByProductId.mockResolvedValue(null);

      await service.generateLanding('p1', requestedAt);

      expect(anthropicService.generateStructured).not.toHaveBeenCalled();
    });

    it('should store a ready landing and invalidate the cache', async () => {
      anthropicService.generateStructured.mockImplementation(
        async (request: any) => ({
          data: request.parse({
            sections: [
              {
                type: 'hero',
                title: 'T',
                subtitle: 'S',
                imageIndex: 0,
                ctaLabel: 'C',
              },
              {
                type: 'highlight',
                title: 'H',
                text: 'X',
                imageIndex: 0,
                imagePosition: 'right',
              },
            ],
          }),
          model: AI_MODELS.SMART,
          usage: {} as any,
        }),
      );

      await service.generateLanding('p1', requestedAt);

      expect(landingRepository.applyResult).toHaveBeenCalledWith(
        'p1',
        requestedAt,
        expect.objectContaining({
          status: ProductAiLandingStatus.READY,
          model: AI_MODELS.SMART,
          errorCode: null,
          generatedAt: expect.any(Date),
        }),
      );
      expect(cacheService.invalidate).toHaveBeenCalledWith('s1');
    });

    it.each([
      [new AiRefusalError('cyber'), 'refused'],
      [new AiInvalidOutputError(), 'invalid_output'],
      [new AiIncompleteResponseError('max_tokens'), 'incomplete'],
      [new AiUnavailableError(), 'unavailable'],
    ])('should record %p as failed (%s)', async (error, errorCode) => {
      anthropicService.generateStructured.mockRejectedValue(error);

      await service.generateLanding('p1', requestedAt);

      expect(landingRepository.applyResult).toHaveBeenCalledWith(
        'p1',
        requestedAt,
        { status: ProductAiLandingStatus.FAILED, errorCode },
      );
    });

    it('should rethrow transient errors so the queue retries', async () => {
      anthropicService.generateStructured.mockRejectedValue(
        new Error('overloaded'),
      );

      await expect(service.generateLanding('p1', requestedAt)).rejects.toThrow(
        'overloaded',
      );
      expect(landingRepository.applyResult).not.toHaveBeenCalled();
    });

    it('should not invalidate the cache when a newer request won', async () => {
      anthropicService.generateStructured.mockRejectedValue(
        new AiRefusalError(null),
      );
      landingRepository.applyResult.mockResolvedValue(false);

      await service.generateLanding('p1', requestedAt);

      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });
  });

  describe('failGeneration', () => {
    it('should mark the request failed', async () => {
      landingRepository.findByProductId.mockResolvedValue({
        shopId: 's1',
      } as any);

      await service.failGeneration('p1', requestedAt);

      expect(landingRepository.applyResult).toHaveBeenCalledWith(
        'p1',
        requestedAt,
        { status: ProductAiLandingStatus.FAILED, errorCode: 'error' },
      );
      expect(cacheService.invalidate).toHaveBeenCalledWith('s1');
    });

    it('should do nothing when the landing is gone', async () => {
      landingRepository.findByProductId.mockResolvedValue(null);

      await service.failGeneration('p1', requestedAt);

      expect(landingRepository.applyResult).not.toHaveBeenCalled();
    });
  });
});
