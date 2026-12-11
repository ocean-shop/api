import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../user/decorators/roles/roles.decorator';
import { ADMIN_ROLES } from '../../../user/constants/role.constants';
import { JwtAuthGuard } from '../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../user/guards/roles/roles.guard';
import { PageContentsService } from '../../services/page-contents/admin/page-contents.service';

@Controller('content/schemas')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Content')
@ApiBearerAuth('access-token')
export class ContentSchemasController {
  constructor(private readonly pageContentsService: PageContentsService) {}

  @Get()
  @Roles(...ADMIN_ROLES)
  @ApiOperation({
    summary: 'List page field schemas and defaults for the admin editor',
  })
  listSchemas() {
    return this.pageContentsService.listSchemas();
  }
}
