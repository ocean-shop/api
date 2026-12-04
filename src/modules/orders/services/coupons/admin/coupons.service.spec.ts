import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { CouponType } from '../../../entities/enums/coupon.enum';
import { CouponRepository } from '../../../repositories/coupon/admin/coupon.repository';
import { CouponsService } from './coupons.service';

const buildQueryFailedError = (
  code: string,
  constraint: string,
): QueryFailedError => {
  const error = new QueryFailedError('INSERT', [], new Error('failed'));
  Object.assign(error, { code, constraint });
  return error;
};

describe('CouponsService', () => {
  let service: CouponsService;
  let couponRepository: CouponRepository;

  beforeEach(async () => {
    const couponRepositoryMock = {
      findAllPaginated: jest.fn(),
      findById: jest.fn(),
      existsInOrders: jest.fn(),
      create: jest.fn((payload) => payload),
      save: jest.fn(async (coupon) => coupon),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CouponsService,
        { provide: CouponRepository, useValue: couponRepositoryMock },
      ],
    }).compile();

    service = module.get<CouponsService>(CouponsService);
    couponRepository = module.get<CouponRepository>(CouponRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listCoupons', () => {
    it('should pass the present filters and paginate', async () => {
      jest
        .mocked(couponRepository.findAllPaginated)
        .mockResolvedValue({ items: [{ id: 'c1' }] as any, total: 21 });

      const result = await service.listCoupons({
        shopId: 'shop-id',
        page: 2,
        limit: 20,
        search: 'SUM',
        isActive: false,
      });

      expect(couponRepository.findAllPaginated).toHaveBeenCalledWith(
        { shopId: 'shop-id', search: 'SUM', isActive: false },
        20,
        20,
      );
      expect(result).toEqual({
        items: [{ id: 'c1' }],
        total: 21,
        page: 2,
        limit: 20,
        totalPages: 2,
      });
    });

    it('should leave out absent filters', async () => {
      jest
        .mocked(couponRepository.findAllPaginated)
        .mockResolvedValue({ items: [], total: 0 });

      await service.listCoupons({ shopId: 'shop-id', page: 1, limit: 20 });

      expect(couponRepository.findAllPaginated).toHaveBeenCalledWith(
        { shopId: 'shop-id' },
        0,
        20,
      );
    });
  });

  it('should get coupon by id', async () => {
    const coupon = { id: 'c1' } as any;
    jest.mocked(couponRepository.findById).mockResolvedValue(coupon);

    const result = await service.getCouponById('c1');

    expect(couponRepository.findById).toHaveBeenCalledWith('c1');
    expect(result).toEqual(coupon);
  });

  describe('createCoupon', () => {
    it('should create a coupon with defaults', async () => {
      const result = await service.createCoupon({
        shopId: 'shop-id',
        code: 'SUMMER10',
        type: CouponType.PERCENTAGE,
        value: 10,
      });

      const expected = {
        shopId: 'shop-id',
        code: 'SUMMER10',
        type: CouponType.PERCENTAGE,
        value: '10',
        minOrderAmount: null,
        maxDiscountAmount: null,
        startsAt: null,
        endsAt: null,
        usageLimit: null,
        usageLimitPerCustomer: null,
        excludeSaleItems: true,
        isActive: true,
      };
      expect(couponRepository.create).toHaveBeenCalledWith(expected);
      expect(couponRepository.save).toHaveBeenCalledWith(expected);
      expect(result).toEqual(expected);
    });

    it('should store all the optional rules', async () => {
      const startsAt = new Date('2026-12-01T00:00:00Z');
      const endsAt = new Date('2026-12-31T00:00:00Z');

      await service.createCoupon({
        shopId: 'shop-id',
        code: 'MINUS100',
        type: CouponType.FIXED,
        value: 100,
        minOrderAmount: 1000,
        maxDiscountAmount: 100,
        startsAt,
        endsAt,
        usageLimit: 50,
        usageLimitPerCustomer: 1,
        excludeSaleItems: false,
        isActive: false,
      });

      expect(couponRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          minOrderAmount: '1000',
          maxDiscountAmount: '100',
          startsAt,
          endsAt,
          usageLimit: 50,
          usageLimitPerCustomer: 1,
          excludeSaleItems: false,
          isActive: false,
        }),
      );
    });

    it('should reject a percentage above 100', async () => {
      await expect(
        service.createCoupon({
          shopId: 'shop-id',
          code: 'TOO_MUCH',
          type: CouponType.PERCENTAGE,
          value: 150,
        }),
      ).rejects.toThrow('Відсоток знижки не може перевищувати 100');
      expect(couponRepository.save).not.toHaveBeenCalled();
    });

    it('should reject an end date before the start date', async () => {
      await expect(
        service.createCoupon({
          shopId: 'shop-id',
          code: 'BACKWARDS',
          type: CouponType.FIXED,
          value: 10,
          startsAt: new Date('2026-12-31T00:00:00Z'),
          endsAt: new Date('2026-12-01T00:00:00Z'),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should map a duplicate code to a 400', async () => {
      jest
        .mocked(couponRepository.save)
        .mockRejectedValue(
          buildQueryFailedError('23505', 'uq_coupons_shop_code'),
        );

      await expect(
        service.createCoupon({
          shopId: 'shop-id',
          code: 'SUMMER10',
          type: CouponType.FIXED,
          value: 10,
        }),
      ).rejects.toThrow('Промокод з таким кодом уже існує в цьому магазині');
    });

    it('should map a missing shop to a 404', async () => {
      jest
        .mocked(couponRepository.save)
        .mockRejectedValue(buildQueryFailedError('23503', 'fk_coupons_shop'));

      await expect(
        service.createCoupon({
          shopId: 'missing',
          code: 'SUMMER10',
          type: CouponType.FIXED,
          value: 10,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should rethrow unknown errors unchanged', async () => {
      const error = new Error('connection lost');
      jest.mocked(couponRepository.save).mockRejectedValue(error);

      await expect(
        service.createCoupon({
          shopId: 'shop-id',
          code: 'SUMMER10',
          type: CouponType.FIXED,
          value: 10,
        }),
      ).rejects.toBe(error);
    });
  });

  describe('updateCoupon', () => {
    const existing = (): any => ({
      id: 'c1',
      code: 'OLD',
      type: CouponType.FIXED,
      value: '50.00',
      minOrderAmount: '100.00',
      maxDiscountAmount: null,
      startsAt: null,
      endsAt: null,
      usageLimit: 10,
      usageLimitPerCustomer: null,
      excludeSaleItems: true,
      isActive: true,
    });

    it('should change only the sent fields and clear nulls', async () => {
      jest.mocked(couponRepository.findById).mockResolvedValue(existing());
      const endsAt = new Date('2026-12-31T00:00:00Z');

      const result = await service.updateCoupon('c1', {
        code: 'NEW',
        type: CouponType.PERCENTAGE,
        value: 20,
        minOrderAmount: null,
        maxDiscountAmount: 300,
        startsAt: null,
        endsAt,
        usageLimit: null,
        usageLimitPerCustomer: 2,
        excludeSaleItems: false,
        isActive: false,
      });

      expect(couponRepository.save).toHaveBeenCalledWith({
        id: 'c1',
        code: 'NEW',
        type: CouponType.PERCENTAGE,
        value: '20',
        minOrderAmount: null,
        maxDiscountAmount: '300',
        startsAt: null,
        endsAt,
        usageLimit: null,
        usageLimitPerCustomer: 2,
        excludeSaleItems: false,
        isActive: false,
      });
      expect(result.code).toBe('NEW');
    });

    it('should keep everything when nothing is sent', async () => {
      jest.mocked(couponRepository.findById).mockResolvedValue(existing());

      await service.updateCoupon('c1', {});

      expect(couponRepository.save).toHaveBeenCalledWith(existing());
    });

    it('should validate the merged coupon', async () => {
      jest
        .mocked(couponRepository.findById)
        .mockResolvedValue({ ...existing(), value: '150.00' });

      await expect(
        service.updateCoupon('c1', { type: CouponType.PERCENTAGE }),
      ).rejects.toThrow(BadRequestException);
      expect(couponRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('removeCoupon', () => {
    it('should remove an unused coupon', async () => {
      const coupon = { id: 'c1' } as any;
      jest.mocked(couponRepository.findById).mockResolvedValue(coupon);
      jest.mocked(couponRepository.existsInOrders).mockResolvedValue(false);

      const result = await service.removeCoupon('c1');

      expect(couponRepository.remove).toHaveBeenCalledWith(coupon);
      expect(result).toEqual({ message: 'Промокод успішно видалено' });
    });

    it('should refuse to remove a coupon seen in orders', async () => {
      jest
        .mocked(couponRepository.findById)
        .mockResolvedValue({ id: 'c1' } as any);
      jest.mocked(couponRepository.existsInOrders).mockResolvedValue(true);

      await expect(service.removeCoupon('c1')).rejects.toThrow(
        ConflictException,
      );
      expect(couponRepository.remove).not.toHaveBeenCalled();
    });
  });
});
