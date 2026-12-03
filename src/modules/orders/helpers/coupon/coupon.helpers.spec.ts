import { CouponType } from '../../entities/enums/coupon.enum';
import { OrderStatus } from '../../entities/enums/order.enum';
import { PricedOrderLine } from '../../models/order.models';
import {
  calculateCouponDiscount,
  getCouponRejection,
  getCouponUsageDelta,
  normalizeCouponCode,
  toPhoneSubscriberDigits,
} from './coupon.helpers';

const NOW = new Date('2026-12-03T12:00:00Z');

const buildRules = (overrides: Record<string, unknown> = {}): any => ({
  isActive: true,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  usedCount: 0,
  minOrderAmount: null,
  ...overrides,
});

const buildDiscount = (overrides: Record<string, unknown> = {}): any => ({
  type: CouponType.PERCENTAGE,
  value: '10.00',
  maxDiscountAmount: null,
  excludeSaleItems: true,
  ...overrides,
});

const line = (unitPriceKopecks: number, isOnSale = false): PricedOrderLine => ({
  productId: 'p1',
  variationId: null,
  quantity: 1,
  unitPriceKopecks,
  isOnSale,
});

describe('coupon helpers', () => {
  describe('normalizeCouponCode', () => {
    it('should trim and upper-case the code', () => {
      expect(normalizeCouponCode('  summer10 ')).toBe('SUMMER10');
    });
  });

  describe('toPhoneSubscriberDigits', () => {
    it.each(['+380991234567', '380991234567', '0991234567'])(
      'should reduce %s to the last nine digits',
      (phone) => {
        expect(toPhoneSubscriberDigits(phone)).toBe('991234567');
      },
    );
  });

  describe('getCouponRejection', () => {
    it('should accept a coupon without restrictions', () => {
      expect(getCouponRejection(buildRules(), 100, NOW)).toBeNull();
    });

    it('should reject an inactive coupon', () => {
      expect(
        getCouponRejection(buildRules({ isActive: false }), 100, NOW),
      ).toBe('Промокод неактивний');
    });

    it('should reject a coupon that has not started', () => {
      expect(
        getCouponRejection(
          buildRules({ startsAt: new Date('2026-12-04T00:00:00Z') }),
          100,
          NOW,
        ),
      ).toBe('Промокод ще не діє');
    });

    it('should reject an expired coupon', () => {
      expect(getCouponRejection(buildRules({ endsAt: NOW }), 100, NOW)).toBe(
        'Термін дії промокоду минув',
      );
    });

    it('should accept a coupon within its period', () => {
      expect(
        getCouponRejection(
          buildRules({
            startsAt: new Date('2026-12-01T00:00:00Z'),
            endsAt: new Date('2026-12-31T00:00:00Z'),
          }),
          100,
          NOW,
        ),
      ).toBeNull();
    });

    it('should reject a coupon with no uses left', () => {
      expect(
        getCouponRejection(
          buildRules({ usageLimit: 5, usedCount: 5 }),
          100,
          NOW,
        ),
      ).toBe('Ліміт використань промокоду вичерпано');
    });

    it('should reject a subtotal below the minimum', () => {
      expect(
        getCouponRejection(
          buildRules({ minOrderAmount: '500.00' }),
          49999,
          NOW,
        ),
      ).toBe('Мінімальна сума замовлення для цього промокоду: 500.00 грн');
    });

    it('should accept a subtotal equal to the minimum', () => {
      expect(
        getCouponRejection(
          buildRules({ minOrderAmount: '500.00' }),
          50000,
          NOW,
        ),
      ).toBeNull();
    });
  });

  describe('calculateCouponDiscount', () => {
    it('should take a percentage of the eligible lines', () => {
      expect(
        calculateCouponDiscount(buildDiscount(), [line(10000), line(5000)]),
      ).toBe(1500);
    });

    it('should round a percentage to whole kopecks', () => {
      expect(
        calculateCouponDiscount(buildDiscount({ value: '15.00' }), [line(999)]),
      ).toBe(150);
    });

    it('should cap a percentage at the max discount', () => {
      expect(
        calculateCouponDiscount(
          buildDiscount({ value: '50.00', maxDiscountAmount: '100.00' }),
          [line(100000)],
        ),
      ).toBe(10000);
    });

    it('should skip sale items when the coupon excludes them', () => {
      expect(
        calculateCouponDiscount(buildDiscount(), [
          line(10000),
          line(5000, true),
        ]),
      ).toBe(1000);
    });

    it('should include sale items when the coupon allows them', () => {
      expect(
        calculateCouponDiscount(buildDiscount({ excludeSaleItems: false }), [
          line(10000),
          line(5000, true),
        ]),
      ).toBe(1500);
    });

    it('should return 0 when every line is on sale', () => {
      expect(
        calculateCouponDiscount(buildDiscount(), [line(10000, true)]),
      ).toBe(0);
    });

    it('should subtract a fixed amount', () => {
      expect(
        calculateCouponDiscount(
          buildDiscount({ type: CouponType.FIXED, value: '150.00' }),
          [line(100000)],
        ),
      ).toBe(15000);
    });

    it('should never discount more than the eligible amount', () => {
      expect(
        calculateCouponDiscount(
          buildDiscount({ type: CouponType.FIXED, value: '500.00' }),
          [line(20000)],
        ),
      ).toBe(20000);
    });
  });

  describe('getCouponUsageDelta', () => {
    it('should be 0 for an order without a coupon', () => {
      expect(
        getCouponUsageDelta(null, OrderStatus.PENDING, OrderStatus.CANCELLED),
      ).toBe(0);
    });

    it('should return the use when an order is cancelled', () => {
      expect(
        getCouponUsageDelta('c', OrderStatus.SHIPPED, OrderStatus.CANCELLED),
      ).toBe(-1);
    });

    it('should take the use again when a cancelled order is restored', () => {
      expect(
        getCouponUsageDelta('c', OrderStatus.CANCELLED, OrderStatus.PENDING),
      ).toBe(1);
    });

    it.each([
      [OrderStatus.PENDING, OrderStatus.PROCESSING],
      [OrderStatus.CANCELLED, OrderStatus.CANCELLED],
    ])('should be 0 from %s to %s', (from, to) => {
      expect(getCouponUsageDelta('c', from, to)).toBe(0);
    });
  });
});
