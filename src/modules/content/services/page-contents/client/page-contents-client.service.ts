import { Injectable } from '@nestjs/common';
import { CacheService } from '../../../../../core/cache/cache.service';
import {
  CONTENT_CACHE_SEGMENT,
  CONTENT_CACHE_TTL_SECONDS,
} from '../../../constants/content-pages.constants';
import { resolvePublishedContent } from '../../../helpers/page-content/page-content.helpers';
import type {
  ContentDocument,
  ContentPageKey,
  PageContentsClientResponse,
} from '../../../models/content.models';
import { PageContentRepository } from '../../../repositories/page-content/page-content.repository';

@Injectable()
export class PageContentsClientService {
  constructor(
    private readonly pageContentRepository: PageContentRepository,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Published copy of a page, or its defaults. Never exposes drafts. Cached
   * per page; publishing bumps the shop's cache version.
   */
  async getPageContent(
    shopId: string,
    pageKey: ContentPageKey,
  ): Promise<ContentDocument> {
    return this.cacheService.wrap(
      {
        scope: shopId,
        segments: [CONTENT_CACHE_SEGMENT, pageKey],
        ttlSeconds: CONTENT_CACHE_TTL_SECONDS,
      },
      async () =>
        resolvePublishedContent(
          pageKey,
          await this.pageContentRepository.findByShopIdAndKey(shopId, pageKey),
        ),
    );
  }

  /** Several pages in one call, e.g. `site` + the current page for a layout. */
  async getPageContents(
    shopId: string,
    pageKeys: readonly ContentPageKey[],
  ): Promise<PageContentsClientResponse> {
    const contents = await Promise.all(
      pageKeys.map((pageKey) => this.getPageContent(shopId, pageKey)),
    );

    return Object.fromEntries(
      pageKeys.map((pageKey, index) => [pageKey, contents[index]]),
    );
  }
}
