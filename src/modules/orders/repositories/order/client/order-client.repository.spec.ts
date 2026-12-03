import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Product } from '../../../../catalog/entities/product.entity';
import { OrderProduct } from '../../../entities/order-product.entity';
import { Order } from '../../../entities/order.entity';
import { OrderClientRepository } from './order-client.repository';

describe('OrderClientRepository', () => {
  let repository: OrderClientRepository;
  let typeOrmRepository: any;
  let productRepository: any;

  beforeEach(async () => {
    typeOrmRepository = {
      create: jest.fn(),
    };

    productRepository = {
      find: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderClientRepository,
        {
          provide: getRepositoryToken(Order),
          useValue: typeOrmRepository,
        },
        {
          provide: getRepositoryToken(Product),
          useValue: productRepository,
        },
      ],
    }).compile();

    repository = module.get<OrderClientRepository>(OrderClientRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  it('should create order entity', () => {
    const payload = { shopId: 'shop-id', userId: 'user-id' };
    const order = { id: 'order-id', ...payload };
    typeOrmRepository.create.mockReturnValue(order);

    const result = repository.create(payload);

    expect(typeOrmRepository.create).toHaveBeenCalledWith(payload);
    expect(result).toEqual(order);
  });

  describe('createWithItems', () => {
    let manager: any;
    let numberQueryBuilder: any;
    let couponQueryBuilder: any;
    const items = [
      {
        productId: 'p1',
        variationId: 'v1',
        unitPrice: '10.50',
        quantity: 2,
      },
    ];

    beforeEach(() => {
      numberQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ lastOrderNumber: '41' }),
      };
      couponQueryBuilder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 1 }),
      };
      manager = {
        query: jest.fn().mockResolvedValue(undefined),
        createQueryBuilder: jest.fn((entity?: unknown) =>
          entity === Order ? numberQueryBuilder : couponQueryBuilder,
        ),
        create: jest.fn((_entity, payload) => payload),
        save: jest.fn((entity, value) =>
          entity === Order ? { ...value, id: 'order-id' } : value,
        ),
      };
      typeOrmRepository.manager = {
        transaction: jest.fn((callback) => callback(manager)),
      };
    });

    it('should save the order with the next number and its items', async () => {
      const result = await repository.createWithItems(
        { shopId: 'shop-id', couponId: null } as any,
        items,
      );

      expect(manager.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        ['shop-id'],
      );
      expect(numberQueryBuilder.where).toHaveBeenCalledWith(
        'order.shopId = :shopId',
        { shopId: 'shop-id' },
      );
      expect(manager.save).toHaveBeenCalledWith(Order, {
        shopId: 'shop-id',
        couponId: null,
        orderNumber: '42',
      });
      expect(manager.save).toHaveBeenCalledWith(OrderProduct, [
        { ...items[0], orderId: 'order-id' },
      ]);
      expect(couponQueryBuilder.execute).not.toHaveBeenCalled();
      expect(result.orderNumber).toBe('42');
    });

    it('should start from 1 when the shop has no orders', async () => {
      numberQueryBuilder.getRawOne.mockResolvedValue(undefined);

      const result = await repository.createWithItems(
        { shopId: 'shop-id' } as any,
        items,
      );

      expect(result.orderNumber).toBe('1');
    });

    it('should take a coupon use within the limit', async () => {
      await repository.createWithItems(
        { shopId: 'shop-id', couponId: 'coupon-id' } as any,
        items,
      );

      expect(couponQueryBuilder.where).toHaveBeenCalledWith('id = :couponId', {
        couponId: 'coupon-id',
      });
      expect(couponQueryBuilder.andWhere).toHaveBeenCalledWith(
        '(usage_limit IS NULL OR used_count < usage_limit)',
      );
      expect(couponQueryBuilder.set.mock.calls[0][0].usedCount()).toBe(
        'used_count + 1',
      );
    });

    it('should fail without saving when the coupon limit is reached', async () => {
      couponQueryBuilder.execute.mockResolvedValue({ affected: 0 });

      await expect(
        repository.createWithItems(
          { shopId: 'shop-id', couponId: 'coupon-id' } as any,
          items,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('findProductsForPricing', () => {
    it('should load the shop products with their variations', async () => {
      const products = [{ id: 'p1' }];
      productRepository.find.mockResolvedValue(products);

      const result = await repository.findProductsForPricing('shop-id', [
        'p1',
        'p1',
      ]);

      expect(productRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { shopId: 'shop-id', id: expect.anything() },
          relations: { variations: true },
        }),
      );
      expect(result).toEqual(products);
    });

    it('should skip the lookup when there are no products', async () => {
      const result = await repository.findProductsForPricing('shop-id', []);

      expect(productRepository.find).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  it('should return the first image url per product by sort order', async () => {
    productRepository.find.mockResolvedValue([
      {
        id: 'p1',
        images: [
          { url: 'second.jpg', sort: 2 },
          { url: 'first.jpg', sort: 1 },
        ],
      },
      { id: 'p2', images: [] },
      { id: 'p3' },
    ]);

    const result = await repository.findProductImageUrls(['p1', 'p2', 'p3']);

    expect(productRepository.find).toHaveBeenCalledWith({
      where: { id: expect.anything() },
      relations: { images: true },
      select: { id: true, images: { url: true, sort: true } },
    });
    expect(result).toEqual(new Map([['p1', 'first.jpg']]));
  });

  it('should skip image lookup when there are no products', async () => {
    const result = await repository.findProductImageUrls([]);

    expect(productRepository.find).not.toHaveBeenCalled();
    expect(result).toEqual(new Map());
  });
});
