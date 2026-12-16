import { CONTENT_EMAIL_VARIABLE_FORMAT } from '../constants/content-email.constants';
import {
  CONTENT_EMAIL_PAGE_KEY,
  CONTENT_PAGE_GROUP,
  CONTENT_PAGE_KEY,
  CONTENT_PAGE_STATUS,
} from '../constants/content-pages.constants';

export type ContentPageKey =
  (typeof CONTENT_PAGE_KEY)[keyof typeof CONTENT_PAGE_KEY];

export type ContentEmailPageKey =
  (typeof CONTENT_EMAIL_PAGE_KEY)[keyof typeof CONTENT_EMAIL_PAGE_KEY];

export type ContentPageGroup =
  (typeof CONTENT_PAGE_GROUP)[keyof typeof CONTENT_PAGE_GROUP];

export type ContentPageStatus =
  (typeof CONTENT_PAGE_STATUS)[keyof typeof CONTENT_PAGE_STATUS];

/** A page's copy as stored and served: plain JSON shaped by its schema. */
export type ContentDocument = Record<string, unknown>;

type ContentFieldBase = {
  /** Property name in the document. */
  key: string;
  /** Ukrainian label the admin form shows. */
  label: string;
  /** Optional hint under the input. */
  hint?: string;
  /** Missing, null and empty values are rejected. Defaults to false. */
  required?: boolean;
};

export type ContentTextField = ContentFieldBase & {
  kind: 'text';
  maxLength: number;
  /** Rendered as a textarea; line breaks are kept (paragraphs: `\n\n`). */
  multiline?: boolean;
};

export type ContentPatternField = ContentFieldBase & {
  /** Strings checked against a fixed format, see `CONTENT_*_REGEX`. */
  kind: 'url' | 'email' | 'slug';
  maxLength: number;
};

export type ContentNumberField = ContentFieldBase & {
  kind: 'number';
  min: number;
  max: number;
};

export type ContentBooleanField = ContentFieldBase & { kind: 'boolean' };

/** ISO 8601 date-time string. */
export type ContentDateTimeField = ContentFieldBase & { kind: 'datetime' };

export type ContentSelectOption = { value: string; label: string };

export type ContentSelectField = ContentFieldBase & {
  kind: 'select';
  options: readonly ContentSelectOption[];
};

/**
 * A Material Symbols icon picked from `options`: the storefront font ships
 * only these, so free text is not accepted.
 */
export type ContentIconField = ContentFieldBase & {
  kind: 'icon';
  options: readonly ContentSelectOption[];
};

/** A list of plain strings, e.g. bullet points. */
export type ContentTextListField = ContentFieldBase & {
  kind: 'textList';
  maxItems: number;
  maxLength: number;
};

/** A repeatable group of fields, e.g. FAQ entries. */
export type ContentListField = ContentFieldBase & {
  kind: 'list';
  maxItems: number;
  /** Ukrainian name of one item for the admin "add" button. */
  itemLabel: string;
  fields: readonly ContentField[];
};

/** A nested object, e.g. map coordinates. */
export type ContentGroupField = ContentFieldBase & {
  kind: 'group';
  fields: readonly ContentField[];
};

export type ContentField =
  | ContentTextField
  | ContentPatternField
  | ContentNumberField
  | ContentBooleanField
  | ContentDateTimeField
  | ContentSelectField
  | ContentIconField
  | ContentTextListField
  | ContentListField
  | ContentGroupField;

export type ContentFieldKind = ContentField['kind'];

export type ContentEmailVariableFormat =
  (typeof CONTENT_EMAIL_VARIABLE_FORMAT)[keyof typeof CONTENT_EMAIL_VARIABLE_FORMAT];

/** A `{key}` placeholder an email text may contain. */
export type ContentEmailVariable = {
  key: string;
  /** Ukrainian description the admin shows next to the placeholder. */
  label: string;
  /** How the value is rendered into the HTML body; plain text by default. */
  format?: ContentEmailVariableFormat;
  /** Another variable whose value is used when this one is empty. */
  fallback?: string;
};

export type ContentPageSchema = {
  /** Ukrainian page name for the admin menu. */
  label: string;
  group: ContentPageGroup;
  /** Storefront paths that render this content, for the admin preview. */
  paths: readonly string[];
  /** Placeholders the texts accept; emails only. */
  variables?: readonly ContentEmailVariable[];
  fields: readonly ContentField[];
};

export type ContentValidationError = {
  /** Dot path to the field, e.g. `items[2].question`. */
  path: string;
  message: string;
};

export type ContentValidationResult = {
  /** The input with unknown keys and empty optional values dropped. */
  value: ContentDocument;
  errors: ContentValidationError[];
};

export type ContentSchemaResponse = ContentPageSchema & {
  key: ContentPageKey;
  /** What the storefront shows until the page is published; also "reset". */
  defaults: ContentDocument;
};

export type PageContentSummary = {
  key: ContentPageKey;
  label: string;
  group: ContentPageGroup;
  status: ContentPageStatus;
  publishedAt: Date | null;
  updatedAt: Date | null;
};

export type PageContentResponse = PageContentSummary & {
  /** The working copy the admin edits; the defaults for a new page. */
  draft: ContentDocument;
  /** What the storefront shows; null while it shows the defaults. */
  published: ContentDocument | null;
};

/** Storefront bulk read: published content (or defaults) by page key. */
export type PageContentsClientResponse = Partial<
  Record<ContentPageKey, ContentDocument>
>;

/** Raw values for an email's `{key}` placeholders; empty ones render as ''. */
export type EmailTextValues = Readonly<
  Record<string, string | number | null | undefined>
>;

/** An email's copy ready for its Handlebars template. */
export type EmailContent = {
  /** Plain-text subject with the placeholders filled in. */
  subject: string;
  /**
   * Every other schema field as safe HTML (escaped text, filled placeholders,
   * links, `<br>` for line breaks), for `{{{texts.<key>}}}`. Empty optional
   * fields are ''.
   */
  texts: Record<string, string>;
};
