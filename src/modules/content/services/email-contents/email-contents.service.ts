import { Injectable, Logger } from '@nestjs/common';
import { CONTENT_PAGE_DEFAULTS } from '../../constants/content-defaults.constants';
import { CONTENT_PAGE_KEY } from '../../constants/content-pages.constants';
import { CONTENT_PAGE_SCHEMAS } from '../../constants/content-schemas.constants';
import {
  renderEmailContent,
  resolveEmailTexts,
  toSiteEmailValues,
} from '../../helpers/email-content/email-content.helpers';
import type {
  ContentDocument,
  ContentEmailPageKey,
  EmailContent,
  EmailTextValues,
} from '../../models/content.models';
import { PageContentsClientService } from '../page-contents/client/page-contents-client.service';

type EmailSourceDocuments = {
  email: ContentDocument;
  site: ContentDocument;
};

@Injectable()
export class EmailContentsService {
  private readonly logger = new Logger(EmailContentsService.name);

  constructor(
    private readonly pageContentsClientService: PageContentsClientService,
  ) {}

  /**
   * The shop's published copy of an email (or the defaults) rendered with
   * `values`. The shop's contacts from the `site` page are added as values,
   * and `values` win over them. Without a shop, the defaults are used.
   */
  async getEmailContent(
    shopId: string | null | undefined,
    pageKey: ContentEmailPageKey,
    values: EmailTextValues,
  ): Promise<EmailContent> {
    const schema = CONTENT_PAGE_SCHEMAS[pageKey];
    const documents = await this.loadDocuments(shopId, pageKey);
    const texts = resolveEmailTexts(
      schema.fields,
      documents.email,
      CONTENT_PAGE_DEFAULTS[pageKey],
    );

    return renderEmailContent(texts, schema.variables ?? [], {
      ...toSiteEmailValues(documents.site),
      ...values,
    });
  }

  /** Email delivery must not fail because the copy could not be loaded. */
  private async loadDocuments(
    shopId: string | null | undefined,
    pageKey: ContentEmailPageKey,
  ): Promise<EmailSourceDocuments> {
    const defaults: EmailSourceDocuments = {
      email: CONTENT_PAGE_DEFAULTS[pageKey],
      site: CONTENT_PAGE_DEFAULTS[CONTENT_PAGE_KEY.SITE],
    };

    if (!shopId) {
      return defaults;
    }

    try {
      const contents = await this.pageContentsClientService.getPageContents(
        shopId,
        [pageKey, CONTENT_PAGE_KEY.SITE],
      );

      return {
        email: contents[pageKey] ?? defaults.email,
        site: contents[CONTENT_PAGE_KEY.SITE] ?? defaults.site,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to load "${pageKey}" content for shop ${shopId}, using defaults: ${message}`,
      );

      return defaults;
    }
  }
}
