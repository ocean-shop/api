import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../../user/decorators/roles/roles.decorator';
import { ADMIN_ROLES } from '../../../../user/constants/role.constants';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import type { AuthenticatedRequest } from '../../../../user/models/auth-request.models';
import { CONTENT_PAGE_KEYS } from '../../../constants/content-pages.constants';
import { SavePageContentDraftDto } from '../../../dto/page-contents/save-page-content-draft.dto';
import type { ContentPageKey } from '../../../models/content.models';
import { ParseContentPageKeyPipe } from '../../../pipes/parse-content-page-key/parse-content-page-key.pipe';
import { PageContentsService } from '../../../services/page-contents/admin/page-contents.service';

@Controller('content/pages')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Content')
@ApiBearerAuth('access-token')
export class PageContentsController {
  constructor(private readonly pageContentsService: PageContentsService) {}

  @Get(':shopId')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'List editable pages with their publish status' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  async listPageContents(@Param('shopId', ParseUUIDPipe) shopId: string) {
    return this.pageContentsService.listPageContents(shopId);
  }

  @Get(':shopId/:pageKey')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'Get page draft and published content' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiParam({ name: 'pageKey', enum: CONTENT_PAGE_KEYS })
  async getPageContent(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('pageKey', ParseContentPageKeyPipe) pageKey: ContentPageKey,
  ) {
    return this.pageContentsService.getPageContent(shopId, pageKey);
  }

  @Put(':shopId/:pageKey')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({
    summary: 'Save page draft (full replace; the storefront is unchanged)',
  })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiParam({ name: 'pageKey', enum: CONTENT_PAGE_KEYS })
  @ApiBody({ type: SavePageContentDraftDto })
  async saveDraft(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('pageKey', ParseContentPageKeyPipe) pageKey: ContentPageKey,
    @Body() dto: SavePageContentDraftDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.pageContentsService.saveDraft(
      shopId,
      pageKey,
      dto.content,
      request.user?.sub ?? null,
    );
  }

  @Post(':shopId/:pageKey/publish')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'Publish the saved draft to the storefront' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiParam({ name: 'pageKey', enum: CONTENT_PAGE_KEYS })
  async publishPageContent(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('pageKey', ParseContentPageKeyPipe) pageKey: ContentPageKey,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.pageContentsService.publishPageContent(
      shopId,
      pageKey,
      request.user?.sub ?? null,
    );
  }

  @Delete(':shopId/:pageKey/draft')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({
    summary: 'Discard unpublished edits (back to published or defaults)',
  })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiParam({ name: 'pageKey', enum: CONTENT_PAGE_KEYS })
  async discardDraft(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Param('pageKey', ParseContentPageKeyPipe) pageKey: ContentPageKey,
  ) {
    return this.pageContentsService.discardDraft(shopId, pageKey);
  }
}
