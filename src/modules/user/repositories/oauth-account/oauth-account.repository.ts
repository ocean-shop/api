import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OauthAccount } from '../../entities/oauth-account.entity';
import { User } from '../../entities/user.entity';
import { UserProfile } from '../../entities/user-profile.entity';
import { OauthAccountLink } from '../../models/oauth.models';

@Injectable()
export class OauthAccountRepository {
  constructor(
    @InjectRepository(OauthAccount)
    private readonly oauthAccountRepository: Repository<OauthAccount>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findUserByProvider(link: OauthAccountLink): Promise<User | null> {
    const account = await this.oauthAccountRepository.findOne({
      where: {
        provider: link.provider,
        providerUserId: link.providerUserId,
      },
      relations: { user: { role: true } },
    });

    return account?.user ?? null;
  }

  /** Case-insensitive: OTP sign-ups keep the email exactly as typed. */
  async findUserByEmail(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  /** Idempotent: a repeated or concurrent link of the same identity is a no-op. */
  async linkAccount(userId: string, link: OauthAccountLink): Promise<void> {
    await this.oauthAccountRepository
      .createQueryBuilder()
      .insert()
      .into(OauthAccount)
      .values({
        userId,
        provider: link.provider,
        providerUserId: link.providerUserId,
      })
      .orIgnore()
      .execute();
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.userRepository.update(userId, { isEmailVerified: true });
  }

  /** Creates the user, its provider identity and (if known) its profile name atomically. */
  async createUserWithAccount(
    payload: Partial<User>,
    link: OauthAccountLink,
    fullName: string | null,
  ): Promise<User> {
    return this.userRepository.manager.transaction(async (manager) => {
      const user = await manager.save(manager.create(User, payload));
      await manager.insert(OauthAccount, {
        userId: user.id,
        provider: link.provider,
        providerUserId: link.providerUserId,
      });

      if (fullName) {
        await manager.insert(UserProfile, { userId: user.id, fullName });
      }

      return user;
    });
  }
}
