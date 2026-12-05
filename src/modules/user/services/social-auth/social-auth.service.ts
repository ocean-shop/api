import { BadRequestException, Injectable } from '@nestjs/common';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import { ROLES } from '../../constants/role.constants';
import { User } from '../../entities/user.entity';
import { assertCanSignIn } from '../../helpers/access/access.helpers';
import { AuthSession, SessionClient } from '../../models/auth.models';
import { OauthProfile } from '../../models/oauth.models';
import { AuthClientRepository } from '../../repositories/auth-client/auth-client.repository';
import { OauthAccountRepository } from '../../repositories/oauth-account/oauth-account.repository';
import { ClientShopService } from '../client-shop/client-shop.service';
import { UserSessionService } from '../user-session/user-session.service';
import { GoogleTokenVerifierService } from '../google-token-verifier/google-token-verifier.service';
import { AppleTokenVerifierService } from '../apple-token-verifier/apple-token-verifier.service';
import { SocialLoginDto } from '../../dto/social-login.dto';
import { AppleLoginDto } from '../../dto/apple-login.dto';
import { normalizeFullName } from '../../helpers/oauth/oauth.helpers';

@Injectable()
export class SocialAuthService {
  constructor(
    private readonly oauthAccountRepository: OauthAccountRepository,
    private readonly authClientRepository: AuthClientRepository,
    private readonly clientShopService: ClientShopService,
    private readonly userSessionService: UserSessionService,
    private readonly googleTokenVerifier: GoogleTokenVerifierService,
    private readonly appleTokenVerifier: AppleTokenVerifierService,
  ) {}

  async signInWithGoogle(
    dto: SocialLoginDto,
    client: SessionClient,
  ): Promise<AuthSession> {
    const profile = await this.googleTokenVerifier.verify(
      dto.idToken,
      dto.nonce,
    );
    return this.signIn(profile, dto.shopId, client);
  }

  /** Apple gives the name to the frontend only once, so it comes in the body. */
  async signInWithApple(
    dto: AppleLoginDto,
    client: SessionClient,
  ): Promise<AuthSession> {
    const profile = await this.appleTokenVerifier.verify(
      dto.idToken,
      dto.nonce,
    );
    const fullName = profile.fullName ?? normalizeFullName(dto.fullName);

    return this.signIn({ ...profile, fullName }, dto.shopId, client);
  }

  /**
   * Signs a client in with an already verified provider identity: finds the
   * linked user, links an existing user by verified email, or registers a new one.
   */
  private async signIn(
    profile: OauthProfile,
    shopId: string,
    client: SessionClient,
  ): Promise<AuthSession> {
    await this.clientShopService.assertShopExists(shopId);
    const user = await this.resolveUser(profile);

    assertCanSignIn(user, [ROLES.USER]);
    await this.clientShopService.bindUserToShop(user, shopId);

    return this.userSessionService.startSession(user, client);
  }

  private async resolveUser(profile: OauthProfile): Promise<User> {
    const linkedUser =
      await this.oauthAccountRepository.findUserByProvider(profile);
    if (linkedUser) {
      return linkedUser;
    }

    const email = this.ensureEmail(profile);
    const existingUser =
      await this.oauthAccountRepository.findUserByEmail(email);

    if (existingUser) {
      return this.linkExistingUser(existingUser, profile);
    }

    return this.createUser(email, profile);
  }

  private ensureEmail(profile: OauthProfile): string {
    if (!profile.email) {
      throw new BadRequestException(AUTH_MESSAGES.SOCIAL_EMAIL_REQUIRED);
    }
    return profile.email;
  }

  /**
   * Only a provider-verified email proves the person owns the existing
   * account; linking on an unverified one would hand that account over.
   */
  private async linkExistingUser(
    user: User,
    profile: OauthProfile,
  ): Promise<User> {
    if (!profile.isEmailVerified) {
      throw new BadRequestException(AUTH_MESSAGES.SOCIAL_EMAIL_UNVERIFIED);
    }

    // Never attach a provider identity to an admin or a blocked account.
    assertCanSignIn(user, [ROLES.USER]);
    await this.oauthAccountRepository.linkAccount(user.id, profile);

    if (!user.isEmailVerified) {
      await this.oauthAccountRepository.markEmailVerified(user.id);
      user.isEmailVerified = true;
    }

    return user;
  }

  private async createUser(
    email: string,
    profile: OauthProfile,
  ): Promise<User> {
    const role = await this.authClientRepository.findRoleByName(ROLES.USER);
    if (!role) {
      throw new BadRequestException(
        AUTH_MESSAGES.roleNotConfigured(ROLES.USER),
      );
    }

    return this.oauthAccountRepository.createUserWithAccount(
      {
        email,
        mobileNumber: null,
        isActive: true,
        isEmailVerified: profile.isEmailVerified,
        isMobileVerified: false,
        role,
      },
      profile,
      profile.fullName,
    );
  }
}
