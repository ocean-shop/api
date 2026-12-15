import {
  CONTENT_EMAIL_HTML_ESCAPES,
  CONTENT_EMAIL_HTML_ESCAPE_REGEX,
  CONTENT_EMAIL_LINE_BREAK,
  CONTENT_EMAIL_LINE_BREAK_REGEX,
  CONTENT_EMAIL_PHONE_HREF_STRIP_REGEX,
  CONTENT_EMAIL_SITE_VARIABLE_SOURCES,
  CONTENT_EMAIL_STYLES,
  CONTENT_EMAIL_SUBJECT_FIELD,
  CONTENT_EMAIL_SUBJECT_WHITESPACE_REGEX,
  CONTENT_EMAIL_TOKEN_REGEX,
  CONTENT_EMAIL_VARIABLE_FORMAT,
} from '../../constants/content-email.constants';
import { CONTENT_URL_REGEX } from '../../constants/content-pages.constants';
import type {
  ContentDocument,
  ContentEmailVariable,
  ContentEmailVariableFormat,
  ContentField,
  EmailContent,
  EmailTextValues,
} from '../../models/content.models';

type EmailVariableFormats = ReadonlyMap<string, ContentEmailVariableFormat>;

export const escapeEmailHtml = (value: string): string =>
  value.replace(
    CONTENT_EMAIL_HTML_ESCAPE_REGEX,
    (char) => CONTENT_EMAIL_HTML_ESCAPES[char] ?? char,
  );

const toValueText = (value: string | number | null | undefined): string =>
  value === null || value === undefined ? '' : String(value);

const renderLink = (href: string, label: string): string =>
  `<a href="${escapeEmailHtml(href)}" style="${CONTENT_EMAIL_STYLES.LINK}">${label}</a>`;

const renderVariable = (
  value: string,
  format: ContentEmailVariableFormat | undefined,
): string => {
  if (!value) {
    return '';
  }

  const text = escapeEmailHtml(value);

  if (format === CONTENT_EMAIL_VARIABLE_FORMAT.STRONG) {
    return `<b style="${CONTENT_EMAIL_STYLES.STRONG}">${text}</b>`;
  }

  if (format === CONTENT_EMAIL_VARIABLE_FORMAT.PHONE) {
    return renderLink(
      `tel:${value.replace(CONTENT_EMAIL_PHONE_HREF_STRIP_REGEX, '')}`,
      text,
    );
  }

  if (format === CONTENT_EMAIL_VARIABLE_FORMAT.EMAIL) {
    return renderLink(`mailto:${value}`, text);
  }

  return text;
};

/**
 * Admin-written text → safe HTML: everything is escaped, known `{key}`
 * placeholders get their (escaped, formatted) values, `[text](url)` becomes a
 * link when the url passes `CONTENT_URL_REGEX`, line breaks become `<br>`.
 * Unknown placeholders and invalid links stay as typed, so a typo is visible.
 */
export const renderEmailHtml = (
  text: string,
  values: EmailTextValues,
  formats: EmailVariableFormats = new Map(),
): string => {
  let html = '';
  let lastIndex = 0;

  for (const match of text.matchAll(CONTENT_EMAIL_TOKEN_REGEX)) {
    const [token, variableKey, linkLabel, linkUrl] = match;
    html += escapeEmailHtml(text.slice(lastIndex, match.index));
    lastIndex = match.index + token.length;

    if (variableKey !== undefined) {
      html += Object.hasOwn(values, variableKey)
        ? renderVariable(
            toValueText(values[variableKey]),
            formats.get(variableKey),
          )
        : escapeEmailHtml(token);
      continue;
    }

    html += CONTENT_URL_REGEX.test(linkUrl)
      ? renderLink(linkUrl, escapeEmailHtml(linkLabel))
      : escapeEmailHtml(token);
  }

  html += escapeEmailHtml(text.slice(lastIndex));

  return html.replace(CONTENT_EMAIL_LINE_BREAK_REGEX, CONTENT_EMAIL_LINE_BREAK);
};

/** Plain-text subject: placeholders filled, kept to a single line. */
export const renderEmailSubject = (
  text: string,
  values: EmailTextValues,
): string =>
  text
    .replace(CONTENT_EMAIL_TOKEN_REGEX, (token, variableKey?: string) =>
      variableKey !== undefined && Object.hasOwn(values, variableKey)
        ? toValueText(values[variableKey])
        : token,
    )
    .replace(CONTENT_EMAIL_SUBJECT_WHITESPACE_REGEX, ' ')
    .trim();

/**
 * One string per schema field. Validation drops empty optional fields, so a
 * missing optional field is one the admin cleared (''); a missing required
 * field can only come from a schema change after publishing, so it falls back
 * to the default.
 */
export const resolveEmailTexts = (
  fields: readonly ContentField[],
  document: ContentDocument,
  defaults: ContentDocument,
): Record<string, string> =>
  Object.fromEntries(
    fields.map((field) => {
      const value = document[field.key];

      if (typeof value === 'string') {
        return [field.key, value];
      }

      const fallback = defaults[field.key];

      return [
        field.key,
        field.required && typeof fallback === 'string' ? fallback : '',
      ];
    }),
  );

/** Placeholder values taken from the shop's `site` page (contacts). */
export const toSiteEmailValues = (site: ContentDocument): EmailTextValues =>
  Object.fromEntries(
    Object.entries(CONTENT_EMAIL_SITE_VARIABLE_SOURCES).map(
      ([variableKey, siteField]) => {
        const value = site[siteField];

        return [variableKey, typeof value === 'string' ? value : null];
      },
    ),
  );

const applyVariableFallbacks = (
  variables: readonly ContentEmailVariable[],
  values: EmailTextValues,
): EmailTextValues => ({
  ...values,
  ...Object.fromEntries(
    variables.flatMap((variable) =>
      variable.fallback && !toValueText(values[variable.key])
        ? [[variable.key, values[variable.fallback]]]
        : [],
    ),
  ),
});

/** Renders a resolved email: the subject as text, the rest as HTML. */
export const renderEmailContent = (
  texts: Readonly<Record<string, string>>,
  variables: readonly ContentEmailVariable[],
  rawValues: EmailTextValues,
): EmailContent => {
  const values = applyVariableFallbacks(variables, rawValues);
  const formats = new Map(
    variables.flatMap((variable) =>
      variable.format ? [[variable.key, variable.format] as const] : [],
    ),
  );

  const { [CONTENT_EMAIL_SUBJECT_FIELD]: subject = '', ...bodyTexts } = texts;

  return {
    subject: renderEmailSubject(subject, values),
    texts: Object.fromEntries(
      Object.entries(bodyTexts).map(([key, text]) => [
        key,
        renderEmailHtml(text, values, formats),
      ]),
    ),
  };
};
