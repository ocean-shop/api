import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import {
  APPLE_CLIENT_IDS_KEY,
  APPLE_ISSUER,
  APPLE_TOKEN_ALGORITHMS,
  OAUTH_PROVIDERS,
} from '../../constants/oauth.constants';
import { isTrueClaim, parseClientIds } from '../../helpers/oauth/oauth.helpers';
import {
  AppleIdTokenClaims,
  DecodedTokenHeader,
  OauthProfile,
} from '../../models/oauth.models';
import { AppleKeysService } from '../apple-keys/apple-keys.service';

@Injectable()
export class AppleTokenVerifierService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly appleKeysService: AppleKeysService,
  ) {}

  /**
   * Checks signature, issuer, audience, expiry and nonce of an Apple ID token.
   * Apple never puts the user's name in the token, so `fullName` is null.
   */
  async verify(idToken: string, nonce: string): Promise<OauthProfile> {
    const audience = this.resolveAudience();
    const publicKey = await this.appleKeysService.getPublicKey(
      this.readKeyId(idToken),
    );
    const claims = await this.verifyClaims(idToken, publicKey, audience);

    if (!claims.sub || claims.nonce !== nonce) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }

    return {
      provider: OAUTH_PROVIDERS.APPLE,
      providerUserId: claims.sub,
      email: claims.email?.toLowerCase() ?? null,
      isEmailVerified: isTrueClaim(claims.email_verified),
      fullName: null,
    };
  }

  private resolveAudience(): [string, ...string[]] {
    const [first, ...rest] = parseClientIds(
      this.configService.get<string>(APPLE_CLIENT_IDS_KEY),
    );

    if (!first) {
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.SOCIAL_PROVIDER_NOT_CONFIGURED,
      );
    }

    return [first, ...rest];
  }

  private readKeyId(idToken: string): string {
    const decoded = this.jwtService.decode<DecodedTokenHeader>(idToken, {
      complete: true,
    });
    const kid = decoded?.header?.kid;

    if (!kid) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }
    return kid;
  }

  private async verifyClaims(
    idToken: string,
    publicKey: string,
    audience: [string, ...string[]],
  ): Promise<AppleIdTokenClaims> {
    try {
      // `secret`, not `publicKey`: JwtService prefers the app's own HS secret
      // over `publicKey`. Pinning RS256 keeps the PEM from being used as HMAC.
      return await this.jwtService.verifyAsync<AppleIdTokenClaims>(idToken, {
        secret: publicKey,
        algorithms: [...APPLE_TOKEN_ALGORITHMS],
        issuer: APPLE_ISSUER,
        audience,
      });
    } catch {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }
  }
}
