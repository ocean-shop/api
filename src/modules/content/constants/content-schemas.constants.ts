import type {
  ContentField,
  ContentPageKey,
  ContentPageSchema,
  ContentSelectOption,
} from '../models/content.models';
import { CONTENT_EMAIL_SCHEMAS } from './content-email-schemas.constants';
import {
  CONTENT_PAGE_GROUP,
  CONTENT_PAGE_KEY,
  CONTENT_TEXT_LIMITS,
} from './content-pages.constants';
import { CONTENT_ICONS } from './content-icons.constants';

const L = CONTENT_TEXT_LIMITS;

const PAGE_TITLE_FIELD: ContentField = {
  kind: 'text',
  key: 'title',
  label: 'Заголовок сторінки',
  maxLength: L.TITLE,
  required: true,
};

const PAGE_LEAD_FIELD: ContentField = {
  kind: 'text',
  key: 'lead',
  label: 'Вступний абзац',
  maxLength: L.PARAGRAPH,
  multiline: true,
};

const sectionTitleField = (key: string, label: string): ContentField => ({
  kind: 'text',
  key,
  label,
  maxLength: L.TITLE,
});

const ICON_FIELD: ContentField = {
  kind: 'icon',
  key: 'icon',
  label: 'Іконка',
  options: CONTENT_ICONS,
  required: true,
};

const ITEM_TITLE_FIELD: ContentField = {
  kind: 'text',
  key: 'title',
  label: 'Заголовок',
  maxLength: L.TITLE,
  required: true,
};

const ITEM_TEXT_FIELD: ContentField = {
  kind: 'text',
  key: 'text',
  label: 'Текст',
  maxLength: L.PARAGRAPH,
  multiline: true,
};

/** `{ icon, title, text }` cards: values, features, payment methods. */
const ICON_CARD_FIELDS: readonly ContentField[] = [
  ICON_FIELD,
  ITEM_TITLE_FIELD,
  ITEM_TEXT_FIELD,
];

/** `{ value, label }` figures: "2019 / рік заснування". */
const STAT_FIELDS: readonly ContentField[] = [
  {
    kind: 'text',
    key: 'value',
    label: 'Значення',
    maxLength: L.LABEL,
    required: true,
  },
  {
    kind: 'text',
    key: 'label',
    label: 'Підпис',
    maxLength: L.SHORT,
    required: true,
  },
];

/** Cards with a highlighted value: delivery methods, loyalty earn ways. */
const VALUE_CARD_FIELDS: readonly ContentField[] = [
  ...ICON_CARD_FIELDS,
  {
    kind: 'text',
    key: 'value',
    label: 'Значення (ціна, бонуси)',
    maxLength: L.LABEL,
  },
  {
    kind: 'text',
    key: 'caption',
    label: 'Підпис під значенням',
    maxLength: L.LABEL,
  },
];

/**
 * The storefront optimizes images only from these hosts (its `next.config.ts`);
 * any other link is ignored and the built-in image stays.
 */
const HERO_IMAGE_HINT =
  'Лише https-посилання з images.unsplash.com або res.cloudinary.com, інші сайт ігнорує';

const IMAGE_URL_FIELD: ContentField = {
  kind: 'url',
  key: 'imageUrl',
  label: 'Зображення (URL)',
  hint: 'Без зображення показується заглушка',
  maxLength: L.URL,
};

/**
 * Items the storefront lists only while the shop has a feature switched on
 * (shop settings). Values are `ShopSettings` flag names.
 */
const REQUIRES_FEATURE_OPTIONS: readonly ContentSelectOption[] = [
  { value: 'useUkrposhta', label: 'Лише коли увімкнено Укрпошту' },
  {
    value: 'useAutomaticPayment',
    label: 'Лише коли увімкнено автоматичну оплату',
  },
];

const REQUIRES_FEATURE_FIELD: ContentField = {
  kind: 'select',
  key: 'requiresFeature',
  label: 'Показувати',
  hint: 'Порожньо — завжди',
  options: REQUIRES_FEATURE_OPTIONS,
};

