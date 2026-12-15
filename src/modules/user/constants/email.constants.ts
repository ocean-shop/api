export const DEFAULT_OTP_EXPIRE_MS = 5 * 60 * 1000;
export const MS_PER_MINUTE = 60 * 1000;

/*
 * The copy (subject, title, texts) of both emails is edited per shop in the
 * admin: see `CONTENT_EMAIL_SCHEMAS` in the content module.
 */
export const OTP_EMAIL_TEMPLATE = 'otp-code';
export const CONTACT_EMAIL_TEMPLATE = 'contact-us';

export const CONTACT_MESSAGES = {
  UNAVAILABLE: 'Contact form is temporarily unavailable',
} as const;
