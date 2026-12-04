import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Order } from '../../../entities/order.entity';
import { OrderQueryRepository } from './order-query.repository';

class TestOrderQueryRepository extends OrderQueryRepository {
  constructor(repository: Repository<Order>) {
    super(repository);
  }
}

describe('OrderQueryRepository', () => {
  let repository: TestOrderQueryRepository;
  let typeOrmRepository: any;

  beforeEach(() => {
    typeOrmRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
    };

    repository = new TestOrderQueryRepository(typeOrmRepository);
  });

  it('should find order by id', async () => {
    const order = { id: 'order-id' } as Order;
    typeOrmRepository.findOne.mockResolvedValue(order);

    const result = await repository.findById('order-id');

    expect(typeOrmRepository.findOne).toHaveBeenCalledWith({
      where: { id: 'order-id' },
      relations: {
        items: {
          product: true,
          variation: true,
        },
        user: true,
      },
    });
    expect(result).toEqual(order);
  });

  it('should throw when order not found', async () => {
    typeOrmRepository.findOne.mockResolvedValue(null);

    await expect(repository.findById('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should save order entity', async () => {
    const order = { id: 'order-id' } as Order;
    typeOrmRepository.save.mockResolvedValue(order);

    const result = await repository.save(order);

    expect(typeOrmRepository.save).toHaveBeenCalledWith(order);
    expect(result).toEqual(order);
  });

  describe('saveWithCouponUsage', () => {
    let manager: any;
    let queryBuilder: any;

    beforeEach(() => {
      queryBuilder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        setParameter: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 1 }),
      };
      manager = {
        save: jest.fn().mockImplementation((_entity, order) => order),
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      };
      typeOrmRepository.manager = {
        transaction: jest.fn((callback) => callback(manager)),
      };
    });

    it('should save the order and move the coupon usage in one transaction', async () => {
      const order = { id: 'order-id', couponId: 'coupon-id' } as Order;

      const result = await repository.saveWithCouponUsage(order, -1);

      expect(typeOrmRepository.manager.transaction).toHaveBeenCalled();
      expect(manager.save).toHaveBeenCalledWith(Order, order);
      expect(queryBuilder.set).toHaveBeenCalledWith({
        usedCount: expect.any(Function),
      });
      expect(queryBuilder.set.mock.calls[0][0].usedCount()).toBe(
        'GREATEST(used_count + :delta, 0)',
      );
      expect(queryBuilder.where).toHaveBeenCalledWith('id = :couponId', {
        couponId: 'coupon-id',
      });
      expect(queryBuilder.setParameter).toHaveBeenCalledWith('delta', -1);
      expect(result).toEqual(order);
    });

    it('should just save when the order has no coupon', async () => {
      const order = { id: 'order-id', couponId: null } as Order;
      typeOrmRepository.save.mockResolvedValue(order);

      const result = await repository.saveWithCouponUsage(order, -1);

      expect(typeOrmRepository.save).toHaveBeenCalledWith(order);
      expect(typeOrmRepository.manager.transaction).not.toHaveBeenCalled();
      expect(result).toEqual(order);
    });

    it('should just save when the usage does not change', async () => {
      const order = { id: 'order-id', couponId: 'coupon-id' } as Order;
      typeOrmRepository.save.mockResolvedValue(order);

      await repository.saveWithCouponUsage(order, 0);

      expect(typeOrmRepository.manager.transaction).not.toHaveBeenCalled();
    });
  });
});
