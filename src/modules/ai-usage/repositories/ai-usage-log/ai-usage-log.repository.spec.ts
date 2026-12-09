import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AiUsageLog } from '../../entities/ai-usage-log.entity';
import { AiUsageLogRepository } from './ai-usage-log.repository';

describe('AiUsageLogRepository', () => {
  let repository: AiUsageLogRepository;
  let typeOrmRepository: { insert: jest.Mock; createQueryBuilder: jest.Mock };
  let queryBuilder: any;

  beforeEach(async () => {
    queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    };

    typeOrmRepository = {
      insert: jest.fn().mockResolvedValue(undefined),
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };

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

  describe('findAllPaginated', () => {
    it('should find logs of a shop newest first without filters', async () => {
      const items = [{ id: '1' }] as AiUsageLog[];
      queryBuilder.getManyAndCount.mockResolvedValue([items, 1]);

      const result = await repository.findAllPaginated(
        { shopId: 'shop-id' },
        0,
        20,
      );

      expect(typeOrmRepository.createQueryBuilder).toHaveBeenCalledWith('log');
      expect(queryBuilder.where).toHaveBeenCalledWith('log.shopId = :shopId', {
        shopId: 'shop-id',
      });
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'log.createdAt',
        'DESC',
      );
      expect(queryBuilder.skip).toHaveBeenCalledWith(0);
      expect(queryBuilder.take).toHaveBeenCalledWith(20);
      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      expect(result).toEqual({ items, total: 1 });
    });

    it('should sort ascending when requested', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await repository.findAllPaginated(
        { shopId: 'shop-id', sortOrder: 'asc' },
        0,
        20,
      );

      expect(queryBuilder.orderBy).toHaveBeenCalledWith('log.createdAt', 'ASC');
    });

    it('should filter by feature', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await repository.findAllPaginated(
        { shopId: 'shop-id', feature: 'assistant' },
        0,
        20,
      );

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'log.feature = :feature',
        { feature: 'assistant' },
      );
    });
  });
});
