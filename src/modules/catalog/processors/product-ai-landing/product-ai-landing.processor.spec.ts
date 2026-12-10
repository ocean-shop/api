import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { GENERATE_PRODUCT_LANDING_JOB } from '../../../../core/queue/constants/queue.constants';
import { ProductAiLandingJobData } from '../../models/product-ai-landing.models';
import { ProductAiLandingService } from '../../services/product-ai-landing/product-ai-landing.service';
import { ProductAiLandingProcessor } from './product-ai-landing.processor';

describe('ProductAiLandingProcessor', () => {
  let processor: ProductAiLandingProcessor;
  let service: jest.Mocked<ProductAiLandingService>;
  const requestedAt = '2026-12-09T10:00:00.000Z';

  const createJob = (
    attemptsMade = 0,
    name = GENERATE_PRODUCT_LANDING_JOB,
  ): Job<ProductAiLandingJobData> =>
    ({
      name,
      data: { productId: 'p1', requestedAt },
      attemptsMade,
      opts: { attempts: 2 },
    }) as Job<ProductAiLandingJobData>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductAiLandingProcessor,
        {
          provide: ProductAiLandingService,
          useValue: {
            generateLanding: jest.fn().mockResolvedValue(undefined),
            failGeneration: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    processor = module.get(ProductAiLandingProcessor);
    service = module.get(ProductAiLandingService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should generate the landing of the requested product', async () => {
    await processor.process(createJob());

    expect(service.generateLanding).toHaveBeenCalledWith(
      'p1',
      new Date(requestedAt),
    );
  });

  it('should ignore unknown jobs', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await processor.process(createJob(0, 'other'));

    expect(warn).toHaveBeenCalled();
    expect(service.generateLanding).not.toHaveBeenCalled();
  });

  it('should rethrow without failing the request while retries remain', async () => {
    service.generateLanding.mockRejectedValue(new Error('overloaded'));

    await expect(processor.process(createJob(0))).rejects.toThrow('overloaded');
    expect(service.failGeneration).not.toHaveBeenCalled();
  });

  it('should mark the request failed on the last attempt', async () => {
    service.generateLanding.mockRejectedValue(new Error('overloaded'));

    await expect(processor.process(createJob(1))).rejects.toThrow('overloaded');
    expect(service.failGeneration).toHaveBeenCalledWith(
      'p1',
      new Date(requestedAt),
    );
  });

  it('should treat a job without attempts as a single attempt', async () => {
    service.generateLanding.mockRejectedValue(new Error('x'));
    const job = { ...createJob(0), opts: {} } as Job<ProductAiLandingJobData>;

    await expect(processor.process(job)).rejects.toThrow('x');
    expect(service.failGeneration).toHaveBeenCalled();
  });
});
