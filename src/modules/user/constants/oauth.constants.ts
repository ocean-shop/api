/** Values stored in `oauth_accounts.provider`. */
export const OAUTH_PROVIDERS = {
  GOOGLE: 'google',
  APPLE: 'apple',
} as const;

/** Comma-separated client IDs a provider's ID token may be issued for. */
export const GOOGLE_CLIENT_IDS_KEY = 'GOOGLE_CLIENT_IDS';
export const APPLE_CLIENT_IDS_KEY = 'APPLE_CLIENT_IDS';
export const CLIENT_IDS_SEPARATOR = ',';

export const APPLE_ISSUER = 'https://appleid.apple.com';
export const APPLE_JWKS_URI = 'https://appleid.apple.com/auth/keys';
/** Apple signs ID tokens with RS256 only; pinning it blocks `alg` swaps. */
export const APPLE_TOKEN_ALGORITHMS = ['RS256'] as const;
/** Apple rotates keys rarely; refetch daily, or sooner when an unknown `kid` shows up. */
export const APPLE_KEYS_TTL_MS = 24 * 60 * 60 * 1000;
/** A forged `kid` must not turn every request into a call to Apple. */
export const APPLE_KEYS_MIN_REFETCH_MS = 60 * 1000;
export const APPLE_KEYS_FETCH_TIMEOUT_MS = 5000;
export const PUBLIC_KEY_EXPORT_OPTIONS = {
  type: 'spki',
  format: 'pem',
} as const;
/** Apple sends booleans in ID tokens either as JSON booleans or as strings. */
export const APPLE_TRUE_STRING = 'true';

/** Real ID tokens are ~1-2 KB; the bound only rejects junk early. */
export const ID_TOKEN_MAX_LENGTH = 4096;
export const NONCE_MAX_LENGTH = 128;
export const FULL_NAME_MAX_LENGTH = 300;
