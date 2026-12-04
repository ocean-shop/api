import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Order } from '../../../entities/order.entity';
import { OrderRepository } from './order.repository';

describe('OrderRepository', () => {
  let repository: OrderRepository;
  let typeOrmRepository: any;

  beforeEach(async () => {
    typeOrmRepository = {
      findAndCount: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderRepository,
        {
          provide: getRepositoryToken(Order),
          useValue: typeOrmRepository,
        },
      ],
    }).compile();

    repository = module.get<OrderRepository>(OrderRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  it('should find all orders by shop id', async () => {
    const items = [{ id: 'order-1' }] as Order[];
    typeOrmRepository.findAndCount.mockResolvedValue([items, 1]);

    const result = await repository.findAllByShopId(
      'shop-id',
      0,
      20,
      'ORD-1001',
      'asc',
    );

    expect(typeOrmRepository.findAndCount).toHaveBeenCalledWith({
      where: { shopId: 'shop-id', orderNumber: expect.anything() },
      relations: {
        items: {
          product: true,
          variation: true,
        },
        user: true,
      },
      order: { createdAt: 'ASC' },
      skip: 0,
      take: 20,
    });
    expect(result).toEqual({ items, total: 1 });
  });

  it('should find all orders by shop id and user id', async () => {
    const items = [{ id: 'order-1' }] as Order[];
    typeOrmRepository.findAndCount.mockResolvedValue([items, 1]);

    const result = await repository.findAllByShopIdAndUserId(
      'shop-id',
      'user-id',
      10,
      5,
    );

    expect(typeOrmRepository.findAndCount).toHaveBeenCalledWith({
      where: { shopId: 'shop-id', userId: 'user-id' },
      relations: {
        items: {
          product: true,
          variation: true,
        },
        user: true,
      },
      order: { createdAt: 'DESC' },
      skip: 10,
      take: 5,
    });
    expect(result).toEqual({ items, total: 1 });
  });

  it('should remove order entity', async () => {
    const order = { id: 'order-id' } as Order;
    typeOrmRepository.remove.mockResolvedValue(order);

    const result = await repository.remove(order);

    expect(typeOrmRepository.remove).toHaveBeenCalledWith(order);
    expect(result).toEqual(order);
  });

  describe('removeWithCouponUsage', () => {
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
        remove: jest.fn().mockImplementation((_entity, order) => order),
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      };
      typeOrmRepository.manager = {
        transaction: jest.fn((callback) => callback(manager)),
      };
    });

    it('should remove the order and release the coupon use together', async () => {
      const order = { id: 'order-id', couponId: 'coupon-id' } as Order;

      const result = await repository.removeWithCouponUsage(order, -1);

      expect(manager.remove).toHaveBeenCalledWith(Order, order);
      expect(queryBuilder.where).toHaveBeenCalledWith('id = :couponId', {
        couponId: 'coupon-id',
      });
      expect(queryBuilder.setParameter).toHaveBeenCalledWith('delta', -1);
      expect(result).toEqual(order);
    });

    it('should just remove when there is nothing to release', async () => {
      const order = { id: 'order-id', couponId: null } as Order;
      typeOrmRepository.remove.mockResolvedValue(order);

      const result = await repository.removeWithCouponUsage(order, 0);

      expect(typeOrmRepository.remove).toHaveBeenCalledWith(order);
      expect(typeOrmRepository.manager.transaction).not.toHaveBeenCalled();
      expect(result).toEqual(order);
    });
  });
});
