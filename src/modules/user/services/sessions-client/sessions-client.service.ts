import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { MessageResponse } from '../../../../core/response/models/response.models';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import { USER_MESSAGES } from '../../constants/user-messages.constants';
import { UserSession } from '../../entities/user-session.entity';
import { lookupIpLocation } from '../../helpers/ip-location/ip-location.helpers';
import { JwtPayload } from '../../models/auth-request.models';
import { ClientSessionResponse } from '../../models/user-session.models';
import { UserSessionRepository } from '../../repositories/user-session/user-session.repository';

type SessionRequester = { userId: string; sessionId: string };

/** The signed-in client's own sessions: list them and end the ones they don't recognise. */
@Injectable()
export class SessionsClientService {
  constructor(private readonly userSessionRepository: UserSessionRepository) {}

  /** Live sessions, newest first, each flagged whether it is the caller's. */
  async listSessions(user?: JwtPayload): Promise<ClientSessionResponse[]> {
    const { userId, sessionId } = this.toRequester(user);
    const sessions =
      await this.userSessionRepository.findActiveByUserId(userId);

    return sessions.map((session) => this.toResponse(session, sessionId));
  }

  /** The current session ends through logout, which also clears the cookie. */
  async revokeSession(
    targetId: string,
    user?: JwtPayload,
  ): Promise<MessageResponse> {
    const { userId, sessionId } = this.toRequester(user);

    if (targetId === sessionId) {
      throw new BadRequestException(
        USER_MESSAGES.CANNOT_REVOKE_CURRENT_SESSION,
      );
    }

    const isRevoked = await this.userSessionRepository.revoke(targetId, userId);

    if (!isRevoked) {
      throw new NotFoundException(USER_MESSAGES.SESSION_NOT_FOUND);
    }

    return { message: USER_MESSAGES.SESSION_REVOKED };
  }

  async revokeOtherSessions(user?: JwtPayload): Promise<MessageResponse> {
    const { userId, sessionId } = this.toRequester(user);

    await this.userSessionRepository.revokeAllExcept(userId, sessionId);

    return { message: USER_MESSAGES.OTHER_SESSIONS_REVOKED };
  }

  /** `JwtAuthGuard` already demands both claims; this narrows the types. */
  private toRequester(user?: JwtPayload): SessionRequester {
    if (!user?.sub || !user.sid) {
      throw new UnauthorizedException(AUTH_MESSAGES.ACCESS_TOKEN_INVALID);
    }

    return { userId: user.sub, sessionId: user.sid };
  }

  private toResponse(
    session: UserSession,
    currentSessionId: string,
  ): ClientSessionResponse {
    return {
      id: session.id,
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
      location: lookupIpLocation(session.ipAddress),
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      isCurrent: session.id === currentSessionId,
    };
  }
}
