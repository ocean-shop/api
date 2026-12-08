import { Test, TestingModule } from '@nestjs/testing';
import { AiUsageLogRepository } from '../../repositories/ai-usage-log/ai-usage-log.repository';
import { AiUsageService } from './ai-usage.service';

describe('AiUsageService', () => {
  let service: AiUsageService;
  let aiUsageLogRepository: AiUsageLogRepository;

  beforeEach(async () => {
    const aiUsageLogRepositoryMock = {
      create: jest.fn().mockResolvedValue(undefined),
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
      feature: 'smart_search' as const,
      model: 'voyage-4',
      inputTokens: 12,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    };

    await expect(service.recordUsage(event)).resolves.toBeUndefined();

    expect(aiUsageLogRepository.create).toHaveBeenCalledWith(event);
  });
});
