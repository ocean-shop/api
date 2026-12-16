import type {
  ContentDocument,
  ContentEmailPageKey,
} from '../models/content.models';
import { CONTENT_PAGE_KEY } from './content-pages.constants';

/*
 * The copy the email templates had hardcoded, so a shop that never edits its
 * emails sends exactly what it sent before. Each entry must pass its schema
 * (covered by `content-validation.helpers.spec.ts`).
 */

const COMPANY_ADDRESS =
  'ТОВ «Оушен Шоп», вул. Велика Васильківська, 100, Київ, 03150.';
const SHOP_LINK = '[ocean.ua](https://ocean.ua)';

const ORDER_CREATED_INTRO =
  'вже збираємо ваше замовлення #{orderNumber} від {orderDate}. Коли передамо його перевізнику, надішлемо трек-номер окремим листом і SMS.';

const ORDER_CREATED_DEFAULTS: ContentDocument = {
  subject: 'Замовлення #{orderNumber} прийнято',
  title: 'Дякуємо, замовлення прийнято',
  intro: `Ми ${ORDER_CREATED_INTRO}`,
  introWithName: `{firstName}, ми ${ORDER_CREATED_INTRO}`,
  itemsTitle: 'Товари в замовленні',
  deliveryTitle: 'Доставка',
  recipientTitle: 'Отримувач',
  footer: `Питання щодо замовлення? Відповідайте на цей лист або телефонуйте {phone} (безкоштовно, щодня 8:00–21:00).\n\n${COMPANY_ADDRESS}\nЦей лист надіслано, бо ви оформили замовлення на ${SHOP_LINK}. [Налаштування розсилок](https://ocean.ua/account/notifications)`,
};

const MANUAL_PAYMENT_INTRO =
  'замовлення #{orderNumber} від {orderDate} прийнято. Будь ласка, оплатіть {total} за реквізитами нижче — щойно отримаємо оплату, одразу почнемо збирати замовлення.';

const ORDER_MANUAL_PAYMENT_DEFAULTS: ContentDocument = {
  subject: 'Оплата замовлення #{orderNumber}: реквізити',
  title: 'Дякуємо за замовлення! Залишилось його оплатити',
  intro: `Ваше ${MANUAL_PAYMENT_INTRO}`,
  introWithName: `{firstName}, ваше ${MANUAL_PAYMENT_INTRO}`,
  paymentDetailsTitle: 'Реквізити для оплати',
  noPaymentDetailsText:
    'Найближчим часом наш менеджер звʼяжеться з вами та надішле реквізити для оплати.',
  paymentPurpose: 'Оплата замовлення #{orderNumber}',
  afterPaymentTitle: 'Після оплати',
  afterPaymentText:
    'Будь ласка, зателефонуйте нам за номером {paymentPhone} або дайте відповідь на цей лист і повідомте, що ви оплатили замовлення #{orderNumber}. Скриншот або квитанція про оплату допоможуть нам швидше знайти ваш платіж.',
  itemsTitle: 'Товари в замовленні ({itemsCount})',
  footer: `Питання щодо оплати чи замовлення? Відповідайте на цей лист або телефонуйте {phone} (безкоштовно, щодня 8:00–21:00).\n\n${COMPANY_ADDRESS}\nЦей лист надіслано, бо ви оформили замовлення на ${SHOP_LINK}.`,
};

const OTP_CODE_DEFAULTS: ContentDocument = {
  subject: 'Ваш код підтвердження',
  title: 'Код підтвердження',
  text: 'Використайте код нижче, щоб продовжити. Він дійсний протягом {expiresInMinutes} хвилин.',
  note: 'Якщо ви не запитували цей код, можете безпечно проігнорувати цей лист.',
};

const CONTACT_US_DEFAULTS: ContentDocument = {
  subject: 'Нове повідомлення від {username}',
  title: 'Нове повідомлення «Звʼязатися з нами»',
  nameLabel: 'Імʼя:',
  contactLabel: 'Телефон або email:',
  messageLabel: 'Повідомлення:',
};

export const CONTENT_EMAIL_DEFAULTS: Readonly<
  Record<ContentEmailPageKey, ContentDocument>
> = {
  [CONTENT_PAGE_KEY.EMAIL_ORDER_CREATED]: ORDER_CREATED_DEFAULTS,
  [CONTENT_PAGE_KEY.EMAIL_ORDER_MANUAL_PAYMENT]: ORDER_MANUAL_PAYMENT_DEFAULTS,
  [CONTENT_PAGE_KEY.EMAIL_OTP_CODE]: OTP_CODE_DEFAULTS,
  [CONTENT_PAGE_KEY.EMAIL_CONTACT_US]: CONTACT_US_DEFAULTS,
};
