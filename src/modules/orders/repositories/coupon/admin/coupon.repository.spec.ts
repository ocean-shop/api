import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Coupon } from '../../../entities/coupon.entity';
import { Order } from '../../../entities/order.entity';
import { CouponRepository } from './coupon.repository';

describe('CouponRepository', () => {
  let repository: CouponRepository;
  let typeOrmRepository: any;
  let orderRepository: any;
  let queryBuilder: any;

  beforeEach(async () => {
    queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    };
    typeOrmRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
    };
    orderRepository = { exists: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CouponRepository,
        { provide: getRepositoryToken(Coupon), useValue: typeOrmRepository },
        { provide: getRepositoryToken(Order), useValue: orderRepository },
      ],
    }).compile();

    repository = module.get<CouponRepository>(CouponRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findAllPaginated', () => {
    it('should page the shop coupons, newest first', async () => {
      const items = [{ id: 'c1' }];
      queryBuilder.getManyAndCount.mockResolvedValue([items, 1]);

      const result = await repository.findAllPaginated(
        { shopId: 'shop-id' },
        20,
        10,
      );

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'coupon.shopId = :shopId',
        { shopId: 'shop-id' },
      );
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'coupon.createdAt',
        'DESC',
      );
      expect(queryBuilder.skip).toHaveBeenCalledWith(20);
      expect(queryBuilder.take).toHaveBeenCalledWith(10);
      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      expect(result).toEqual({ items, total: 1 });
    });

    it('should filter by code and status', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await repository.findAllPaginated(
        { shopId: 'shop-id', search: 'SUM', isActive: false },
        0,
        20,
      );

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'coupon.code ILIKE :search',
        { search: '%SUM%' },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'coupon.isActive = :isActive',
        { isActive: false },
      );
    });
  });

  it('should find coupon by id', async () => {
    const coupon = { id: 'c1' };
    typeOrmRepository.findOne.mockResolvedValue(coupon);

    const result = await repository.findById('c1');

    expect(typeOrmRepository.findOne).toHaveBeenCalledWith({
      where: { id: 'c1' },
    });
    expect(result).toEqual(coupon);
  });

  it('should throw when coupon not found', async () => {
    typeOrmRepository.findOne.mockResolvedValue(null);

    await expect(repository.findById('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should check whether any order holds the coupon', async () => {
    orderRepository.exists.mockResolvedValue(true);

    const result = await repository.existsInOrders('c1');

    expect(orderRepository.exists).toHaveBeenCalledWith({
      where: { couponId: 'c1' },
    });
    expect(result).toBe(true);
  });

  it('should create, save and remove coupon entities', async () => {
    const coupon = { id: 'c1' } as Coupon;
    typeOrmRepository.create.mockReturnValue(coupon);
    typeOrmRepository.save.mockResolvedValue(coupon);
    typeOrmRepository.remove.mockResolvedValue(coupon);

    expect(repository.create({ code: 'A' })).toEqual(coupon);
    expect(await repository.save(coupon)).toEqual(coupon);
    expect(await repository.remove(coupon)).toEqual(coupon);
    expect(typeOrmRepository.create).toHaveBeenCalledWith({ code: 'A' });
    expect(typeOrmRepository.save).toHaveBeenCalledWith(coupon);
    expect(typeOrmRepository.remove).toHaveBeenCalledWith(coupon);
  });
});
