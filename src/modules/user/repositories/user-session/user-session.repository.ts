import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThan, Not } from 'typeorm';
import { UserSession } from '../../entities/user-session.entity';
import { SessionRotation } from '../../models/auth.models';
import { USER_SESSION_PUBLIC_FIELDS } from '../../constants/user-session.constants';

@Injectable()
export class UserSessionRepository {
  constructor(
    @InjectRepository(UserSession)
    private readonly repository: Repository<UserSession>,
  ) {}

  create(data: {
    id: string;
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): UserSession {
    return this.repository.create(data);
  }

  async save(session: UserSession): Promise<UserSession> {
    return this.repository.save(session);
  }

  async findActiveById(
    id: string,
    userId: string,
  ): Promise<UserSession | null> {
    return this.repository.findOne({
      where: {
        id,
        userId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
  }

  /**
   * Swaps the token hash only if it is still the one the caller presented, so
   * two concurrent refreshes with the same token cannot both succeed.
   */
  async rotate(rotation: SessionRotation): Promise<boolean> {
    const result = await this.repository.update(
      {
        id: rotation.sessionId,
        refreshTokenHash: rotation.currentHash,
        revokedAt: IsNull(),
      },
      {
        refreshTokenHash: rotation.nextHash,
        expiresAt: rotation.expiresAt,
        ...(rotation.userAgent && { userAgent: rotation.userAgent }),
        ...(rotation.ipAddress && { ipAddress: rotation.ipAddress }),
      },
    );

    return result.affected === 1;
  }

  /** Read by the access guard on every request, so a revoked session logs out at once. */
  async isActive(id: string, userId: string): Promise<boolean> {
    return this.repository.exists({
      where: {
        id,
        userId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
  }

  /** Live sessions of the user, newest first, without the refresh token hash. */
  async findActiveByUserId(userId: string): Promise<UserSession[]> {
    return this.repository.find({
      where: {
        userId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      select: USER_SESSION_PUBLIC_FIELDS,
      order: { createdAt: 'DESC' },
    });
  }

  /** Returns whether an open session was actually revoked. */
  async revoke(id: string, userId: string): Promise<boolean> {
    const result = await this.repository.update(
      { id, userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return result.affected === 1;
  }

  /** Ends every open session of the user but `keepId`; returns how many were ended. */
  async revokeAllExcept(userId: string, keepId: string): Promise<number> {
    const result = await this.repository.update(
      { userId, id: Not(keepId), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return result.affected ?? 0;
  }

  async revokeAllByUserId(userId: string): Promise<void> {
    await this.repository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }
}
