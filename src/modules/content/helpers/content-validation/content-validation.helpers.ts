import { CONTENT_VALIDATION_MESSAGES as MESSAGES } from '../../constants/content-messages.constants';
import {
  CONTENT_DATETIME_REGEX,
  CONTENT_EMAIL_REGEX,
  CONTENT_SLUG_REGEX,
  CONTENT_URL_REGEX,
} from '../../constants/content-pages.constants';
import type {
  ContentDocument,
  ContentField,
  ContentListField,
  ContentNumberField,
  ContentPatternField,
  ContentSelectOption,
  ContentTextField,
  ContentTextListField,
  ContentValidationError,
  ContentValidationResult,
} from '../../models/content.models';

/** Returned by a field check that failed: the field is left out. */
const INVALID = Symbol('invalid');

/** A checked field value, or `INVALID` (already reported). */
type CheckResult = unknown;

const PATTERNS: Record<
  ContentPatternField['kind'],
  { regex: RegExp; message: string }
> = {
  url: { regex: CONTENT_URL_REGEX, message: MESSAGES.INVALID_URL },
  email: { regex: CONTENT_EMAIL_REGEX, message: MESSAGES.INVALID_EMAIL },
  slug: { regex: CONTENT_SLUG_REGEX, message: MESSAGES.INVALID_SLUG },
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Trims strings and unifies line endings, so " " counts as empty. */
const normalize = (value: unknown): unknown =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : value;

const isEmpty = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

const joinPath = (parent: string, key: string): string =>
  parent ? `${parent}.${key}` : key;

class ContentValidator {
  readonly errors: ContentValidationError[] = [];

  validateFields(
    fields: readonly ContentField[],
    input: Record<string, unknown>,
    path: string,
  ): ContentDocument {
    const result: ContentDocument = {};

    for (const field of fields) {
      const fieldPath = joinPath(path, field.key);
      const raw = normalize(input[field.key]);

      if (isEmpty(raw)) {
        if (field.required) {
          this.fail(fieldPath, MESSAGES.REQUIRED);
        }
        continue;
      }

      const value = this.checkField(field, raw, fieldPath);

      if (value !== INVALID) {
        result[field.key] = value;
      }
    }

    return result;
  }

  private checkField(
    field: ContentField,
    raw: unknown,
    path: string,
  ): CheckResult {
    switch (field.kind) {
      case 'text':
        return this.checkText(field, raw, path);
      case 'url':
      case 'email':
      case 'slug':
        return this.checkPattern(field, raw, path);
      case 'number':
        return this.checkNumber(field, raw, path);
      case 'boolean':
        return typeof raw === 'boolean'
          ? raw
          : this.fail(path, MESSAGES.NOT_A_BOOLEAN);
      case 'datetime':
        return this.checkDateTime(raw, path);
      case 'select':
        return this.checkOption(
          field.options,
          raw,
          path,
          MESSAGES.INVALID_OPTION,
        );
      case 'icon':
        return this.checkOption(
          field.options,
          raw,
          path,
          MESSAGES.INVALID_ICON,
        );
      case 'textList':
        return this.checkTextList(field, raw, path);
      case 'list':
        return this.checkList(field, raw, path);
      case 'group':
        return isPlainObject(raw)
          ? this.validateFields(field.fields, raw, path)
          : this.fail(path, MESSAGES.NOT_AN_OBJECT);
    }
  }

  private checkString(
    raw: unknown,
    path: string,
    maxLength: number,
    multiline = false,
  ): CheckResult {
    if (typeof raw !== 'string') {
      return this.fail(path, MESSAGES.NOT_A_STRING);
    }

    if (!multiline && raw.includes('\n')) {
      return this.fail(path, MESSAGES.NO_LINE_BREAKS);
    }

    if (raw.length > maxLength) {
      return this.fail(path, MESSAGES.TOO_LONG);
    }

    return raw;
  }

  private checkText(
    field: ContentTextField,
    raw: unknown,
    path: string,
  ): CheckResult {
    return this.checkString(raw, path, field.maxLength, field.multiline);
  }

  private checkPattern(
    field: ContentPatternField,
    raw: unknown,
    path: string,
  ): CheckResult {
    const value = this.checkString(raw, path, field.maxLength);

    if (value === INVALID) {
      return INVALID;
    }

    const { regex, message } = PATTERNS[field.kind];

    return regex.test(value as string) ? value : this.fail(path, message);
  }

  private checkNumber(
    field: ContentNumberField,
    raw: unknown,
    path: string,
  ): CheckResult {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return this.fail(path, MESSAGES.NOT_A_NUMBER);
    }

    if (raw < field.min) {
      return this.fail(path, MESSAGES.TOO_SMALL);
    }

    if (raw > field.max) {
      return this.fail(path, MESSAGES.TOO_LARGE);
    }

    return raw;
  }

  /** Stored as a normalized UTC ISO string. */
  private checkDateTime(raw: unknown, path: string): CheckResult {
    if (typeof raw !== 'string' || !CONTENT_DATETIME_REGEX.test(raw)) {
      return this.fail(path, MESSAGES.INVALID_DATETIME);
    }

    const date = new Date(raw);

    return Number.isNaN(date.getTime())
      ? this.fail(path, MESSAGES.INVALID_DATETIME)
      : date.toISOString();
  }

  private checkOption(
    options: readonly ContentSelectOption[],
    raw: unknown,
    path: string,
    message: string,
  ): CheckResult {
    return options.some((option) => option.value === raw)
      ? raw
      : this.fail(path, message);
  }

  /** Blank lines are dropped: the admin form often sends a trailing one. */
  private checkTextList(
    field: ContentTextListField,
    raw: unknown,
    path: string,
  ): CheckResult {
    const items = this.checkArray(raw, path, field.maxItems);

    if (items === INVALID) {
      return INVALID;
    }

    const result: string[] = [];
    let valid = true;

    items.forEach((item, index) => {
      const value = normalize(item);

      if (isEmpty(value)) {
        return;
      }

      const checked = this.checkString(
        value,
        `${path}[${index}]`,
        field.maxLength,
      );

      if (checked === INVALID) {
        valid = false;
        return;
      }

      result.push(checked as string);
    });

    return valid ? result : INVALID;
  }

  private checkList(
    field: ContentListField,
    raw: unknown,
    path: string,
  ): CheckResult {
    const items = this.checkArray(raw, path, field.maxItems);

    if (items === INVALID) {
      return INVALID;
    }

    return items.map((item, index) => {
      const itemPath = `${path}[${index}]`;

      if (!isPlainObject(item)) {
        this.fail(itemPath, MESSAGES.NOT_AN_OBJECT);
        return {};
      }

      return this.validateFields(field.fields, item, itemPath);
    });
  }

  private checkArray(
    raw: unknown,
    path: string,
    maxItems: number,
  ): unknown[] | typeof INVALID {
    if (!Array.isArray(raw)) {
      return this.fail(path, MESSAGES.NOT_A_LIST);
    }

    if (raw.length > maxItems) {
      return this.fail(path, MESSAGES.TOO_MANY_ITEMS);
    }

    return raw as unknown[];
  }

  private fail(path: string, message: string): typeof INVALID {
    this.errors.push({ path, message });
    return INVALID;
  }
}

/**
 * Checks a page document against its schema fields. Unknown keys and empty
 * optional values are dropped, strings are trimmed, so the returned `value` is
 * what gets stored. Every problem is reported, not just the first, so the
 * admin form can mark all invalid fields at once.
 */
export const validateContent = (
  fields: readonly ContentField[],
  input: unknown,
): ContentValidationResult => {
  const validator = new ContentValidator();

  if (!isPlainObject(input)) {
    return {
      value: {},
      errors: [{ path: '', message: MESSAGES.NOT_AN_OBJECT }],
    };
  }

  const value = validator.validateFields(fields, input, '');

  return { value, errors: validator.errors };
};

/** `items[2].question: обов’язкове поле`, the format the admin shows. */
export const formatContentValidationErrors = (
  errors: readonly ContentValidationError[],
): string[] =>
  errors.map(({ path, message }) => (path ? `${path}: ${message}` : message));
