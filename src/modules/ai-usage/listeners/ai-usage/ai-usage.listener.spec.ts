import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AiUsageService } from '../../services/ai-usage/ai-usage.service';
import { AiUsageListener } from './ai-usage.listener';

describe('AiUsageListener', () => {
  let listener: AiUsageListener;
  let aiUsageService: AiUsageService;

  const event = {
    shopId: 'shop-1',
    feature: 'review_moderation' as const,
    model: 'claude-haiku-5-5',
    inputTokens: 300,
    outputTokens: 40,
    cacheReadTokens: 200,
    cacheCreationTokens: 0,
  };

  beforeEach(async () => {
    const aiUsageServiceMock = {
      recordUsage: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiUsageListener,
        { provide: AiUsageService, useValue: aiUsageServiceMock },
      ],
    }).compile();

    listener = module.get<AiUsageListener>(AiUsageListener);
    aiUsageService = module.get<AiUsageService>(AiUsageService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(listener).toBeDefined();
  });

  it('should record the usage', async () => {
    await listener.handleAiUsage(event);

    expect(aiUsageService.recordUsage).toHaveBeenCalledWith(event);
  });

  it('should log and swallow failures', async () => {
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    jest
      .mocked(aiUsageService.recordUsage)
      .mockRejectedValue(new Error('db down'));

    await expect(listener.handleAiUsage(event)).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('review_moderation'),
    );
  });
});
