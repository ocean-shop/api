import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import {
  GOOGLE_CLIENT_IDS_KEY,
  OAUTH_PROVIDERS,
} from '../../constants/oauth.constants';
import {
  normalizeEmail,
  normalizeFullName,
  parseClientIds,
} from '../../helpers/oauth/oauth.helpers';
import { OauthProfile } from '../../models/oauth.models';

@Injectable()
export class GoogleTokenVerifierService {
  /** Caches Google's signing certificates between calls. */
  private readonly client = new OAuth2Client();

  constructor(private readonly configService: ConfigService) {}

  /** Checks signature, issuer, audience, expiry and nonce of a Google ID token. */
  async verify(idToken: string, nonce: string): Promise<OauthProfile> {
    const audience = this.resolveAudience();
    const payload = await this.verifyPayload(idToken, audience);

    if (!payload.sub || payload.nonce !== nonce) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }

    return {
      provider: OAUTH_PROVIDERS.GOOGLE,
      providerUserId: payload.sub,
      email: normalizeEmail(payload.email),
      isEmailVerified: payload.email_verified === true,
      fullName: normalizeFullName(payload.name),
    };
  }

  private resolveAudience(): string[] {
    const audience = parseClientIds(
      this.configService.get<string>(GOOGLE_CLIENT_IDS_KEY),
    );

    if (audience.length === 0) {
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.SOCIAL_PROVIDER_NOT_CONFIGURED,
      );
    }

    return audience;
  }

  private async verifyPayload(
    idToken: string,
    audience: string[],
  ): Promise<TokenPayload> {
    try {
      const ticket = await this.client.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();
      if (payload) {
        return payload;
      }
    } catch {
      // Any verification failure means the token is not trustworthy.
    }

    throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
  }
}
