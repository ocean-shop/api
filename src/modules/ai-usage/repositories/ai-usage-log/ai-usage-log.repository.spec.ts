import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AiUsageLog } from '../../entities/ai-usage-log.entity';
import { AiUsageLogRepository } from './ai-usage-log.repository';

describe('AiUsageLogRepository', () => {
  let repository: AiUsageLogRepository;
  let typeOrmRepository: { insert: jest.Mock };

  beforeEach(async () => {
    typeOrmRepository = { insert: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiUsageLogRepository,
        {
          provide: getRepositoryToken(AiUsageLog),
          useValue: typeOrmRepository,
        },
      ],
    }).compile();

    repository = module.get<AiUsageLogRepository>(AiUsageLogRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  it('should insert a usage row', async () => {
    const payload = {
      shopId: 'shop-1',
      feature: 'review_moderation' as const,
      model: 'claude-haiku-5-5',
      inputTokens: 100,
      outputTokens: 20,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    };

    await expect(repository.create(payload)).resolves.toBeUndefined();

    expect(typeOrmRepository.insert).toHaveBeenCalledWith(payload);
  });
});
