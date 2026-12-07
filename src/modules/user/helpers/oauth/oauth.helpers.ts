import { CLIENT_IDS_SEPARATOR } from '../../constants/oauth.constants';

/** Splits a comma-separated env value into client IDs, dropping blanks. */
export const parseClientIds = (value: string | undefined): string[] =>
  (value ?? '')
    .split(CLIENT_IDS_SEPARATOR)
    .map((id) => id.trim())
    .filter((id) => id.length > 0);

/** Empty names from providers count as missing. */
export const normalizeFullName = (value: string | undefined): string | null =>
  value?.trim() || null;

/** Emails are compared case-insensitively everywhere, so store them lower-cased. */
export const normalizeEmail = (value: string | undefined): string | null =>
  value?.trim().toLowerCase() || null;
