import type {
  ContentEmailPageKey,
  ContentEmailVariable,
  ContentField,
  ContentPageSchema,
} from '../models/content.models';
import {
  CONTENT_EMAIL_CONTACT_US_VARIABLES,
  CONTENT_EMAIL_MANUAL_PAYMENT_VARIABLES,
  CONTENT_EMAIL_ORDER_VARIABLES,
  CONTENT_EMAIL_OTP_VARIABLES,
  CONTENT_EMAIL_SITE_VARIABLES,
  CONTENT_EMAIL_SUBJECT_FIELD,
} from './content-email.constants';
import {
  CONTENT_PAGE_GROUP,
  CONTENT_PAGE_KEY,
  CONTENT_TEXT_LIMITS,
} from './content-pages.constants';

const L = CONTENT_TEXT_LIMITS;

const VARIABLES_HINT = 'Можна вставляти змінні з переліку вище, напр. {phone}';
const LINKS_HINT = `${VARIABLES_HINT}. Посилання: [текст](https://...)`;

const SUBJECT_FIELD: ContentField = {
  kind: 'text',
  key: CONTENT_EMAIL_SUBJECT_FIELD,
  label: 'Тема листа',
  hint: VARIABLES_HINT,
  maxLength: L.SHORT,
  required: true,
};

const TITLE_FIELD: ContentField = {
  kind: 'text',
  key: 'title',
  label: 'Заголовок',
  maxLength: L.TITLE,
  required: true,
};

const headingField = (key: string, label: string): ContentField => ({
  kind: 'text',
  key,
  label,
  maxLength: L.TITLE,
  required: true,
});

const paragraphField = (
  key: string,
  label: string,
  options: Pick<ContentField, 'hint' | 'required'> = {},
): ContentField => ({
  kind: 'text',
  key,
  label,
  hint: VARIABLES_HINT,
  maxLength: L.PARAGRAPH,
  multiline: true,
  ...options,
});

/** Shown when the customer left no first name, so it reads without one. */
const INTRO_FIELD = paragraphField('intro', 'Вступ', { required: true });

const INTRO_WITH_NAME_FIELD = paragraphField(
  'introWithName',
  'Вступ, коли відоме імʼя',
  { hint: 'Напр. «{firstName}, ...». Порожньо — використовується «Вступ»' },
);

const FOOTER_FIELD = paragraphField('footer', 'Підвал листа', {
  hint: LINKS_HINT,
});

const emailSchema = (
  label: string,
  variables: readonly ContentEmailVariable[],
  fields: readonly ContentField[],
): ContentPageSchema => ({
  label,
  group: CONTENT_PAGE_GROUP.EMAIL,
  paths: [],
  variables: [...variables, ...CONTENT_EMAIL_SITE_VARIABLES],
  fields: [SUBJECT_FIELD, ...fields],
});

/**
 * Editable copy of the transactional emails. Field keys are what the
 * `core/mail` templates read as `{{{texts.<key>}}}`, so renaming one needs the
 * template updated too. Small labels (IBAN, «Разом»...) stay in the templates.
 */
export const CONTENT_EMAIL_SCHEMAS: Readonly<
  Record<ContentEmailPageKey, ContentPageSchema>
> = {
  [CONTENT_PAGE_KEY.EMAIL_ORDER_CREATED]: emailSchema(
    'Лист: замовлення прийнято',
    CONTENT_EMAIL_ORDER_VARIABLES,
    [
      TITLE_FIELD,
      INTRO_FIELD,
      INTRO_WITH_NAME_FIELD,
      headingField('itemsTitle', 'Заголовок списку товарів'),
      headingField('deliveryTitle', 'Заголовок блоку доставки'),
      headingField('recipientTitle', 'Заголовок блоку отримувача'),
      FOOTER_FIELD,
    ],
  ),

  [CONTENT_PAGE_KEY.EMAIL_ORDER_MANUAL_PAYMENT]: emailSchema(
    'Лист: оплата за реквізитами',
    CONTENT_EMAIL_MANUAL_PAYMENT_VARIABLES,
    [
      TITLE_FIELD,
      INTRO_FIELD,
      INTRO_WITH_NAME_FIELD,
      headingField('paymentDetailsTitle', 'Заголовок блоку реквізитів'),
      paragraphField(
        'noPaymentDetailsText',
        'Текст, коли реквізити не налаштовані',
        { required: true },
      ),
      {
        kind: 'text',
        key: 'paymentPurpose',
        label: 'Призначення платежу',
        hint: VARIABLES_HINT,
        maxLength: L.SHORT,
        required: true,
      },
      headingField('afterPaymentTitle', 'Заголовок блоку «Після оплати»'),
      paragraphField('afterPaymentText', 'Текст блоку «Після оплати»', {
        required: true,
      }),
      headingField('itemsTitle', 'Заголовок списку товарів'),
      FOOTER_FIELD,
    ],
  ),

  [CONTENT_PAGE_KEY.EMAIL_OTP_CODE]: emailSchema(
    'Лист: код підтвердження',
    CONTENT_EMAIL_OTP_VARIABLES,
    [
      TITLE_FIELD,
      paragraphField('text', 'Текст над кодом', { required: true }),
      paragraphField('note', 'Примітка під кодом'),
    ],
  ),

  [CONTENT_PAGE_KEY.EMAIL_CONTACT_US]: emailSchema(
    'Лист адміністратору: «Звʼязатися з нами»',
    CONTENT_EMAIL_CONTACT_US_VARIABLES,
    [
      TITLE_FIELD,
      headingField('nameLabel', 'Підпис імені'),
      headingField('contactLabel', 'Підпис контакту'),
      headingField('messageLabel', 'Підпис повідомлення'),
    ],
  ),
};
