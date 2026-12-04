export const ORDER_MESSAGES = {
  NOT_FOUND: 'Замовлення не знайдено',
  REMOVED: 'Замовлення успішно видалено',
  unknownProducts: (productIds: string[]): string =>
    `Невідомі ID продуктів для цього магазину: ${productIds.join(', ')}`,
  productUnavailable: (name: string): string =>
    `Товар «${name}» зараз недоступний для замовлення`,
  variationRequired: (name: string): string =>
    `Оберіть варіант товару «${name}»`,
  variationNotFound: (name: string): string =>
    `Обраний варіант товару «${name}» не знайдено`,
  variationUnavailable: (name: string): string =>
    `Обраний варіант товару «${name}» зараз недоступний`,
} as const;
