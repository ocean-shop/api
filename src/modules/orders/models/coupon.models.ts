import { ListResponse } from '../../../core/response/models/response.models';
import { Coupon } from '../entities/coupon.entity';

export type CouponListResponse = ListResponse<Coupon>;

export type CouponFilters = {
  shopId: string;
  search?: string;
  isActive?: boolean;
};

/** The coupon fields the eligibility check reads. */
export type CouponRules = Pick<
  Coupon,
  | 'isActive'
  | 'startsAt'
  | 'endsAt'
  | 'usageLimit'
  | 'usedCount'
  | 'minOrderAmount'
>;

/** The coupon fields the discount calculation reads. */
export type CouponDiscountRules = Pick<
  Coupon,
  'type' | 'value' | 'maxDiscountAmount' | 'excludeSaleItems'
>;
