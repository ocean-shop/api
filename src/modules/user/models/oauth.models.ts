import { OAUTH_PROVIDERS } from '../constants/oauth.constants';

export type OauthProvider =
  (typeof OAUTH_PROVIDERS)[keyof typeof OAUTH_PROVIDERS];

/** The identity a verified provider token vouches for. */
export type OauthProfile = {
  provider: OauthProvider;
  providerUserId: string;
  email: string | null;
  /**
   * True only when the provider explicitly vouches for the email. Only such
   * an email may be used to link the identity to an existing user.
   */
  isEmailVerified: boolean;
  fullName: string | null;
};

/** The provider identity row to store next to a user. */
export type OauthAccountLink = Pick<
  OauthProfile,
  'provider' | 'providerUserId'
>;

export type FacebookAppCredentials = { appId: string; appSecret: string };

/** `GET /debug_token` response: who the user token was issued to and for whom. */
export type FacebookDebugTokenResponse = {
  data?: {
    app_id?: string;
    user_id?: string;
    is_valid?: boolean;
  };
};

/** `GET /me?fields=id,name,email`; `email` is absent for phone-only accounts. */
export type FacebookMeResponse = {
  id?: string;
  name?: string;
  email?: string;
};
