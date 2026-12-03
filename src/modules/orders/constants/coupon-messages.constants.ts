const formatHryvnias = (amount: string): string =>
  `${Number(amount).toFixed(2)} грн`;

export const COUPON_MESSAGES = {
  NOT_FOUND: 'Промокод не знайдено',
  REMOVED: 'Промокод успішно видалено',
  DUPLICATE_CODE: 'Промокод з таким кодом уже існує в цьому магазині',
  SHOP_NOT_FOUND: 'Магазин не знайдено',
  IN_USE:
    'Промокод уже використовувався в замовленнях. Деактивуйте його замість видалення',
  PERCENTAGE_TOO_HIGH: 'Відсоток знижки не може перевищувати 100',
  INVALID_PERIOD: 'Дата завершення має бути пізніше за дату початку',
  INACTIVE: 'Промокод неактивний',
  NOT_STARTED: 'Промокод ще не діє',
  EXPIRED: 'Термін дії промокоду минув',
  USAGE_LIMIT_REACHED: 'Ліміт використань промокоду вичерпано',
  ALREADY_USED: 'Ви вже використали цей промокод',
  CUSTOMER_REQUIRED:
    'Щоб застосувати цей промокод, увійдіть або вкажіть номер телефону',
  NO_ELIGIBLE_ITEMS: 'Промокод не діє на товари, які вже продаються зі знижкою',
  minOrderAmount: (amount: string): string =>
    `Мінімальна сума замовлення для цього промокоду: ${formatHryvnias(amount)}`,
} as const;
