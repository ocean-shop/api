import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { CacheService } from '../../../../../core/cache/cache.service';
import { PAGE_CONTENT_CONSTRAINTS } from '../../../constants/content-constraint.constants';
import { CONTENT_PAGE_DEFAULTS } from '../../../constants/content-defaults.constants';
import { CONTENT_MESSAGES } from '../../../constants/content-messages.constants';
import {
  CONTENT_PAGE_KEYS,
  CONTENT_PAGE_STATUS,
} from '../../../constants/content-pages.constants';
import { PageContent } from '../../../entities/page-content.entity';
import { PageContentRepository } from '../../../repositories/page-content/page-content.repository';
import { PageContentsService } from './page-contents.service';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';
const USER_ID = '3a1c6f3e-2b7d-4a55-9a3e-5d1f0b8c9e21';

const VALID_FAQ = {
  title: 'FAQ',
  items: [{ question: 'Q?', answer: 'A.' }],
};

const buildRow = (overrides: Partial<PageContent> = {}): PageContent =>
  ({
    id: 'row-1',
    shopId: SHOP_ID,
    pageKey: 'faq',
    draft: VALID_FAQ,
    published: null,
    publishedAt: null,
    updatedBy: null,
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    ...overrides,
  }) as PageContent;

const buildQueryFailedError = (code: string, constraint: string) =>
  Object.assign(new QueryFailedError('INSERT', [], new Error('db')), {
    code,
    constraint,
  });

