/** Unique constraints that reject a code already taken in the shop. */
export const COUPON_DUPLICATE_CODE_CONSTRAINTS: readonly string[] = [
  'uq_coupons_shop_code',
];

/** Foreign key that rejects a coupon for a missing shop. */
export const COUPON_SHOP_FK_CONSTRAINT = 'fk_coupons_shop';
