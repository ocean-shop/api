/**
 * Transactional emails whose copy shop managers can edit. The emails render
 * the published copy (or the defaults) into `core/mail` templates.
 */
export const CONTENT_EMAIL_PAGE_KEY = {
  EMAIL_ORDER_CREATED: 'email-order-created',
  EMAIL_ORDER_MANUAL_PAYMENT: 'email-order-manual-payment',
  EMAIL_OTP_CODE: 'email-otp-code',
  EMAIL_CONTACT_US: 'email-contact-us',
} as const;

/**
 * Every storefront page (or page section) and email whose copy shop managers
 * can edit. The value is the stable key stored in `page_contents.page_key` and
 * used by the storefronts, so renaming one needs a data migration.
 */
export const CONTENT_PAGE_KEY = {
  /** Shop-wide info: contacts, socials, footer, SEO. Read on every page. */
  SITE: 'site',
  HOME_HERO: 'home-hero',
  HOME_ABOUT: 'home-about',
  ABOUT: 'about',
  CONTACTS: 'contacts',
  DELIVERY: 'delivery',
  FAQ: 'faq',
  LOYALTY: 'loyalty',
  RETURNS: 'returns',
  TERMS: 'terms',
  PRIVACY: 'privacy',
  PRODUCT_PERKS: 'product-perks',
  ...CONTENT_EMAIL_PAGE_KEY,
} as const;

export const CONTENT_PAGE_KEYS = Object.values(CONTENT_PAGE_KEY);

/** Where the copy shows up; the admin lists the groups separately. */
export const CONTENT_PAGE_GROUP = {
  SITE: 'site',
  EMAIL: 'email',
} as const;

/** Matches the `page_key` column. */
export const CONTENT_PAGE_KEY_MAX_LENGTH = 64;

/** How a page looks to the admin list: never edited, edited, or live. */
export const CONTENT_PAGE_STATUS = {
  /** No saved content: the storefront shows the built-in defaults. */
  DEFAULT: 'default',
  /** Has a saved draft that differs from what the storefront shows. */
  DRAFT: 'draft',
  /** The storefront shows exactly the saved draft. */
  PUBLISHED: 'published',
} as const;

/**
 * Cap on one page's serialized JSON. The per-field limits already bound it;
 * this stops a schema with many long lists from growing rows without limit.
 */
export const CONTENT_MAX_SERIALIZED_LENGTH = 200_000;

/** The storefront layout asks for a handful of keys at once (site + page). */
export const CONTENT_BULK_KEYS_MAX = CONTENT_PAGE_KEYS.length;

/** Content changes only on publish, which also bumps the shop cache. */
export const CONTENT_CACHE_TTL_SECONDS = 600;

export const CONTENT_CACHE_SEGMENT = 'page-content';

/** URL-safe anchor ids for legal document sections. */
export const CONTENT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Links an editor may set. `javascript:` and `data:` are excluded on purpose:
 * the storefront renders these into `href`/`src`.
 */
export const CONTENT_URL_REGEX =
  /^(?:https?:\/\/[^\s]+|mailto:[^\s]+|tel:\+?[0-9]+|\/[^\s]*)$/;

/** Deliberately loose: the admin types it, the storefront only renders it. */
export const CONTENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** ISO 8601 date-time with at least minutes, e.g. `2026-12-31T23:59:00Z`. */
export const CONTENT_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** Caps for the default text lengths, shared by the schemas. */
export const CONTENT_TEXT_LIMITS = {
  SLUG: 60,
  LABEL: 60,
  TITLE: 120,
  SHORT: 200,
  URL: 1000,
  PARAGRAPH: 2000,
  DOCUMENT_SECTION: 10_000,
} as const;
