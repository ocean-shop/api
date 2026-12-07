import { Injectable, NotFoundException } from '@nestjs/common';
import {
  resolvePagination,
  toListResponse,
} from '../../../../core/response/helpers/list-response/list-response.helpers';
import { MessageResponse } from '../../../../core/response/models/response.models';
import { USER_MESSAGES } from '../../constants/user-messages.constants';
import { ListUsersByShopQueryDto } from '../../dto/list-users-by-shop-query.dto';
import { UserWithOrders, UsersByShopResponse } from '../../models/users.models';
import { UserSessionRepository } from '../../repositories/user-session/user-session.repository';
import { UsersRepository } from '../../repositories/users/users.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly userSessionRepository: UserSessionRepository,
  ) {}

  async getUsersByShop(
    query: ListUsersByShopQueryDto,
  ): Promise<UsersByShopResponse> {
    const { page, limit, skip } = resolvePagination(query);

    const { items, total } = await this.usersRepository.findUsersByShopId(
      query.shopId,
      skip,
      limit,
      query.email,
      query.phoneNumber,
      query.sortOrder,
    );

    return toListResponse(items, total, page, limit);
  }

  /** Only live sessions are listed: those are the ones an admin can end. */
  async getUserDetails(id: string): Promise<UserWithOrders> {
    const user = await this.usersRepository.findUserDetailsById(id);
    const sessions = await this.userSessionRepository.findActiveByUserId(id);

    return { ...user, sessions };
  }

  /**
   * Forced logout: the refresh token stops rotating and `JwtAuthGuard` rejects
   * the session's access token on the next request.
   */
  async revokeUserSession(
    userId: string,
    sessionId: string,
  ): Promise<MessageResponse> {
    const isRevoked = await this.userSessionRepository.revoke(
      sessionId,
      userId,
    );

    if (!isRevoked) {
      throw new NotFoundException(USER_MESSAGES.SESSION_NOT_FOUND);
    }

    return { message: USER_MESSAGES.SESSION_REVOKED };
  }
}
