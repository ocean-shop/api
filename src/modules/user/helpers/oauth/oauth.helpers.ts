import {
  APPLE_TRUE_STRING,
  CLIENT_IDS_SEPARATOR,
} from '../../constants/oauth.constants';

/** Splits a comma-separated env value into client IDs, dropping blanks. */
export const parseClientIds = (value: string | undefined): string[] =>
  (value ?? '')
    .split(CLIENT_IDS_SEPARATOR)
    .map((id) => id.trim())
    .filter((id) => id.length > 0);

/** Apple sends `email_verified` as `true` or as the string `"true"`. */
export const isTrueClaim = (value: boolean | string | undefined): boolean =>
  value === true || value === APPLE_TRUE_STRING;

/** Empty names from providers count as missing. */
export const normalizeFullName = (value: string | undefined): string | null =>
  value?.trim() || null;
