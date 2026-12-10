import { Test, TestingModule } from '@nestjs/testing';
import { AiUsageLog } from '../../entities/ai-usage-log.entity';
import { AiUsageLogRepository } from '../../repositories/ai-usage-log/ai-usage-log.repository';
import { AiUsageService } from './ai-usage.service';

describe('AiUsageService', () => {
  let service: AiUsageService;
  let aiUsageLogRepository: AiUsageLogRepository;

  beforeEach(async () => {
    const aiUsageLogRepositoryMock = {
      create: jest.fn().mockResolvedValue(undefined),
      findAllPaginated: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiUsageService,
        { provide: AiUsageLogRepository, useValue: aiUsageLogRepositoryMock },
      ],
    }).compile();

    service = module.get<AiUsageService>(AiUsageService);
    aiUsageLogRepository =
      module.get<AiUsageLogRepository>(AiUsageLogRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should store the usage of an AI call', async () => {
    const event = {
      shopId: null,
      feature: 'review_moderation' as const,
      model: 'claude-haiku-5-5',
      inputTokens: 12,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    };

    await expect(service.recordUsage(event)).resolves.toBeUndefined();

    expect(aiUsageLogRepository.create).toHaveBeenCalledWith(event);
  });

  describe('listAiUsageLogs', () => {
    it('should return a paginated list of shop logs', async () => {
      const items = [{ id: '1' }] as AiUsageLog[];
      jest
        .mocked(aiUsageLogRepository.findAllPaginated)
        .mockResolvedValue({ items, total: 21 });

      const result = await service.listAiUsageLogs({
        shopId: 'shop-id',
        page: 2,
        limit: 20,
      });

      expect(aiUsageLogRepository.findAllPaginated).toHaveBeenCalledWith(
        { shopId: 'shop-id' },
        20,
        20,
      );
      expect(result).toEqual({
        items,
        total: 21,
        page: 2,
        limit: 20,
        totalPages: 2,
      });
    });

    it('should pass feature and sort order filters', async () => {
      jest
        .mocked(aiUsageLogRepository.findAllPaginated)
        .mockResolvedValue({ items: [], total: 0 });

      await service.listAiUsageLogs({
        shopId: 'shop-id',
        page: 1,
        limit: 20,
        feature: 'review_moderation',
        sortOrder: 'asc',
      });

      expect(aiUsageLogRepository.findAllPaginated).toHaveBeenCalledWith(
        { shopId: 'shop-id', feature: 'review_moderation', sortOrder: 'asc' },
        0,
        20,
      );
    });
  });
});
