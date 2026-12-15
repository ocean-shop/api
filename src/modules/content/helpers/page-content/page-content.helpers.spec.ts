import { CONTENT_PAGE_DEFAULTS } from '../../constants/content-defaults.constants';
import {
  CONTENT_PAGE_GROUP,
  CONTENT_PAGE_STATUS,
} from '../../constants/content-pages.constants';
import type { PageContent } from '../../entities/page-content.entity';
import {
  getPageStatus,
  isContentPageKey,
  isSameContent,
  resolvePublishedContent,
  toCanonicalJson,
  toPageContentResponse,
  toPageContentSummary,
} from './page-content.helpers';

const PUBLISHED_AT = new Date('2026-12-01T10:00:00Z');
const UPDATED_AT = new Date('2026-12-02T10:00:00Z');

const buildRow = (overrides: Partial<PageContent> = {}): PageContent =>
  ({
    pageKey: 'faq',
    draft: { title: 'Draft' },
    published: null,
    publishedAt: null,
    updatedAt: UPDATED_AT,
    ...overrides,
  }) as PageContent;

describe('page content helpers', () => {
  describe('isContentPageKey', () => {
    it('should accept known keys and reject others', () => {
      expect(isContentPageKey('faq')).toBe(true);
      expect(isContentPageKey('unknown')).toBe(false);
      expect(isContentPageKey(1)).toBe(false);
    });
  });

  describe('toCanonicalJson', () => {
    it('should ignore key order at every level', () => {
      expect(toCanonicalJson({ b: 1, a: [{ d: 2, c: 3 }] })).toBe(
        toCanonicalJson({ a: [{ c: 3, d: 2 }], b: 1 }),
      );
    });

    it('should keep array order significant', () => {
      expect(toCanonicalJson([1, 2])).not.toBe(toCanonicalJson([2, 1]));
    });

    it('should serialize primitives and null', () => {
      expect(toCanonicalJson({ a: null, b: 'x', c: true })).toBe(
        '{"a":null,"b":"x","c":true}',
      );
    });
  });

  describe('isSameContent', () => {
    it('should compare documents structurally', () => {
      expect(isSameContent({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
      expect(isSameContent({ a: 1 }, { a: 2 })).toBe(false);
      expect(isSameContent({ a: 1 }, null)).toBe(false);
    });
  });

  describe('getPageStatus', () => {
    it('should be default without a row', () => {
      expect(getPageStatus(null)).toBe(CONTENT_PAGE_STATUS.DEFAULT);
    });

    it('should be draft while never published', () => {
      expect(getPageStatus(buildRow())).toBe(CONTENT_PAGE_STATUS.DRAFT);
    });

    it('should be draft when the draft differs from the published copy', () => {
      expect(getPageStatus(buildRow({ published: { title: 'Live' } }))).toBe(
        CONTENT_PAGE_STATUS.DRAFT,
      );
    });

    it('should be published when the draft matches the published copy', () => {
      expect(getPageStatus(buildRow({ published: { title: 'Draft' } }))).toBe(
        CONTENT_PAGE_STATUS.PUBLISHED,
      );
    });
  });

  describe('resolvePublishedContent', () => {
    it('should return the published copy', () => {
      const published = { title: 'Live' };

      expect(resolvePublishedContent('faq', buildRow({ published }))).toBe(
        published,
      );
    });

    it('should fall back to the defaults, never the draft', () => {
      expect(resolvePublishedContent('faq', buildRow())).toBe(
        CONTENT_PAGE_DEFAULTS.faq,
      );
      expect(resolvePublishedContent('faq', null)).toBe(
        CONTENT_PAGE_DEFAULTS.faq,
      );
    });
  });

  describe('toPageContentSummary', () => {
    it('should describe a stored page', () => {
      const row = buildRow({
        published: { title: 'Draft' },
        publishedAt: PUBLISHED_AT,
      });

      expect(toPageContentSummary('faq', row)).toEqual({
        key: 'faq',
        label: 'Часті запитання',
        group: CONTENT_PAGE_GROUP.SITE,
        status: CONTENT_PAGE_STATUS.PUBLISHED,
        publishedAt: PUBLISHED_AT,
        updatedAt: UPDATED_AT,
      });
    });

    it('should describe a page without a row', () => {
      expect(toPageContentSummary('faq', null)).toEqual({
        key: 'faq',
        label: 'Часті запитання',
        group: CONTENT_PAGE_GROUP.SITE,
        status: CONTENT_PAGE_STATUS.DEFAULT,
        publishedAt: null,
        updatedAt: null,
      });
    });
  });

  it('should put email pages in the email group', () => {
    expect(toPageContentSummary('email-otp-code', null).group).toBe(
      CONTENT_PAGE_GROUP.EMAIL,
    );
  });

  describe('toPageContentResponse', () => {
    it('should return the stored draft and published copy', () => {
      const row = buildRow({ published: { title: 'Live' } });

      expect(toPageContentResponse('faq', row)).toMatchObject({
        draft: { title: 'Draft' },
        published: { title: 'Live' },
      });
    });

    it('should start a new page from the defaults', () => {
      expect(toPageContentResponse('faq', null)).toMatchObject({
        draft: CONTENT_PAGE_DEFAULTS.faq,
        published: null,
      });
    });
  });
});
