import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProductAiLandingStatus } from '../../entities/enums/product-ai-landing.enum';
import { ProductAiLanding } from '../../entities/product-ai-landing.entity';
import { ProductAiLandingRepository } from './product-ai-landing.repository';

describe('ProductAiLandingRepository', () => {
  let repository: ProductAiLandingRepository;
  const typeOrmRepositoryMock = {
    findOne: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
  };
  const requestedAt = new Date('2026-12-09T10:00:00.000Z');

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductAiLandingRepository,
        {
          provide: getRepositoryToken(ProductAiLanding),
          useValue: typeOrmRepositoryMock,
        },
      ],
    }).compile();

    repository = module.get<ProductAiLandingRepository>(
      ProductAiLandingRepository,
    );
  });

  it('should find a landing by product id', async () => {
    const landing = { productId: 'p1' };
    typeOrmRepositoryMock.findOne.mockResolvedValue(landing);

    const result = await repository.findByProductId('p1');

    expect(result).toBe(landing);
    expect(typeOrmRepositoryMock.findOne).toHaveBeenCalledWith({
      where: { productId: 'p1' },
    });
  });

  it('should upsert a pending request without touching content', async () => {
    await repository.upsertPending('p1', 's1', requestedAt);

    expect(typeOrmRepositoryMock.upsert).toHaveBeenCalledWith(
      {
        productId: 'p1',
        shopId: 's1',
        status: ProductAiLandingStatus.PENDING,
        errorCode: null,
        requestedAt,
      },
      ['productId'],
    );
  });

  it('should apply a result for the matching request', async () => {
    typeOrmRepositoryMock.update.mockResolvedValue({ affected: 1 });
    const update = {
      status: ProductAiLandingStatus.FAILED,
      errorCode: 'refused' as const,
    };

    const result = await repository.applyResult('p1', requestedAt, update);

    expect(result).toBe(true);
    expect(typeOrmRepositoryMock.update).toHaveBeenCalledWith(
      { productId: 'p1', requestedAt },
      update,
    );
  });

  it('should return false when a newer request replaced it', async () => {
    typeOrmRepositoryMock.update.mockResolvedValue({});

    const result = await repository.applyResult('p1', requestedAt, {
      status: ProductAiLandingStatus.READY,
      errorCode: null,
    });

    expect(result).toBe(false);
  });
});