describe('PageContentsService', () => {
  let service: PageContentsService;
  let pageContentRepository: PageContentRepository;
  let cacheService: CacheService;

  beforeEach(async () => {
    const pageContentRepositoryMock = {
      findByShopIdAndKey: jest.fn(),
      findAllByShopId: jest.fn(),
      create: jest.fn(),
      save: jest.fn((row: PageContent) => Promise.resolve(row)),
      remove: jest.fn(),
    };
    const cacheServiceMock = { invalidate: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PageContentsService,
        { provide: PageContentRepository, useValue: pageContentRepositoryMock },
        { provide: CacheService, useValue: cacheServiceMock },
      ],
    }).compile();

    service = module.get<PageContentsService>(PageContentsService);
    pageContentRepository = module.get<PageContentRepository>(
      PageContentRepository,
    );
    cacheService = module.get<CacheService>(CacheService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listSchemas', () => {
    it('should return every page schema with its defaults', () => {
      const result = service.listSchemas();

      expect(result.map((schema) => schema.key)).toEqual(CONTENT_PAGE_KEYS);
      expect(result.find((schema) => schema.key === 'faq')).toMatchObject({
        label: 'Часті запитання',
        defaults: CONTENT_PAGE_DEFAULTS.faq,
      });
    });
  });

  describe('listPageContents', () => {
    it('should list every page, using stored rows where present', async () => {
      jest
        .mocked(pageContentRepository.findAllByShopId)
        .mockResolvedValue([buildRow({ published: VALID_FAQ })]);

      const result = await service.listPageContents(SHOP_ID);

      expect(result).toHaveLength(CONTENT_PAGE_KEYS.length);
      expect(result.find((page) => page.key === 'faq')?.status).toBe(
        CONTENT_PAGE_STATUS.PUBLISHED,
      );
      expect(result.find((page) => page.key === 'about')?.status).toBe(
        CONTENT_PAGE_STATUS.DEFAULT,
      );
      expect(pageContentRepository.findAllByShopId).toHaveBeenCalledWith(
        SHOP_ID,
      );
    });
  });

  describe('getPageContent', () => {
    it('should return the defaults as draft for a new page', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);

      const result = await service.getPageContent(SHOP_ID, 'faq');

      expect(result).toMatchObject({
        key: 'faq',
        status: CONTENT_PAGE_STATUS.DEFAULT,
        draft: CONTENT_PAGE_DEFAULTS.faq,
        published: null,
      });
      expect(pageContentRepository.findByShopIdAndKey).toHaveBeenCalledWith(
        SHOP_ID,
        'faq',
      );
    });
  });

  describe('saveDraft', () => {
    it('should create the first draft without touching the cache', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);
      jest
        .mocked(pageContentRepository.create)
        .mockResolvedValue(buildRow({ updatedBy: USER_ID }));

      const result = await service.saveDraft(
        SHOP_ID,
        'faq',
        { ...VALID_FAQ, unknown: 'dropped' },
        USER_ID,
      );

      expect(result.status).toBe(CONTENT_PAGE_STATUS.DRAFT);
      expect(pageContentRepository.create).toHaveBeenCalledWith(
        SHOP_ID,
        'faq',
        VALID_FAQ,
        USER_ID,
      );
      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });

    it('should replace the draft of an existing page', async () => {
      const row = buildRow({ published: VALID_FAQ });
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(row);
      const draft = { ...VALID_FAQ, title: 'New title' };

      const result = await service.saveDraft(SHOP_ID, 'faq', draft, USER_ID);

      expect(result.draft).toEqual(draft);
      expect(result.published).toEqual(VALID_FAQ);
      expect(result.status).toBe(CONTENT_PAGE_STATUS.DRAFT);
      expect(pageContentRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ draft, updatedBy: USER_ID }),
      );
      expect(pageContentRepository.create).not.toHaveBeenCalled();
    });

    it('should reject content that breaks the schema with field paths', async () => {
      await expect(
        service.saveDraft(SHOP_ID, 'faq', { items: [{}] }, USER_ID),
      ).rejects.toMatchObject({
        response: {
          message: [
            'title: обов’язкове поле',
            'items[0].question: обов’язкове поле',
            'items[0].answer: обов’язкове поле',
          ],
        },
      });
      expect(pageContentRepository.findByShopIdAndKey).not.toHaveBeenCalled();
    });

    it('should reject oversized content', async () => {
      const terms = {
        title: 'T',
        sections: Array.from({ length: 40 }, (_, index) => ({
          id: `s${index}`,
          title: 'S',
          text: 'x'.repeat(10_000),
        })),
      };

      await expect(
        service.saveDraft(SHOP_ID, 'terms', terms, USER_ID),
      ).rejects.toThrow(CONTENT_MESSAGES.CONTENT_TOO_LARGE);
      expect(pageContentRepository.findByShopIdAndKey).not.toHaveBeenCalled();
    });

    it('should map a missing shop to NotFoundException', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);
      jest
        .mocked(pageContentRepository.create)
        .mockRejectedValue(
          buildQueryFailedError('23503', PAGE_CONTENT_CONSTRAINTS.SHOP_FK),
        );

      await expect(
        service.saveDraft(SHOP_ID, 'faq', VALID_FAQ, USER_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should map a concurrent first save to ConflictException', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);
      jest
        .mocked(pageContentRepository.create)
        .mockRejectedValue(
          buildQueryFailedError(
            '23505',
            PAGE_CONTENT_CONSTRAINTS.SHOP_PAGE_UNIQUE,
          ),
        );

      await expect(
        service.saveDraft(SHOP_ID, 'faq', VALID_FAQ, USER_ID),
      ).rejects.toThrow(ConflictException);
    });

    it('should rethrow unknown errors', async () => {
      const error = new Error('boom');
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);
      jest.mocked(pageContentRepository.create).mockRejectedValue(error);

      await expect(
        service.saveDraft(SHOP_ID, 'faq', VALID_FAQ, USER_ID),
      ).rejects.toBe(error);
    });
  });

  describe('publishPageContent', () => {
    it('should publish the draft and invalidate the shop cache', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(buildRow());

      const result = await service.publishPageContent(SHOP_ID, 'faq', USER_ID);

      expect(result.status).toBe(CONTENT_PAGE_STATUS.PUBLISHED);
      expect(result.published).toEqual(VALID_FAQ);
      expect(result.publishedAt).toBeInstanceOf(Date);
      expect(pageContentRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ published: VALID_FAQ, updatedBy: USER_ID }),
      );
      expect(cacheService.invalidate).toHaveBeenCalledWith(SHOP_ID);
    });

    it('should refuse to publish a draft the schema no longer accepts', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(buildRow({ draft: { title: 'No items' } }));

      await expect(
        service.publishPageContent(SHOP_ID, 'faq', USER_ID),
      ).rejects.toThrow(BadRequestException);
      expect(pageContentRepository.save).not.toHaveBeenCalled();
      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });

    it('should reject publishing a page without a draft', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);

      await expect(
        service.publishPageContent(SHOP_ID, 'faq', USER_ID),
      ).rejects.toThrow(CONTENT_MESSAGES.NOTHING_TO_PUBLISH);
    });
  });

  describe('discardDraft', () => {
    it('should reset the draft to the published copy', async () => {
      const published = { ...VALID_FAQ, title: 'Live' };
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(buildRow({ published }));

      const result = await service.discardDraft(SHOP_ID, 'faq');

      expect(result.draft).toEqual(published);
      expect(result.status).toBe(CONTENT_PAGE_STATUS.PUBLISHED);
      expect(pageContentRepository.remove).not.toHaveBeenCalled();
      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });

    it('should remove a never-published page, restoring the defaults', async () => {
      const row = buildRow();
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(row);

      const result = await service.discardDraft(SHOP_ID, 'faq');

      expect(result.status).toBe(CONTENT_PAGE_STATUS.DEFAULT);
      expect(result.draft).toBe(CONTENT_PAGE_DEFAULTS.faq);
      expect(pageContentRepository.remove).toHaveBeenCalledWith(row);
      expect(pageContentRepository.save).not.toHaveBeenCalled();
    });

    it('should reject discarding when nothing is saved', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);

      await expect(service.discardDraft(SHOP_ID, 'faq')).rejects.toThrow(
        CONTENT_MESSAGES.NOTHING_TO_DISCARD,
      );
    });
  });
});
