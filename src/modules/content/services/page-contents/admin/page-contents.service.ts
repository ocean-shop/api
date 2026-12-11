import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CacheService } from '../../../../../core/cache/cache.service';
import { POSTGRES_ERROR_CODES } from '../../../../../core/db/constants/postgres-error.constants';
import { matchesQueryFailedError } from '../../../../../core/db/helpers/query-failed-error/query-failed-error.helpers';
import { PAGE_CONTENT_CONSTRAINTS } from '../../../constants/content-constraint.constants';
import { CONTENT_PAGE_DEFAULTS } from '../../../constants/content-defaults.constants';
import { CONTENT_MESSAGES } from '../../../constants/content-messages.constants';
import {
  CONTENT_MAX_SERIALIZED_LENGTH,
  CONTENT_PAGE_KEYS,
} from '../../../constants/content-pages.constants';
import { CONTENT_PAGE_SCHEMAS } from '../../../constants/content-schemas.constants';
import { PageContent } from '../../../entities/page-content.entity';
import {
  formatContentValidationErrors,
  validateContent,
} from '../../../helpers/content-validation/content-validation.helpers';
import {
  toPageContentResponse,
  toPageContentSummary,
} from '../../../helpers/page-content/page-content.helpers';
import type {
  ContentDocument,
  ContentPageKey,
  ContentSchemaResponse,
  PageContentResponse,
  PageContentSummary,
} from '../../../models/content.models';
import { PageContentRepository } from '../../../repositories/page-content/page-content.repository';

@Injectable()
export class PageContentsService {
  constructor(
    private readonly pageContentRepository: PageContentRepository,
    private readonly cacheService: CacheService,
  ) {}

  /** Field schemas and defaults the admin builds its forms from. */
  listSchemas(): ContentSchemaResponse[] {
    return CONTENT_PAGE_KEYS.map((key) => ({
      key,
      ...CONTENT_PAGE_SCHEMAS[key],
      defaults: CONTENT_PAGE_DEFAULTS[key],
    }));
  }

  async listPageContents(shopId: string): Promise<PageContentSummary[]> {
    const rows = await this.pageContentRepository.findAllByShopId(shopId);
    const rowsByKey = new Map(rows.map((row) => [row.pageKey, row]));

    return CONTENT_PAGE_KEYS.map((key) =>
      toPageContentSummary(key, rowsByKey.get(key) ?? null),
    );
  }

  async getPageContent(
    shopId: string,
    pageKey: ContentPageKey,
  ): Promise<PageContentResponse> {
    const row = await this.pageContentRepository.findByShopIdAndKey(
      shopId,
      pageKey,
    );

    return toPageContentResponse(pageKey, row);
  }

  /**
   * Replaces the working copy. The storefront keeps showing the published
   * version until `publishPageContent`, so no cache is invalidated here.
   */
  async saveDraft(
    shopId: string,
    pageKey: ContentPageKey,
    content: unknown,
    updatedBy: string | null,
  ): Promise<PageContentResponse> {
    const draft = this.ensureValidContent(pageKey, content);
    const row = await this.pageContentRepository.findByShopIdAndKey(
      shopId,
      pageKey,
    );

    if (row) {
      row.draft = draft;
      row.updatedBy = updatedBy;
      const saved = await this.pageContentRepository.save(row);

      return toPageContentResponse(pageKey, saved);
    }

    const created = await this.createDraft(shopId, pageKey, draft, updatedBy);

    return toPageContentResponse(pageKey, created);
  }

  /** Makes the saved draft what the storefront shows. */
  async publishPageContent(
    shopId: string,
    pageKey: ContentPageKey,
    updatedBy: string | null,
  ): Promise<PageContentResponse> {
    const row = await this.pageContentRepository.findByShopIdAndKey(
      shopId,
      pageKey,
    );

    if (!row) {
      throw new BadRequestException(CONTENT_MESSAGES.NOTHING_TO_PUBLISH);
    }

    // Re-checked because the schema may have tightened since the draft was
    // saved: the storefront must never receive content that breaks it.
    row.published = this.ensureValidContent(pageKey, row.draft);
    row.draft = row.published;
    row.publishedAt = new Date();
    row.updatedBy = updatedBy;

    const saved = await this.pageContentRepository.save(row);
    await this.cacheService.invalidate(shopId);

    return toPageContentResponse(pageKey, saved);
  }

  /**
   * Throws away unpublished edits: the draft returns to the published copy,
   * or, for a page never published, the row goes and the defaults are back.
   * The storefront does not change either way, so no cache is invalidated.
   */
  async discardDraft(
    shopId: string,
    pageKey: ContentPageKey,
  ): Promise<PageContentResponse> {
    const row = await this.pageContentRepository.findByShopIdAndKey(
      shopId,
      pageKey,
    );

    if (!row) {
      throw new BadRequestException(CONTENT_MESSAGES.NOTHING_TO_DISCARD);
    }

    if (row.published === null) {
      await this.pageContentRepository.remove(row);

      return toPageContentResponse(pageKey, null);
    }

    row.draft = row.published;
    const saved = await this.pageContentRepository.save(row);

    return toPageContentResponse(pageKey, saved);
  }

  private ensureValidContent(
    pageKey: ContentPageKey,
    content: unknown,
  ): ContentDocument {
    const { value, errors } = validateContent(
      CONTENT_PAGE_SCHEMAS[pageKey].fields,
      content,
    );

    if (errors.length > 0) {
      throw new BadRequestException(formatContentValidationErrors(errors));
    }

    if (JSON.stringify(value).length > CONTENT_MAX_SERIALIZED_LENGTH) {
      throw new BadRequestException(CONTENT_MESSAGES.CONTENT_TOO_LARGE);
    }

    return value;
  }

  private async createDraft(
    shopId: string,
    pageKey: ContentPageKey,
    draft: ContentDocument,
    updatedBy: string | null,
  ): Promise<PageContent> {
    try {
      return await this.pageContentRepository.create(
        shopId,
        pageKey,
        draft,
        updatedBy,
      );
    } catch (error) {
      return this.rethrowConstraintError(error);
    }
  }

  private rethrowConstraintError(error: unknown): never {
    if (
      matchesQueryFailedError(error, {
        code: POSTGRES_ERROR_CODES.FOREIGN_KEY_VIOLATION,
        constraint: PAGE_CONTENT_CONSTRAINTS.SHOP_FK,
      })
    ) {
      throw new NotFoundException(CONTENT_MESSAGES.SHOP_NOT_FOUND);
    }

    if (
      matchesQueryFailedError(error, {
        code: POSTGRES_ERROR_CODES.UNIQUE_VIOLATION,
        constraint: PAGE_CONTENT_CONSTRAINTS.SHOP_PAGE_UNIQUE,
      })
    ) {
      throw new ConflictException(CONTENT_MESSAGES.CONCURRENT_EDIT);
    }

    throw error;
  }
}
