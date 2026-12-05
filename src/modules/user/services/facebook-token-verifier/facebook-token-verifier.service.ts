import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import {
  FACEBOOK_APP_ID_KEY,
  FACEBOOK_APP_SECRET_KEY,
  FACEBOOK_APP_TOKEN_SEPARATOR,
  FACEBOOK_APPSECRET_PROOF_ALGORITHM,
  FACEBOOK_APPSECRET_PROOF_ENCODING,
  FACEBOOK_DEBUG_TOKEN_PATH,
  FACEBOOK_GRAPH_URL,
  FACEBOOK_ME_FIELDS,
  FACEBOOK_ME_PATH,
  FACEBOOK_REQUEST_TIMEOUT_MS,
  OAUTH_PROVIDERS,
} from '../../constants/oauth.constants';
import {
  normalizeEmail,
  normalizeFullName,
} from '../../helpers/oauth/oauth.helpers';
import {
  FacebookAppCredentials,
  FacebookDebugTokenResponse,
  FacebookMeResponse,
  OauthProfile,
} from '../../models/oauth.models';

@Injectable()
export class FacebookTokenVerifierService {
  private readonly logger = new Logger(FacebookTokenVerifierService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Facebook Login on the web returns an opaque access token, not a JWT, so it
   * is checked with Graph API: first that it is valid and was issued to *our*
   * app (a token from any other app must not log in here), then whose it is.
   */
  async verify(accessToken: string): Promise<OauthProfile> {
    const credentials = this.resolveCredentials();
    const userId = await this.verifyTokenOwner(accessToken, credentials);
    const me = await this.fetchMe(accessToken, credentials.appSecret);

    if (me.id !== userId) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }

    return {
      provider: OAUTH_PROVIDERS.FACEBOOK,
      providerUserId: userId,
      email: normalizeEmail(me.email),
      // Facebook has no `email_verified` claim, so the email never links
      // this identity to an existing account.
      isEmailVerified: false,
      fullName: normalizeFullName(me.name),
    };
  }

  private resolveCredentials(): FacebookAppCredentials {
    const appId = this.configService.get<string>(FACEBOOK_APP_ID_KEY)?.trim();
    const appSecret = this.configService
      .get<string>(FACEBOOK_APP_SECRET_KEY)
      ?.trim();

    if (!appId || !appSecret) {
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.SOCIAL_PROVIDER_NOT_CONFIGURED,
      );
    }

    return { appId, appSecret };
  }

  private async verifyTokenOwner(
    accessToken: string,
    { appId, appSecret }: FacebookAppCredentials,
  ): Promise<string> {
    const response = await this.requestGraph<FacebookDebugTokenResponse>(
      FACEBOOK_DEBUG_TOKEN_PATH,
      {
        input_token: accessToken,
        access_token: `${appId}${FACEBOOK_APP_TOKEN_SEPARATOR}${appSecret}`,
      },
    );
    const data = response.data;

    if (!data?.is_valid || data.app_id !== appId || !data.user_id) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }

    return data.user_id;
  }

  private async fetchMe(
    accessToken: string,
    appSecret: string,
  ): Promise<FacebookMeResponse> {
    return this.requestGraph<FacebookMeResponse>(FACEBOOK_ME_PATH, {
      fields: FACEBOOK_ME_FIELDS,
      access_token: accessToken,
      appsecret_proof: createHmac(FACEBOOK_APPSECRET_PROOF_ALGORITHM, appSecret)
        .update(accessToken)
        .digest(FACEBOOK_APPSECRET_PROOF_ENCODING),
    });
  }

  /**
   * Graph API answers 4xx for bad or expired tokens, so any non-OK reply is an
   * invalid token. Only a failed request means Facebook is unreachable.
   * The URL carries tokens and the app secret, so it is never logged.
   */
  private async requestGraph<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<T> {
    const url = `${FACEBOOK_GRAPH_URL}/${path}?${new URLSearchParams(params).toString()}`;

    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(FACEBOOK_REQUEST_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Facebook Graph API request failed: ${message}`);
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.SOCIAL_PROVIDER_UNAVAILABLE,
      );
    }

    if (!response.ok) {
      this.logger.warn(
        `Facebook Graph API /${path} rejected the request: ${response.status}`,
      );
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }

    return (await response.json()) as T;
  }
}
