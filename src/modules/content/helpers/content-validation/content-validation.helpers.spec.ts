import { CONTENT_PAGE_DEFAULTS } from '../../constants/content-defaults.constants';
import { CONTENT_VALIDATION_MESSAGES as MESSAGES } from '../../constants/content-messages.constants';
import { CONTENT_PAGE_KEYS } from '../../constants/content-pages.constants';
import { CONTENT_PAGE_SCHEMAS } from '../../constants/content-schemas.constants';
import type { ContentField } from '../../models/content.models';
import {
  formatContentValidationErrors,
  validateContent,
} from './content-validation.helpers';

const FIELDS: readonly ContentField[] = [
  { kind: 'text', key: 'title', label: 'T', maxLength: 10, required: true },
  { kind: 'text', key: 'body', label: 'B', maxLength: 50, multiline: true },
  { kind: 'url', key: 'link', label: 'L', maxLength: 100 },
  { kind: 'email', key: 'email', label: 'E', maxLength: 100 },
  {
    kind: 'icon',
    key: 'icon',
    label: 'I',
    options: [{ value: 'local_shipping', label: 'Доставка' }],
  },
  { kind: 'slug', key: 'slug', label: 'S', maxLength: 20 },
  { kind: 'number', key: 'count', label: 'N', min: 0, max: 10 },
  { kind: 'boolean', key: 'flag', label: 'F' },
  { kind: 'datetime', key: 'endsAt', label: 'D' },
  {
    kind: 'select',
    key: 'network',
    label: 'Sel',
    options: [{ value: 'telegram', label: 'Telegram' }],
  },
  { kind: 'textList', key: 'lines', label: 'TL', maxItems: 2, maxLength: 5 },
  {
    kind: 'list',
    key: 'items',
    label: 'Items',
    itemLabel: 'item',
    maxItems: 2,
    fields: [
      { kind: 'text', key: 'q', label: 'Q', maxLength: 10, required: true },
    ],
  },
  {
    kind: 'group',
    key: 'map',
    label: 'Map',
    fields: [{ kind: 'number', key: 'lat', label: 'Lat', min: -90, max: 90 }],
  },
];

const errorPaths = (input: unknown): string[] =>
  validateContent(FIELDS, input).errors.map((error) => error.path);

