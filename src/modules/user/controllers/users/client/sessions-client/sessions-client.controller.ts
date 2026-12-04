import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SessionsClientService } from '../../../../services/sessions-client/sessions-client.service';
import { JwtAuthGuard } from '../../../../guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../guards/roles/roles.guard';
import { Roles } from '../../../../decorators/roles/roles.decorator';
import { ALL_ROLES } from '../../../../constants/role.constants';
import type { AuthenticatedRequest } from '../../../../models/auth-request.models';

/** The caller's own sessions; the user is always taken from the access token. */
@Controller('user/client/sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('User Client Sessions')
@ApiBearerAuth('access-token')
export class SessionsClientController {
  constructor(private readonly sessionsClientService: SessionsClientService) {}

  @Get()
  @Roles(...ALL_ROLES)
  @ApiOperation({
    summary:
      'List live sessions of the current user (newest first, isCurrent marks the calling one)',
  })
  async listSessions(@Req() request: AuthenticatedRequest) {
    return this.sessionsClientService.listSessions(request.user);
  }

  @Post('revoke-others')
  @Roles(...ALL_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Revoke every session of the current user except the calling one',
  })
  async revokeOtherSessions(@Req() request: AuthenticatedRequest) {
    return this.sessionsClientService.revokeOtherSessions(request.user);
  }

  @Delete(':sessionId')
  @Roles(...ALL_ROLES)
  @ApiOperation({
    summary:
      'Revoke one session of the current user (not the calling one: use logout)',
  })
  @ApiParam({ name: 'sessionId', type: String, format: 'uuid' })
  async revokeSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.sessionsClientService.revokeSession(sessionId, request.user);
  }
}
