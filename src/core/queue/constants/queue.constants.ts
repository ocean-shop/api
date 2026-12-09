export const EMAIL_QUEUE = 'email';
export const SEND_OTP_EMAIL_JOB = 'send-otp-email';

/** AI moderation of new product reviews (shares the BullMQ switch). */
export const REVIEW_MODERATION_QUEUE = 'review-moderation';
export const MODERATE_REVIEW_JOB = 'moderate-review';

/** AI generation of product landings (shares the BullMQ switch). */
export const PRODUCT_LANDING_QUEUE = 'product-landing';
export const GENERATE_PRODUCT_LANDING_JOB = 'generate-product-landing';
