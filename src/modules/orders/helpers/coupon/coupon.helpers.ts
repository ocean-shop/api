import { UA_PHONE_SUBSCRIBER_DIGITS } from '../../../user/constants/phone.constants';
import { COUPON_MESSAGES } from '../../constants/coupon-messages.constants';
import { COUPON_PERCENTAGE_MAX } from '../../constants/coupon.constants';
import { CouponType } from '../../entities/enums/coupon.enum';
import { OrderStatus } from '../../entities/enums/order.enum';
import { CouponDiscountRules, CouponRules } from '../../models/coupon.models';
import { PricedOrderLine } from '../../models/order.models';
import { toKopecks } from '../order-email/order-email.helpers';
import { sumOrderLines } from '../order-pricing/order-pricing.helpers';

/** Codes are stored upper-cased, so `summer10` finds `SUMMER10`. */
export const normalizeCouponCode = (code: string): string =>
  code.trim().toUpperCase();

/**
 * Last nine digits: `+380…`, `380…` and `0…` spellings of one number match,
 * which is how a guest's earlier orders are recognised.
 */
export const toPhoneSubscriberDigits = (phone: string): string =>
  phone.replace(/\D/g, '').slice(-UA_PHONE_SUBSCRIBER_DIGITS);

/** Why the coupon can't be applied right now, or `null` when it can. */
export const getCouponRejection = (
  coupon: CouponRules,
  subtotalKopecks: number,
  now: Date,
): string | null => {
  if (!coupon.isActive) {
    return COUPON_MESSAGES.INACTIVE;
  }

  if (coupon.startsAt && coupon.startsAt > now) {
    return COUPON_MESSAGES.NOT_STARTED;
  }

  if (coupon.endsAt && coupon.endsAt <= now) {
    return COUPON_MESSAGES.EXPIRED;
  }

  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return COUPON_MESSAGES.USAGE_LIMIT_REACHED;
  }

  if (
    coupon.minOrderAmount !== null &&
    subtotalKopecks < toKopecks(coupon.minOrderAmount)
  ) {
    return COUPON_MESSAGES.minOrderAmount(coupon.minOrderAmount);
  }

  return null;
};

/**
 * The discount in kopecks, never above the eligible amount. `0` means no line
 * is eligible (all are on sale and the coupon excludes sale items).
 */
export const calculateCouponDiscount = (
  coupon: CouponDiscountRules,
  lines: PricedOrderLine[],
): number => {
  const eligibleLines = coupon.excludeSaleItems
    ? lines.filter((line) => !line.isOnSale)
    : lines;
  const base = sumOrderLines(eligibleLines);

  if (base === 0) {
    return 0;
  }

  if (coupon.type === CouponType.FIXED) {
    return Math.min(toKopecks(coupon.value), base);
  }

  const discount = Math.round(
    (base * Number(coupon.value)) / COUPON_PERCENTAGE_MAX,
  );
  const capped =
    coupon.maxDiscountAmount === null
      ? discount
      : Math.min(discount, toKopecks(coupon.maxDiscountAmount));

  return Math.min(capped, base);
};

/**
 * How `used_count` moves when an order changes status: cancelling returns the
 * use, restoring a cancelled order takes it again.
 */
export const getCouponUsageDelta = (
  couponId: string | null,
  from: OrderStatus,
  to: OrderStatus,
): number => {
  if (!couponId) {
    return 0;
  }

  const wasCancelled = from === OrderStatus.CANCELLED;
  const isCancelled = to === OrderStatus.CANCELLED;

  if (!wasCancelled && isCancelled) {
    return -1;
  }

  if (wasCancelled && !isCancelled) {
    return 1;
  }

  return 0;
};
