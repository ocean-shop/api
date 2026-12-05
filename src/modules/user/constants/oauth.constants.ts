/** Values stored in `oauth_accounts.provider`. */
export const OAUTH_PROVIDERS = {
  GOOGLE: 'google',
  FACEBOOK: 'facebook',
} as const;

/** Comma-separated client IDs a Google ID token may be issued for. */
export const GOOGLE_CLIENT_IDS_KEY = 'GOOGLE_CLIENT_IDS';
export const CLIENT_IDS_SEPARATOR = ',';

export const FACEBOOK_APP_ID_KEY = 'FACEBOOK_APP_ID';
export const FACEBOOK_APP_SECRET_KEY = 'FACEBOOK_APP_SECRET';
/**
 * Pinned Graph API version, so Meta's changes reach us only on purpose.
 * Meta retires a version about two years after release; bump it before then.
 */
export const FACEBOOK_GRAPH_URL = 'https://graph.facebook.com/v24.0';
export const FACEBOOK_DEBUG_TOKEN_PATH = 'debug_token';
export const FACEBOOK_ME_PATH = 'me';
export const FACEBOOK_ME_FIELDS = 'id,name,email';
/** An app access token is `<app id>|<app secret>`; no extra request needed. */
export const FACEBOOK_APP_TOKEN_SEPARATOR = '|';
/** `appsecret_proof` = HMAC-SHA256 of the user token keyed by the app secret. */
export const FACEBOOK_APPSECRET_PROOF_ALGORITHM = 'sha256';
export const FACEBOOK_APPSECRET_PROOF_ENCODING = 'hex';
export const FACEBOOK_REQUEST_TIMEOUT_MS = 5000;

/** Real tokens are ~1-2 KB (Google) or a few hundred chars (Facebook); the bound only rejects junk early. */
export const ID_TOKEN_MAX_LENGTH = 4096;
export const ACCESS_TOKEN_MAX_LENGTH = 4096;
export const NONCE_MAX_LENGTH = 128;
