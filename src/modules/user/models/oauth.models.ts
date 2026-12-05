import { OAUTH_PROVIDERS } from '../constants/oauth.constants';

export type OauthProvider =
  (typeof OAUTH_PROVIDERS)[keyof typeof OAUTH_PROVIDERS];

/** The identity a verified provider ID token vouches for. */
export type OauthProfile = {
  provider: OauthProvider;
  providerUserId: string;
  email: string | null;
  isEmailVerified: boolean;
  fullName: string | null;
};

/** Claims we read from an Apple ID token; Apple may send booleans as strings. */
export type AppleIdTokenClaims = {
  sub: string;
  email?: string;
  email_verified?: boolean | string;
  nonce?: string;
};

/** One RSA public key from Apple's JWKS endpoint. */
export type AppleJwk = {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
};

export type AppleJwksResponse = { keys?: AppleJwk[] };

/** The part of a fully decoded JWT we need to pick the signing key. */
export type DecodedTokenHeader = { header?: { kid?: string } } | null;

/** The provider identity row to store next to a user. */
export type OauthAccountLink = Pick<
  OauthProfile,
  'provider' | 'providerUserId'
>;