const SOCIAL_NETWORK_OPTIONS: readonly ContentSelectOption[] = [
  { value: 'telegram', label: 'Telegram' },
  { value: 'viber', label: 'Viber' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
];

/** Public offer and privacy policy share one document layout. */
const LEGAL_DOCUMENT_FIELDS: readonly ContentField[] = [
  PAGE_TITLE_FIELD,
  {
    kind: 'text',
    key: 'edition',
    label: 'Редакція',
    hint: 'Напр. «Редакція від 1 вересня 2026»',
    maxLength: L.TITLE,
  },
  {
    kind: 'list',
    key: 'sections',
    label: 'Розділи',
    itemLabel: 'розділ',
    maxItems: 40,
    required: true,
    fields: [
      {
        kind: 'slug',
        key: 'id',
        label: 'Якір (для посилань)',
        maxLength: L.SLUG,
        required: true,
      },
      ITEM_TITLE_FIELD,
      {
        kind: 'text',
        key: 'text',
        label: 'Текст',
        hint: 'Абзаци розділяйте порожнім рядком',
        maxLength: L.DOCUMENT_SECTION,
        multiline: true,
        required: true,
      },
    ],
  },
];

/**
 * Field schema of every editable page. It is the single source of truth: the
 * API validates drafts against it and the admin builds its forms from it
 * (`GET /content/schemas`). Adding an optional field is backward compatible;
 * renaming or removing one needs the storefronts updated first.
 */
export const CONTENT_PAGE_SCHEMAS: Readonly<
  Record<ContentPageKey, ContentPageSchema>
> = {
  [CONTENT_PAGE_KEY.SITE]: {
    label: 'Загальна інформація',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/'],
    fields: [
      {
        kind: 'text',
        key: 'siteName',
        label: 'Назва магазину',
        hint: 'Шапка сайту, SEO, превʼю посилань',
        maxLength: L.LABEL,
        required: true,
      },
      {
        kind: 'text',
        key: 'seoDescription',
        label: 'SEO-опис сайту',
        hint: 'До 160 символів показують пошукові системи',
        maxLength: 300,
      },
      {
        kind: 'text',
        key: 'phone',
        label: 'Телефон підтримки',
        maxLength: 30,
        required: true,
      },
      {
        kind: 'email',
        key: 'email',
        label: 'Email підтримки',
        maxLength: 254,
        required: true,
      },
      {
        kind: 'text',
        key: 'supportHours',
        label: 'Графік підтримки',
        maxLength: L.SHORT,
      },
      {
        kind: 'text',
        key: 'address',
        label: 'Адреса (шоурум / офіс)',
        maxLength: L.SHORT,
      },
      {
        kind: 'group',
        key: 'map',
        label: 'Точка на мапі',
        fields: [
          {
            kind: 'number',
            key: 'latitude',
            label: 'Широта',
            min: -90,
            max: 90,
            required: true,
          },
          {
            kind: 'number',
            key: 'longitude',
            label: 'Довгота',
            min: -180,
            max: 180,
            required: true,
          },
        ],
      },
      {
        kind: 'number',
        key: 'freeDeliveryThreshold',
        label: 'Безкоштовна доставка від, ₴',
        hint: 'Порожньо — безкоштовної доставки немає',
        min: 0,
        max: 1_000_000,
      },
      {
        kind: 'list',
        key: 'socialLinks',
        label: 'Соцмережі та месенджери',
        itemLabel: 'посилання',
        maxItems: 10,
        fields: [
          {
            kind: 'select',
            key: 'network',
            label: 'Мережа',
            options: SOCIAL_NETWORK_OPTIONS,
            required: true,
          },
          {
            kind: 'text',
            key: 'label',
            label: 'Підпис',
            hint: 'Напр. @ocean_shop_ua',
            maxLength: L.LABEL,
          },
          {
            kind: 'url',
            key: 'url',
            label: 'Посилання',
            maxLength: L.URL,
            required: true,
          },
        ],
      },
      {
        kind: 'text',
        key: 'footerDescription',
        label: 'Опис у футері',
        maxLength: 400,
        multiline: true,
      },
      {
        kind: 'text',
        key: 'copyright',
        label: 'Копірайт',
        maxLength: L.SHORT,
      },
    ],
  },

  [CONTENT_PAGE_KEY.HOME_HERO]: {
    label: 'Головна: банер',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/'],
    fields: [
      {
        kind: 'text',
        key: 'eyebrow',
        label: 'Надзаголовок',
        maxLength: L.LABEL,
      },
      {
        kind: 'textList',
        key: 'headingLines',
        label: 'Заголовок (по рядках)',
        maxItems: 3,
        maxLength: L.LABEL,
        required: true,
      },
      {
        kind: 'text',
        key: 'description',
        label: 'Опис',
        maxLength: L.SHORT,
      },
      {
        kind: 'text',
        key: 'promoCode',
        label: 'Промокод',
        hint: 'Порожньо — блок промокоду приховано',
        maxLength: 40,
      },
      {
        kind: 'datetime',
        key: 'saleEndsAt',
        label: 'Кінець акції',
        hint: 'Показується як «до 31 грудня» і зникає після цієї дати; порожньо — без дати',
      },
      {
        kind: 'text',
        key: 'ctaLabel',
        label: 'Текст кнопки',
        hint: 'Кнопка веде на товар головного банера',
        maxLength: L.LABEL,
      },
      {
        kind: 'url',
        key: 'imageUrl',
        label: 'Зображення для десктопу (URL)',
        hint: HERO_IMAGE_HINT,
        maxLength: L.URL,
        required: true,
      },
      {
        kind: 'url',
        key: 'mobileImageUrl',
        label: 'Зображення для мобільних (URL)',
        hint: `Порожньо — використовується десктопне. ${HERO_IMAGE_HINT}`,
        maxLength: L.URL,
      },
      {
        kind: 'text',
        key: 'imageAlt',
        label: 'Опис зображення (alt)',
        maxLength: L.SHORT,
      },
      {
        kind: 'list',
        key: 'benefits',
        label: 'Переваги під банером',
        itemLabel: 'перевагу',
        maxItems: 6,
        fields: [ICON_FIELD, ITEM_TITLE_FIELD],
      },
    ],
  },

  [CONTENT_PAGE_KEY.HOME_ABOUT]: {
    label: 'Головна: про магазин',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/'],
    fields: [
      {
        kind: 'text',
        key: 'eyebrow',
        label: 'Надзаголовок',
        maxLength: L.LABEL,
      },
      { ...PAGE_TITLE_FIELD, label: 'Заголовок' },
      {
        kind: 'text',
        key: 'description',
        label: 'Опис',
        maxLength: L.PARAGRAPH,
        multiline: true,
      },
      IMAGE_URL_FIELD,
      {
        kind: 'list',
        key: 'stats',
        label: 'Цифри',
        itemLabel: 'цифру',
        maxItems: 4,
        fields: STAT_FIELDS,
      },
      {
        kind: 'list',
        key: 'features',
        label: 'Переваги',
        itemLabel: 'перевагу',
        maxItems: 6,
        fields: ICON_CARD_FIELDS,
      },
    ],
  },

  [CONTENT_PAGE_KEY.ABOUT]: {
    label: 'Про нас',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/about'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      IMAGE_URL_FIELD,
      {
        kind: 'list',
        key: 'stats',
        label: 'Цифри',
        itemLabel: 'цифру',
        maxItems: 6,
        fields: STAT_FIELDS,
      },
      sectionTitleField('valuesTitle', 'Заголовок блоку цінностей'),
      {
        kind: 'list',
        key: 'values',
        label: 'Цінності',
        itemLabel: 'цінність',
        maxItems: 6,
        fields: ICON_CARD_FIELDS,
      },
    ],
  },

  [CONTENT_PAGE_KEY.CONTACTS]: {
    label: 'Контакти',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/contacts'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      {
        kind: 'list',
        key: 'channels',
        label: 'Канали звʼязку',
        itemLabel: 'канал',
        maxItems: 8,
        fields: [
          ICON_FIELD,
          {
            kind: 'text',
            key: 'label',
            label: 'Назва',
            maxLength: L.TITLE,
            required: true,
          },
          {
            kind: 'text',
            key: 'value',
            label: 'Значення',
            hint: 'Номер, нікнейм або email',
            maxLength: L.SHORT,
            required: true,
          },
          {
            kind: 'url',
            key: 'href',
            label: 'Посилання',
            hint: 'tel:…, mailto:… або https://…',
            maxLength: L.URL,
          },
          {
            kind: 'text',
            key: 'note',
            label: 'Примітка',
            maxLength: L.SHORT,
          },
        ],
      },
      sectionTitleField('showroomTitle', 'Заголовок блоку шоуруму'),
      {
        kind: 'textList',
        key: 'showroomLines',
        label: 'Шоурум: адреса та графік',
        maxItems: 4,
        maxLength: L.SHORT,
      },
      sectionTitleField('formTitle', 'Заголовок форми звернення'),
      sectionTitleField('requisitesTitle', 'Заголовок блоку реквізитів'),
      {
        kind: 'list',
        key: 'requisites',
        label: 'Реквізити',
        itemLabel: 'реквізит',
        maxItems: 20,
        fields: [
          {
            kind: 'text',
            key: 'label',
            label: 'Назва',
            maxLength: L.LABEL,
            required: true,
          },
          {
            kind: 'text',
            key: 'value',
            label: 'Значення',
            maxLength: L.SHORT,
            required: true,
          },
        ],
      },
    ],
  },

  [CONTENT_PAGE_KEY.DELIVERY]: {
    label: 'Доставка та оплата',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/delivery'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      sectionTitleField('methodsTitle', 'Заголовок блоку доставки'),
      {
        kind: 'list',
        key: 'methods',
        label: 'Способи доставки',
        itemLabel: 'спосіб доставки',
        maxItems: 10,
        fields: [...VALUE_CARD_FIELDS, REQUIRES_FEATURE_FIELD],
      },
      sectionTitleField('paymentsTitle', 'Заголовок блоку оплати'),
      {
        kind: 'list',
        key: 'payments',
        label: 'Способи оплати',
        itemLabel: 'спосіб оплати',
        maxItems: 12,
        fields: [...ICON_CARD_FIELDS, REQUIRES_FEATURE_FIELD],
      },
      { ...PAGE_LEAD_FIELD, key: 'note', label: 'Примітка внизу' },
    ],
  },

  [CONTENT_PAGE_KEY.FAQ]: {
    label: 'Часті запитання',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/faq'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      {
        kind: 'list',
        key: 'items',
        label: 'Запитання',
        itemLabel: 'запитання',
        maxItems: 50,
        required: true,
        fields: [
          {
            kind: 'text',
            key: 'question',
            label: 'Запитання',
            maxLength: L.SHORT,
            required: true,
          },
          {
            kind: 'text',
            key: 'answer',
            label: 'Відповідь',
            maxLength: L.PARAGRAPH,
            multiline: true,
            required: true,
          },
        ],
      },
    ],
  },

  [CONTENT_PAGE_KEY.LOYALTY]: {
    label: 'Програма лояльності',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/loyalty'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      {
        kind: 'list',
        key: 'tiers',
        label: 'Рівні',
        itemLabel: 'рівень',
        maxItems: 5,
        fields: [
          {
            kind: 'text',
            key: 'name',
            label: 'Назва рівня',
            maxLength: L.LABEL,
            required: true,
          },
          {
            kind: 'text',
            key: 'threshold',
            label: 'Умова',
            hint: 'Напр. «Від 10 000 ₴ за рік»',
            maxLength: L.TITLE,
            required: true,
          },
          {
            kind: 'text',
            key: 'rate',
            label: 'Кешбек',
            maxLength: 20,
            required: true,
          },
          {
            kind: 'textList',
            key: 'perks',
            label: 'Привілеї',
            maxItems: 8,
            maxLength: L.SHORT,
          },
          {
            kind: 'boolean',
            key: 'isFeatured',
            label: 'Виділити рівень',
          },
        ],
      },
      sectionTitleField('earnTitle', 'Заголовок блоку бонусів'),
      {
        kind: 'list',
        key: 'earnWays',
        label: 'Як отримати бонуси',
        itemLabel: 'спосіб',
        maxItems: 8,
        fields: VALUE_CARD_FIELDS,
      },
      { ...PAGE_LEAD_FIELD, key: 'note', label: 'Примітка внизу' },
    ],
  },

  [CONTENT_PAGE_KEY.RETURNS]: {
    label: 'Повернення товару',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/returns'],
    fields: [
      PAGE_TITLE_FIELD,
      PAGE_LEAD_FIELD,
      {
        kind: 'list',
        key: 'steps',
        label: 'Кроки повернення',
        itemLabel: 'крок',
        maxItems: 8,
        fields: [ITEM_TITLE_FIELD, ITEM_TEXT_FIELD],
      },
      sectionTitleField('allowedTitle', 'Заголовок «Можна повернути»'),
      {
        kind: 'textList',
        key: 'allowed',
        label: 'Можна повернути',
        maxItems: 12,
        maxLength: L.SHORT,
      },
      sectionTitleField('excludedTitle', 'Заголовок «Не підлягають»'),
      {
        kind: 'text',
        key: 'excludedSubtitle',
        label: 'Підзаголовок «Не підлягають»',
        maxLength: L.SHORT,
      },
      {
        kind: 'textList',
        key: 'excluded',
        label: 'Не підлягають поверненню',
        maxItems: 12,
        maxLength: L.SHORT,
      },
      sectionTitleField('defectTitle', 'Заголовок блоку про дефекти'),
      {
        kind: 'text',
        key: 'defectText',
        label: 'Текст про дефекти',
        maxLength: L.PARAGRAPH,
        multiline: true,
      },
    ],
  },

  [CONTENT_PAGE_KEY.TERMS]: {
    label: 'Публічна оферта',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/terms'],
    fields: LEGAL_DOCUMENT_FIELDS,
  },

  [CONTENT_PAGE_KEY.PRIVACY]: {
    label: 'Політика конфіденційності',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/privacy'],
    fields: LEGAL_DOCUMENT_FIELDS,
  },

  [CONTENT_PAGE_KEY.PRODUCT_PERKS]: {
    label: 'Товар: переваги покупки',
    group: CONTENT_PAGE_GROUP.SITE,
    paths: ['/product'],
    fields: [
      {
        kind: 'list',
        key: 'cards',
        label: 'Картки під кнопкою «Купити»',
        itemLabel: 'картку',
        maxItems: 4,
        fields: [
          ICON_FIELD,
          { ...ITEM_TITLE_FIELD, maxLength: L.LABEL },
          {
            kind: 'text',
            key: 'note',
            label: 'Примітка',
            maxLength: L.LABEL,
          },
        ],
      },
    ],
  },

  ...CONTENT_EMAIL_SCHEMAS,
};
