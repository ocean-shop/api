import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SORT_ORDERS } from '../../../../../core/response/constants/sort.constants';
import { ADMIN_ROLES } from '../../../../user/constants/role.constants';
import { Roles } from '../../../../user/decorators/roles/roles.decorator';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import { AI_FEATURES } from '../../../constants/ai-usage.constants';
import { ListAiUsageLogsQueryDto } from '../../../dto/ai-usage-logs/list-ai-usage-logs-query.dto';
import { AiUsageService } from '../../../services/ai-usage/ai-usage.service';

@Controller('ai-usage/logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('AI Usage Logs')
@ApiBearerAuth('access-token')
export class AiUsageLogsController {
  constructor(private readonly aiUsageService: AiUsageService) {}

  @Get()
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'List AI usage logs of a shop' })
  @ApiQuery({ name: 'shopId', required: true, type: String, format: 'uuid' })
  @ApiQuery({ name: 'feature', required: false, enum: AI_FEATURES })
  @ApiQuery({ name: 'sortOrder', required: false, enum: SORT_ORDERS })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listAiUsageLogs(@Query() query: ListAiUsageLogsQueryDto) {
    return this.aiUsageService.listAiUsageLogs(query);
  }
}
