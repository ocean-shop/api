export const CONTENT_MESSAGES = {
  SHOP_NOT_FOUND: 'Магазин не знайдено',
  UNKNOWN_PAGE: 'Невідома сторінка контенту',
  NOTHING_TO_PUBLISH: 'Немає збереженої чернетки для публікації',
  NOTHING_TO_DISCARD: 'Немає збереженої чернетки, яку можна скасувати',
  CONCURRENT_EDIT:
    'Сторінку щойно змінив інший адміністратор, оновіть її та спробуйте ще раз',
  CONTENT_TOO_LARGE: 'Обсяг контенту сторінки перевищує допустимий',
} as const;

/** Field-level validation messages, prefixed with the field path. */
export const CONTENT_VALIDATION_MESSAGES = {
  NOT_AN_OBJECT: 'має бути об’єктом',
  NOT_A_LIST: 'має бути списком',
  REQUIRED: 'обов’язкове поле',
  NOT_A_STRING: 'має бути рядком',
  NOT_A_NUMBER: 'має бути числом',
  NOT_A_BOOLEAN: 'має бути true або false',
  NO_LINE_BREAKS: 'не може містити переносів рядка',
  TOO_LONG: 'занадто довге значення',
  TOO_MANY_ITEMS: 'забагато елементів',
  TOO_SMALL: 'значення замале',
  TOO_LARGE: 'значення завелике',
  INVALID_URL:
    'посилання має починатися з https://, http://, mailto:, tel: або /',
  INVALID_EMAIL: 'некоректний email',
  INVALID_ICON: 'оберіть іконку зі списку',
  INVALID_SLUG: 'ідентифікатор: лише малі латинські літери, цифри та -',
  INVALID_DATETIME: 'некоректна дата',
  INVALID_OPTION: 'недопустиме значення',
} as const;
