import type { ContentSelectOption } from '../models/content.models';

/**
 * Material Symbols icons an editor can pick for content cards. The storefront
 * ships a subset icon font, so any other name would render as raw text: keep
 * this list in sync with `PAGE_CONTENT_ICONS` in the client and rebuild its
 * font (`npm run icons:subset`) before adding a name.
 */
export const CONTENT_ICONS: readonly ContentSelectOption[] = [
  { value: 'local_shipping', label: 'Доставка' },
  { value: 'local_post_office', label: 'Пошта' },
  { value: 'inventory_2', label: 'Посилка' },
  { value: 'store', label: 'Відділення' },
  { value: 'storefront', label: 'Магазин' },
  { value: 'credit_card', label: 'Картка' },
  { value: 'contactless', label: 'Безконтактна оплата' },
  { value: 'payments', label: 'Готівка' },
  { value: 'calendar_month', label: 'Календар' },
  { value: 'receipt_long', label: 'Рахунок' },
  { value: 'redeem', label: 'Подарунок' },
  { value: 'verified', label: 'Перевірено' },
  { value: 'verified_user', label: 'Захист' },
  { value: 'schedule', label: 'Час' },
  { value: 'sync', label: 'Обмін' },
  { value: 'autorenew', label: 'Повернення' },
  { value: 'support_agent', label: 'Підтримка' },
  { value: 'call', label: 'Телефон' },
  { value: 'chat', label: 'Чат' },
  { value: 'mail', label: 'Пошта (email)' },
  { value: 'handshake', label: 'Партнерство' },
  { value: 'volunteer_activism', label: 'Благодійність' },
  { value: 'rate_review', label: 'Відгук' },
  { value: 'group_add', label: 'Запросити друга' },
  { value: 'cake', label: 'День народження' },
];
