import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { CouponType } from '../../../entities/enums/coupon.enum';
import {
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderShippingMethod,
  OrderStatus,
} from '../../../entities/enums/order.enum';
import { CheckoutQuote } from '../../../models/order.models';
import { OrderClientRepository } from '../../../repositories/order/client/order-client.repository';
import { CheckoutService } from '../../checkout/checkout.service';
import { OrderEmailService } from '../../email/order-email.service';
import { OrdersClientService } from './orders-client.service';

describe('OrdersClientService', () => {
  let service: OrdersClientService;
  let orderClientRepository: OrderClientRepository;
  let checkoutService: CheckoutService;
  let orderEmailService: { sendOrderCreatedEmail: jest.Mock };
  let eventEmitter: { emit: jest.Mock };

  const baseDto = {
    shopId: 'shop-id',
    shippingNumber: 'TTN-1001',
    paymentMethod: OrderPaymentMethod.CARD,
    shippingMethod: OrderShippingMethod.NOVA,
    items: [
      { productId: 'product-id', variationId: 'variation-id', quantity: 2 },
    ],
  };

  const quote: CheckoutQuote = {
    lines: [
      {
        productId: 'product-id',
        variationId: 'variation-id',
        quantity: 2,
        unitPriceKopecks: 5000,
        isOnSale: false,
      },
    ],
    subtotalKopecks: 10000,
    discountKopecks: 1000,
    totalKopecks: 9000,
    coupon: {
      id: 'coupon-id',
      code: 'SUMMER10',
      type: CouponType.PERCENTAGE,
      value: '10.00',
    } as any,
  };

  const arrangeCreate = (fullOrder: any): void => {
    jest.mocked(checkoutService.quoteOrder).mockResolvedValue(quote);
    jest
      .mocked(orderClientRepository.create)
      .mockImplementation((payload) => payload as any);
    jest
      .mocked(orderClientRepository.createWithItems)
      .mockResolvedValue({ id: 'order-id' } as any);
    jest.mocked(orderClientRepository.findById).mockResolvedValue(fullOrder);
  };

  beforeEach(async () => {
    eventEmitter = { emit: jest.fn() };

    orderEmailService = {
      sendOrderCreatedEmail: jest.fn().mockResolvedValue(undefined),
    };

    const orderClientRepositoryMock = {
      findById: jest.fn(),
      findAllByShopIdAndUserId: jest.fn(),
      create: jest.fn(),
      createWithItems: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersClientService,
        { provide: OrderClientRepository, useValue: orderClientRepositoryMock },
        { provide: CheckoutService, useValue: { quoteOrder: jest.fn() } },
        { provide: OrderEmailService, useValue: orderEmailService },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<OrdersClientService>(OrdersClientService);
    orderClientRepository = module.get<OrderClientRepository>(
      OrderClientRepository,
    );
    checkoutService = module.get<CheckoutService>(CheckoutService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('quoteOrder', () => {
    it('should quote the cart for the logged-in user and phone', async () => {
      jest.mocked(checkoutService.quoteOrder).mockResolvedValue(quote);

      const result = await service.quoteOrder(
        { ...baseDto, couponCode: 'summer10', phoneNumber: '0991234567' },
        { sub: 'user-id' } as any,
      );

      expect(checkoutService.quoteOrder).toHaveBeenCalledWith({
        shopId: 'shop-id',
        items: baseDto.items,
        couponCode: 'summer10',
        customer: { userId: 'user-id', phoneNumber: '0991234567' },
      });
      expect(result).toEqual({
        items: [
          {
            productId: 'product-id',
            variationId: 'variation-id',
            quantity: 2,
            unitPrice: 50,
            totalPrice: 100,
          },
        ],
        subtotalAmount: 100,
        discountAmount: 10,
        totalAmount: 90,
        coupon: { code: 'SUMMER10', type: CouponType.PERCENTAGE, value: 10 },
      });
    });

    it('should quote for a guest', async () => {
      jest.mocked(checkoutService.quoteOrder).mockResolvedValue(quote);

      await service.quoteOrder(baseDto);

      expect(checkoutService.quoteOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          customer: { userId: null, phoneNumber: null },
        }),
      );
    });
  });

  describe('createOrder', () => {
    it('should store server-side amounts, the coupon and the token user', async () => {
      const fullOrder = { id: 'order-id', items: [] } as any;
      arrangeCreate(fullOrder);

      const result = await service.createOrder(
        { ...baseDto, couponCode: 'SUMMER10', phoneNumber: '0991234567' },
        { sub: 'user-id' } as any,
      );

      expect(checkoutService.quoteOrder).toHaveBeenCalledWith({
        shopId: 'shop-id',
        items: baseDto.items,
        couponCode: 'SUMMER10',
        customer: { userId: 'user-id', phoneNumber: '0991234567' },
      });
      expect(orderClientRepository.create).toHaveBeenCalledWith({
        shopId: 'shop-id',
        userId: 'user-id',
        shippingNumber: 'TTN-1001',
        firstName: null,
        lastName: null,
        middleName: null,
        email: null,
        phoneNumber: '0991234567',
        subtotalAmount: '100.00',
        discountAmount: '10.00',
        totalAmount: '90.00',
        couponId: 'coupon-id',
        couponCode: 'SUMMER10',
        paymentMethod: OrderPaymentMethod.CARD,
        paymentStatus: OrderPaymentStatus.UNPAID,
        shippingMethod: OrderShippingMethod.NOVA,
        status: OrderStatus.PENDING,
      });
      expect(orderClientRepository.createWithItems).toHaveBeenCalledWith(
        expect.objectContaining({ couponId: 'coupon-id' }),
        [
          {
            productId: 'product-id',
            variationId: 'variation-id',
            unitPrice: '50.00',
            quantity: 2,
          },
        ],
      );
      expect(orderClientRepository.findById).toHaveBeenCalledWith('order-id');
      expect(orderEmailService.sendOrderCreatedEmail).toHaveBeenCalledWith(
        fullOrder,
      );
      expect(result).toEqual(fullOrder);
    });

    it('should create a guest order without a coupon', async () => {
      arrangeCreate({ id: 'order-id', items: [] });
      jest
        .mocked(checkoutService.quoteOrder)
        .mockResolvedValue({ ...quote, discountKopecks: 0, coupon: null });

      await service.createOrder(baseDto);

      expect(orderClientRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: null,
          discountAmount: '0.00',
          couponId: null,
          couponCode: null,
        }),
      );
    });

    it('should not save the order when the cart is rejected', async () => {
      jest
        .mocked(checkoutService.quoteOrder)
        .mockRejectedValue(new BadRequestException('Промокод не знайдено'));

      await expect(service.createOrder(baseDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(orderClientRepository.createWithItems).not.toHaveBeenCalled();
    });

    it('should emit order created for admin notifications', async () => {
      const fullOrder = {
        id: 'order-id',
        shopId: 'shop-id',
        orderNumber: '1001',
        totalAmount: '90.00',
        firstName: 'Taras',
        lastName: 'Shevchenko',
        items: [],
      } as any;
      arrangeCreate(fullOrder);

      await service.createOrder(baseDto);

      expect(eventEmitter.emit).toHaveBeenCalledWith('order.created', {
        shopId: 'shop-id',
        orderId: 'order-id',
        orderNumber: '1001',
        totalAmount: '90.00',
        firstName: 'Taras',
        lastName: 'Shevchenko',
      });
    });

    it('should still return the order when the email fails to send', async () => {
      const fullOrder = { id: 'order-id', items: [] } as any;
      arrangeCreate(fullOrder);
      orderEmailService.sendOrderCreatedEmail.mockRejectedValue(
        new Error('Resend down'),
      );

      const result = await service.createOrder(baseDto);
      await new Promise(process.nextTick);

      expect(result).toEqual(fullOrder);
    });
  });

  it('should list orders by user id with pagination', async () => {
    const items = [{ id: 'order-1' }] as any;
    jest
      .mocked(orderClientRepository.findAllByShopIdAndUserId)
      .mockResolvedValue({ items, total: 21 });

    const result = await service.listOrdersByUser(
      'user-id',
      { shopId: 'shop-id', page: 2, limit: 20 },
      { sub: 'user-id', role: 'user' } as any,
    );

    expect(orderClientRepository.findAllByShopIdAndUserId).toHaveBeenCalledWith(
      'shop-id',
      'user-id',
      20,
      20,
    );
    expect(result).toEqual({
      items,
      total: 21,
      page: 2,
      limit: 20,
      totalPages: 2,
    });
  });

  it('should forbid client listing orders of another user', async () => {
    await expect(
      service.listOrdersByUser(
        'other-user-id',
        { shopId: 'shop-id', page: 1, limit: 20 },
        { sub: 'user-id', role: 'user' } as any,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(
      orderClientRepository.findAllByShopIdAndUserId,
    ).not.toHaveBeenCalled();
  });

  it('should allow admin to list orders of any user', async () => {
    jest
      .mocked(orderClientRepository.findAllByShopIdAndUserId)
      .mockResolvedValue({ items: [], total: 0 });

    const result = await service.listOrdersByUser(
      'other-user-id',
      { shopId: 'shop-id', page: 1, limit: 20 },
      { sub: 'admin-id', role: 'admin' } as any,
    );

    expect(result.totalPages).toBe(0);
  });

  it('should get own order by id', async () => {
    const order = { id: 'order-id', userId: 'user-id' } as any;
    jest.mocked(orderClientRepository.findById).mockResolvedValue(order);

    const result = await service.getOrderById('order-id', {
      sub: 'user-id',
      role: 'user',
    } as any);

    expect(orderClientRepository.findById).toHaveBeenCalledWith('order-id');
    expect(result).toEqual(order);
  });

  it('should forbid client getting order of another user', async () => {
    jest
      .mocked(orderClientRepository.findById)
      .mockResolvedValue({ id: 'order-id', userId: 'other-user-id' } as any);

    await expect(
      service.getOrderById('order-id', { sub: 'user-id', role: 'user' } as any),
    ).rejects.toThrow(ForbiddenException);
  });
});