describe('validateContent', () => {
  it('should accept and return a valid document', () => {
    const input = {
      title: 'Hello',
      body: 'Line 1\n\nLine 2',
      link: 'https://example.com/a',
      email: 'a@b.ua',
      icon: 'local_shipping',
      slug: 'personal-data',
      count: 3,
      flag: false,
      endsAt: '2026-12-31T21:00:00Z',
      network: 'telegram',
      lines: ['a', 'b'],
      items: [{ q: 'Why?' }],
      map: { lat: 50.4 },
    };

    const result = validateContent(FIELDS, input);

    expect(result.errors).toEqual([]);
    expect(result.value).toEqual({
      ...input,
      endsAt: '2026-12-31T21:00:00.000Z',
    });
  });

  it('should drop unknown keys and empty optional values', () => {
    const result = validateContent(FIELDS, {
      title: '  Hi  ',
      body: '   ',
      link: null,
      lines: [],
      extra: '<script>',
    });

    expect(result.errors).toEqual([]);
    expect(result.value).toEqual({ title: 'Hi' });
  });

  it('should normalize CRLF line endings in multiline text', () => {
    const result = validateContent(FIELDS, { title: 'T', body: 'a\r\nb' });

    expect(result.value.body).toBe('a\nb');
  });

  it('should reject a non-object document', () => {
    expect(validateContent(FIELDS, ['x'])).toEqual({
      value: {},
      errors: [{ path: '', message: MESSAGES.NOT_AN_OBJECT }],
    });
  });

  it('should report a missing required field', () => {
    expect(validateContent(FIELDS, {}).errors).toEqual([
      { path: 'title', message: MESSAGES.REQUIRED },
    ]);
  });

  it.each([
    ['a non-string text', { title: 5 }, 'title', MESSAGES.NOT_A_STRING],
    ['a too long text', { title: 'x'.repeat(11) }, 'title', MESSAGES.TOO_LONG],
    [
      'a line break in single-line text',
      { title: 'a\nb' },
      'title',
      MESSAGES.NO_LINE_BREAKS,
    ],
    [
      'a javascript: url',
      { link: 'javascript:alert(1)' },
      'link',
      MESSAGES.INVALID_URL,
    ],
    ['an invalid email', { email: 'nope' }, 'email', MESSAGES.INVALID_EMAIL],
    [
      'an icon outside the list',
      { icon: 'rocket' },
      'icon',
      MESSAGES.INVALID_ICON,
    ],
    ['an invalid slug', { slug: 'Bad_Slug' }, 'slug', MESSAGES.INVALID_SLUG],
    ['a string number', { count: '3' }, 'count', MESSAGES.NOT_A_NUMBER],
    ['a NaN number', { count: Number.NaN }, 'count', MESSAGES.NOT_A_NUMBER],
    ['a number below min', { count: -1 }, 'count', MESSAGES.TOO_SMALL],
    ['a number above max', { count: 11 }, 'count', MESSAGES.TOO_LARGE],
    ['a string boolean', { flag: 'true' }, 'flag', MESSAGES.NOT_A_BOOLEAN],
    [
      'a date without time',
      { endsAt: '2026-12-31' },
      'endsAt',
      MESSAGES.INVALID_DATETIME,
    ],
    [
      'an impossible date',
      { endsAt: '2026-13-45T99:99' },
      'endsAt',
      MESSAGES.INVALID_DATETIME,
    ],
    [
      'an unknown option',
      { network: 'myspace' },
      'network',
      MESSAGES.INVALID_OPTION,
    ],
    ['a non-list text list', { lines: 'a' }, 'lines', MESSAGES.NOT_A_LIST],
    [
      'too many text list items',
      { lines: ['a', 'b', 'c'] },
      'lines',
      MESSAGES.TOO_MANY_ITEMS,
    ],
    [
      'a too long text list item',
      { lines: ['a', 'toolong'] },
      'lines[1]',
      MESSAGES.TOO_LONG,
    ],
    [
      'too many list items',
      { items: [{ q: 'a' }, { q: 'b' }, { q: 'c' }] },
      'items',
      MESSAGES.TOO_MANY_ITEMS,
    ],
    [
      'a non-object list item',
      { items: ['a'] },
      'items[0]',
      MESSAGES.NOT_AN_OBJECT,
    ],
    [
      'a missing field in a list item',
      { items: [{ q: 'ok' }, {}] },
      'items[1].q',
      MESSAGES.REQUIRED,
    ],
    ['a non-object group', { map: [1] }, 'map', MESSAGES.NOT_AN_OBJECT],
    [
      'an invalid group field',
      { map: { lat: 91 } },
      'map.lat',
      MESSAGES.TOO_LARGE,
    ],
  ])('should reject %s', (_case, input, path, message) => {
    const result = validateContent(FIELDS, { title: 'T', ...input });

    expect(result.errors).toEqual([{ path, message }]);
  });

  it('should drop blank text list items', () => {
    const result = validateContent(FIELDS, { title: 'T', lines: ['a', ' '] });

    expect(result.errors).toEqual([]);
    expect(result.value.lines).toEqual(['a']);
  });

  it('should report every invalid field at once', () => {
    expect(errorPaths({ count: 'x', flag: 1 })).toEqual([
      'title',
      'count',
      'flag',
    ]);
  });

  it.each(CONTENT_PAGE_KEYS)(
    'should accept the %s defaults unchanged',
    (key) => {
      const result = validateContent(
        CONTENT_PAGE_SCHEMAS[key].fields,
        CONTENT_PAGE_DEFAULTS[key],
      );

      expect(result.errors).toEqual([]);
      expect(result.value).toEqual(CONTENT_PAGE_DEFAULTS[key]);
    },
  );
});

describe('formatContentValidationErrors', () => {
  it('should prefix messages with the field path', () => {
    expect(
      formatContentValidationErrors([
        { path: 'items[0].q', message: 'bad' },
        { path: '', message: 'root' },
      ]),
    ).toEqual(['items[0].q: bad', 'root']);
  });
});
