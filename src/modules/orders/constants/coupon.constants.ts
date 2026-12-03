/** Matches coupons.code VARCHAR(50). */
export const COUPON_CODE_MAX_LENGTH = 50;

/** Upper-case letters, digits, `-` and `_`; checked after upper-casing. */
export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,50}$/;

/** A percentage coupon can take at most the whole eligible amount. */
export const COUPON_PERCENTAGE_MAX = 100;

/** The largest value NUMERIC(10,2) holds. */
export const COUPON_AMOUNT_MAX = 99_999_999.99;

/** Keeps limits within INT and within reason. */
export const COUPON_USAGE_LIMIT_MAX = 1_000_000;

/** Upper bound for the admin search term (code). */
export const COUPON_SEARCH_MAX_LENGTH = 50;
