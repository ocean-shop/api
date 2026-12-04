import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Coupon } from '../../../entities/coupon.entity';
import { Order } from '../../../entities/order.entity';
import { CouponClientRepository } from './coupon-client.repository';

describe('CouponClientRepository', () => {
  let repository: CouponClientRepository;
  let typeOrmRepository: any;
  let orderRepository: any;
  let queryBuilder: any;

  beforeEach(async () => {
    queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(2),
    };
    typeOrmRepository = { findOne: jest.fn() };
    orderRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CouponClientRepository,
        { provide: getRepositoryToken(Coupon), useValue: typeOrmRepository },
        { provide: getRepositoryToken(Order), useValue: orderRepository },
      ],
    }).compile();

    repository = module.get<CouponClientRepository>(CouponClientRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  it('should find a coupon by shop and code', async () => {
    const coupon = { id: 'c1' };
    typeOrmRepository.findOne.mockResolvedValue(coupon);

    const result = await repository.findByShopIdAndCode('shop-id', 'SUMMER10');

    expect(typeOrmRepository.findOne).toHaveBeenCalledWith({
      where: { shopId: 'shop-id', code: 'SUMMER10' },
    });
    expect(result).toEqual(coupon);
  });

  describe('countCustomerUsages', () => {
    it('should count non-cancelled orders by user or phone digits', async () => {
      const result = await repository.countCustomerUsages('c1', {
        userId: 'user-id',
        phoneNumber: '+380991234567',
      });

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'o.couponId = :couponId',
        { couponId: 'c1' },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'o.status <> :cancelled',
        { cancelled: 'cancelled' },
      );
      const [condition, params] = queryBuilder.andWhere.mock.calls[1];
      expect(condition).toContain('o.userId = :userId OR ');
      expect(condition).toContain('= :phoneDigits');
      expect(params).toEqual({
        userId: 'user-id',
        phoneDigitsCount: 9,
        phoneDigits: '991234567',
      });
      expect(result).toBe(2);
    });

    it('should count by user only for a user without a phone', async () => {
      await repository.countCustomerUsages('c1', {
        userId: 'user-id',
        phoneNumber: null,
      });

      const [condition, params] = queryBuilder.andWhere.mock.calls[1];
      expect(condition).toBe('(o.userId = :userId)');
      expect(params.phoneDigits).toBeNull();
    });

    it('should not query without any customer identity', async () => {
      const result = await repository.countCustomerUsages('c1', {
        userId: null,
        phoneNumber: null,
      });

      expect(orderRepository.createQueryBuilder).not.toHaveBeenCalled();
      expect(result).toBe(0);
    });
  });
});
