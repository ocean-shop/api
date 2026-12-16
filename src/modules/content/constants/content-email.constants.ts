import type { ContentEmailVariable } from '../models/content.models';

/** How a placeholder value is rendered into an email's HTML body. */
export const CONTENT_EMAIL_VARIABLE_FORMAT = {
  /** Bold, e.g. the order number or the sum to pay. */
  STRONG: 'strong',
  /** A `tel:` link. */
  PHONE: 'phone',
  /** A `mailto:` link. */
  EMAIL: 'email',
} as const;

/**
 * What an email text may contain besides plain text: `{orderNumber}`
 * placeholders and `[text](https://...)` links. Admin text is never compiled
 * as Handlebars, so it cannot reach other template data or inject HTML.
 */
export const CONTENT_EMAIL_TOKEN_REGEX =
  /\{([A-Za-z]\w*)\}|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Every schema field except this one is rendered as HTML. */
export const CONTENT_EMAIL_SUBJECT_FIELD = 'subject';

/** A subject is one header line. */
export const CONTENT_EMAIL_SUBJECT_WHITESPACE_REGEX = /\s+/g;

/** `0 800 300 500` → `tel:0800300500`. */
export const CONTENT_EMAIL_PHONE_HREF_STRIP_REGEX = /[^\d+]/g;

export const CONTENT_EMAIL_LINE_BREAK_REGEX = /\r?\n/g;
export const CONTENT_EMAIL_LINE_BREAK = '<br>';

/** Inline styles matching the email templates' palette. */
export const CONTENT_EMAIL_STYLES = {
  STRONG: 'color:#111c2d;',
  LINK: 'color:#00685f;',
} as const;

export const CONTENT_EMAIL_HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const CONTENT_EMAIL_HTML_ESCAPE_REGEX = /[&<>"']/g;

/** Shop contacts from the `site` page, available in every email. */
export const CONTENT_EMAIL_SITE_VARIABLES: readonly ContentEmailVariable[] = [
  { key: 'siteName', label: 'назва магазину' },
  {
    key: 'phone',
    label: 'телефон підтримки',
    format: CONTENT_EMAIL_VARIABLE_FORMAT.PHONE,
  },
  {
    key: 'supportEmail',
    label: 'email підтримки',
    format: CONTENT_EMAIL_VARIABLE_FORMAT.EMAIL,
  },
  { key: 'supportHours', label: 'графік підтримки' },
  { key: 'address', label: 'адреса' },
];

/** `site` page field each site variable is read from. */
export const CONTENT_EMAIL_SITE_VARIABLE_SOURCES: Readonly<
  Record<string, string>
> = {
  siteName: 'siteName',
  phone: 'phone',
  supportEmail: 'email',
  supportHours: 'supportHours',
  address: 'address',
};

export const CONTENT_EMAIL_ORDER_VARIABLES: readonly ContentEmailVariable[] = [
  {
    key: 'orderNumber',
    label: 'номер замовлення',
    format: CONTENT_EMAIL_VARIABLE_FORMAT.STRONG,
  },
  { key: 'orderDate', label: 'дата замовлення' },
  { key: 'firstName', label: 'імʼя покупця' },
  {
    key: 'total',
    label: 'сума замовлення',
    format: CONTENT_EMAIL_VARIABLE_FORMAT.STRONG,
  },
  { key: 'itemsCount', label: 'кількість товарів' },
];

export const CONTENT_EMAIL_MANUAL_PAYMENT_VARIABLES: readonly ContentEmailVariable[] =
  [
    ...CONTENT_EMAIL_ORDER_VARIABLES,
    {
      key: 'paymentPhone',
      label: 'телефон для підтвердження оплати (або телефон підтримки)',
      format: CONTENT_EMAIL_VARIABLE_FORMAT.PHONE,
      fallback: 'phone',
    },
  ];

export const CONTENT_EMAIL_OTP_VARIABLES: readonly ContentEmailVariable[] = [
  { key: 'expiresInMinutes', label: 'скільки хвилин дійсний код' },
];

export const CONTENT_EMAIL_CONTACT_US_VARIABLES: readonly ContentEmailVariable[] =
  [
    { key: 'username', label: 'імʼя відправника' },
    { key: 'contact', label: 'телефон або email відправника' },
  ];
