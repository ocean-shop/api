import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CONTENT_PAGE_KEYS } from '../../../constants/content-pages.constants';
import { GetPageContentsQueryDto } from '../../../dto/page-contents/get-page-contents-query.dto';
import type { ContentPageKey } from '../../../models/content.models';
import { ParseContentPageKeyPipe } from '../../../pipes/parse-content-page-key/parse-content-page-key.pipe';
import { PageContentsClientService } from '../../../services/page-contents/client/page-contents-client.service';

@Controller('content/pages-client')
@ApiTags('Content')
export class PageContentsClientController {
  constructor(
    private readonly pageContentsClientService: PageContentsClientService,
  ) {}

  @Get(':shopId')
  @ApiOperation({
    summary: 'Get published content of several pages, keyed by page',
  })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'keys', type: String, example: 'site,faq' })
  async getPageContents(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Query() query: GetPageContentsQueryDto,
  ) {
    return this.pageContentsClientService.getPageContents(shopId, query.keys);
  }

  @Get(':shopId/:pageKey')
  @ApiOperation({ summary: 'Get published content of a page' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiParam({ name: 'pageKey', enum: CONTENT_PAGE_KEYS })
  async getPageContent(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('pageKey', ParseContentPageKeyPipe) pageKey: ContentPageKey,
  ) {
    return this.pageContentsClientService.getPageContent(shopId, pageKey);
  }
}
