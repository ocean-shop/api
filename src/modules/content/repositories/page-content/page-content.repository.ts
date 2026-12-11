import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PageContent } from '../../entities/page-content.entity';
import type {
  ContentDocument,
  ContentPageKey,
} from '../../models/content.models';

@Injectable()
export class PageContentRepository {
  constructor(
    @InjectRepository(PageContent)
    private readonly repository: Repository<PageContent>,
  ) {}

  async findByShopIdAndKey(
    shopId: string,
    pageKey: ContentPageKey,
  ): Promise<PageContent | null> {
    return this.repository.findOne({ where: { shopId, pageKey } });
  }

  async findAllByShopId(shopId: string): Promise<PageContent[]> {
    return this.repository.find({
      where: { shopId },
      order: { pageKey: 'ASC' },
    });
  }

  /**
   * Inserts the first draft of a page. A missing shop surfaces as a foreign key
   * violation, a concurrent first save as a unique violation; the service maps
   * both.
   */
  async create(
    shopId: string,
    pageKey: ContentPageKey,
    draft: ContentDocument,
    updatedBy: string | null,
  ): Promise<PageContent> {
    return this.repository.save(
      this.repository.create({
        shopId,
        pageKey,
        draft,
        published: null,
        publishedAt: null,
        updatedBy,
      }),
    );
  }

  async save(pageContent: PageContent): Promise<PageContent> {
    return this.repository.save(pageContent);
  }

  async remove(pageContent: PageContent): Promise<void> {
    await this.repository.remove(pageContent);
  }
}
