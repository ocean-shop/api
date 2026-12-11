import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from '../../../../../core/cache/cache.service';
import { CONTENT_PAGE_DEFAULTS } from '../../../constants/content-defaults.constants';
import {
  CONTENT_CACHE_SEGMENT,
  CONTENT_CACHE_TTL_SECONDS,
} from '../../../constants/content-pages.constants';
import { PageContent } from '../../../entities/page-content.entity';
import { PageContentRepository } from '../../../repositories/page-content/page-content.repository';
import { PageContentsClientService } from './page-contents-client.service';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';

describe('PageContentsClientService', () => {
  let service: PageContentsClientService;
  let pageContentRepository: PageContentRepository;
  let cacheService: CacheService;

  beforeEach(async () => {
    const pageContentRepositoryMock = { findByShopIdAndKey: jest.fn() };
    const cacheServiceMock = {
      wrap: jest.fn((_descriptor: unknown, load: () => Promise<unknown>) =>
        load(),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PageContentsClientService,
        { provide: PageContentRepository, useValue: pageContentRepositoryMock },
        { provide: CacheService, useValue: cacheServiceMock },
      ],
    }).compile();

    service = module.get<PageContentsClientService>(PageContentsClientService);
    pageContentRepository = module.get<PageContentRepository>(
      PageContentRepository,
    );
    cacheService = module.get<CacheService>(CacheService);
  });

  describe('getPageContent', () => {
    it('should return the published copy through the shop cache', async () => {
      const published = { title: 'Live' };
      jest.mocked(pageContentRepository.findByShopIdAndKey).mockResolvedValue({
        draft: { title: 'Draft' },
        published,
      } as PageContent);

      const result = await service.getPageContent(SHOP_ID, 'faq');

      expect(result).toBe(published);
      expect(cacheService.wrap).toHaveBeenCalledWith(
        {
          scope: SHOP_ID,
          segments: [CONTENT_CACHE_SEGMENT, 'faq'],
          ttlSeconds: CONTENT_CACHE_TTL_SECONDS,
        },
        expect.any(Function),
      );
      expect(pageContentRepository.findByShopIdAndKey).toHaveBeenCalledWith(
        SHOP_ID,
        'faq',
      );
    });

    it('should return the defaults while the page is unpublished', async () => {
      jest.mocked(pageContentRepository.findByShopIdAndKey).mockResolvedValue({
        draft: { title: 'Draft' },
        published: null,
      } as PageContent);

      await expect(service.getPageContent(SHOP_ID, 'faq')).resolves.toBe(
        CONTENT_PAGE_DEFAULTS.faq,
      );
    });
  });

  describe('getPageContents', () => {
    it('should return the requested pages keyed by page', async () => {
      jest
        .mocked(pageContentRepository.findByShopIdAndKey)
        .mockResolvedValue(null);

      const result = await service.getPageContents(SHOP_ID, ['site', 'faq']);

      expect(result).toEqual({
        site: CONTENT_PAGE_DEFAULTS.site,
        faq: CONTENT_PAGE_DEFAULTS.faq,
      });
      expect(cacheService.wrap).toHaveBeenCalledTimes(2);
    });
  });
});
