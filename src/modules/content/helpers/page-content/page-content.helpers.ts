import { CONTENT_PAGE_DEFAULTS } from '../../constants/content-defaults.constants';
import {
  CONTENT_PAGE_KEYS,
  CONTENT_PAGE_STATUS,
} from '../../constants/content-pages.constants';
import { CONTENT_PAGE_SCHEMAS } from '../../constants/content-schemas.constants';
import type { PageContent } from '../../entities/page-content.entity';
import type {
  ContentDocument,
  ContentPageKey,
  ContentPageStatus,
  PageContentResponse,
  PageContentSummary,
} from '../../models/content.models';

export const isContentPageKey = (value: unknown): value is ContentPageKey =>
  (CONTENT_PAGE_KEYS as readonly unknown[]).includes(value);

/**
 * Key-order independent JSON, so a draft and its published copy compare equal
 * however Postgres `jsonb` or the client ordered their keys.
 */
export const toCanonicalJson = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(toCanonicalJson).join(',')}]`;
  }

  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${toCanonicalJson(item)}`);

    return `{${entries.join(',')}}`;
  }

  return JSON.stringify(value);
};

export const isSameContent = (
  a: ContentDocument | null,
  b: ContentDocument | null,
): boolean => toCanonicalJson(a) === toCanonicalJson(b);

export const getPageStatus = (row: PageContent | null): ContentPageStatus => {
  if (!row) {
    return CONTENT_PAGE_STATUS.DEFAULT;
  }

  return row.published !== null && isSameContent(row.draft, row.published)
    ? CONTENT_PAGE_STATUS.PUBLISHED
    : CONTENT_PAGE_STATUS.DRAFT;
};

/** What the storefront renders for a page: published copy, else defaults. */
export const resolvePublishedContent = (
  key: ContentPageKey,
  row: PageContent | null,
): ContentDocument => row?.published ?? CONTENT_PAGE_DEFAULTS[key];

export const toPageContentSummary = (
  key: ContentPageKey,
  row: PageContent | null,
): PageContentSummary => ({
  key,
  label: CONTENT_PAGE_SCHEMAS[key].label,
  group: CONTENT_PAGE_SCHEMAS[key].group,
  status: getPageStatus(row),
  publishedAt: row?.publishedAt ?? null,
  updatedAt: row?.updatedAt ?? null,
});

export const toPageContentResponse = (
  key: ContentPageKey,
  row: PageContent | null,
): PageContentResponse => ({
  ...toPageContentSummary(key, row),
  draft: row?.draft ?? CONTENT_PAGE_DEFAULTS[key],
  published: row?.published ?? null,
});
