import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ProductStatus,
  ProductType,
} from '../../../catalog/entities/enums/product.enum';
import { CouponType } from '../../entities/enums/coupon.enum';
import { CouponClientRepository } from '../../repositories/coupon/client/coupon-client.repository';
import { OrderClientRepository } from '../../repositories/order/client/order-client.repository';
import { CheckoutService } from './checkout.service';

const product = {
  id: 'p1',
  name: 'Футболка',
  type: ProductType.SIMPLE,
  status: ProductStatus.ACTIVE,
  available: true,
  price: '100.00',
  oldPrice: null,
  variations: [],
} as any;

const buildCoupon = (overrides: Record<string, unknown> = {}): any => ({
  id: 'coupon-id',
  code: 'SUMMER10',
  type: CouponType.PERCENTAGE,
  value: '10.00',
  minOrderAmount: null,
  maxDiscountAmount: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  usageLimitPerCustomer: null,
  usedCount: 0,
  excludeSaleItems: true,
  isActive: true,
  ...overrides,
});

describe('CheckoutService', () => {
  let service: CheckoutService;
  let orderClientRepository: OrderClientRepository;
  let couponClientRepository: CouponClientRepository;

  const guest = { userId: null, phoneNumber: null };
  const input = {
    shopId: 'shop-id',
    items: [
      { productId: 'p1', quantity: 1 },
      { productId: 'p1', quantity: 2 },
    ],
    customer: guest,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckoutService,
        {
          provide: OrderClientRepository,
          useValue: { findProductsForPricing: jest.fn() },
        },
        {
          provide: CouponClientRepository,
          useValue: {
            findByShopIdAndCode: jest.fn(),
            countCustomerUsages: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<CheckoutService>(CheckoutService);
    orderClientRepository = module.get<OrderClientRepository>(
      OrderClientRepository,
    );
    couponClientRepository = module.get<CouponClientRepository>(
      CouponClientRepository,
    );

    jest
      .mocked(orderClientRepository.findProductsForPricing)
      .mockResolvedValue([product]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should price the merged cart from the catalog without a coupon', async () => {
    const result = await service.quoteOrder(input);

    expect(orderClientRepository.findProductsForPricing).toHaveBeenCalledWith(
      'shop-id',
      ['p1'],
    );
    expect(couponClientRepository.findByShopIdAndCode).not.toHaveBeenCalled();
    expect(result).toEqual({
      lines: [
        {
          productId: 'p1',
          variationId: null,
          quantity: 3,
          unitPriceKopecks: 10000,
          isOnSale: false,
        },
      ],
      subtotalKopecks: 30000,
      discountKopecks: 0,
      totalKopecks: 30000,
      coupon: null,
    });
  });

  it('should apply a normalized coupon code', async () => {
    const coupon = buildCoupon();
    jest
      .mocked(couponClientRepository.findByShopIdAndCode)
      .mockResolvedValue(coupon);

    const result = await service.quoteOrder({
      ...input,
      couponCode: ' summer10 ',
    });

    expect(couponClientRepository.findByShopIdAndCode).toHaveBeenCalledWith(
      'shop-id',
      'SUMMER10',
    );
    expect(couponClientRepository.countCustomerUsages).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      subtotalKopecks: 30000,
      discountKopecks: 3000,
      totalKopecks: 27000,
      coupon,
    });
  });

  it('should reject an unknown code', async () => {
    jest
      .mocked(couponClientRepository.findByShopIdAndCode)
      .mockResolvedValue(null);

    await expect(
      service.quoteOrder({ ...input, couponCode: 'NOPE' }),
    ).rejects.toThrow('Промокод не знайдено');
  });

  it('should reject a coupon that fails its rules', async () => {
    jest
      .mocked(couponClientRepository.findByShopIdAndCode)
      .mockResolvedValue(buildCoupon({ isActive: false }));

    await expect(
      service.quoteOrder({ ...input, couponCode: 'SUMMER10' }),
    ).rejects.toThrow('Промокод неактивний');
  });

  it('should reject a cart where every item is already on sale', async () => {
    jest
      .mocked(orderClientRepository.findProductsForPricing)
      .mockResolvedValue([{ ...product, oldPrice: '150.00' }]);
    jest
      .mocked(couponClientRepository.findByShopIdAndCode)
      .mockResolvedValue(buildCoupon());

    await expect(
      service.quoteOrder({ ...input, couponCode: 'SUMMER10' }),
    ).rejects.toThrow(
      'Промокод не діє на товари, які вже продаються зі знижкою',
    );
  });

  describe('per-customer limit', () => {
    beforeEach(() => {
      jest
        .mocked(couponClientRepository.findByShopIdAndCode)
        .mockResolvedValue(buildCoupon({ usageLimitPerCustomer: 1 }));
    });

    it('should ask a guest without a phone to identify', async () => {
      await expect(
        service.quoteOrder({ ...input, couponCode: 'SUMMER10' }),
      ).rejects.toThrow(BadRequestException);
      expect(couponClientRepository.countCustomerUsages).not.toHaveBeenCalled();
    });

    it('should let a guest with a phone use it once', async () => {
      const customer = { userId: null, phoneNumber: '0991234567' };
      jest
        .mocked(couponClientRepository.countCustomerUsages)
        .mockResolvedValue(0);

      const result = await service.quoteOrder({
        ...input,
        customer,
        couponCode: 'SUMMER10',
      });

      expect(couponClientRepository.countCustomerUsages).toHaveBeenCalledWith(
        'coupon-id',
        customer,
      );
      expect(result.discountKopecks).toBe(3000);
    });

    it('should reject a customer who already used it', async () => {
      jest
        .mocked(couponClientRepository.countCustomerUsages)
        .mockResolvedValue(1);

      await expect(
        service.quoteOrder({
          ...input,
          customer: { userId: 'user-id', phoneNumber: null },
          couponCode: 'SUMMER10',
        }),
      ).rejects.toThrow('Ви вже використали цей промокод');
    });
  });
});
