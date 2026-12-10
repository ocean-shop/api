/**
 * Claude models by role. FAST serves high-volume calls (moderation,
 * assistant); SMART serves rare calls where quality matters (landings).
 */
export const AI_MODELS = {
  FAST: 'claude-haiku-5-5',
  SMART: 'claude-sonnet-5-5',
} as const;

export type AiModel = (typeof AI_MODELS)[keyof typeof AI_MODELS];

/** Injection token of the Anthropic SDK client (null when AI is disabled). */
export const ANTHROPIC_CLIENT = 'ANTHROPIC_CLIENT';

/**
 * Opt-in to server-side refusal fallback: a declined request is retried on the
 * model's default fallback inside the same call. Models without fallbacks
 * (e.g. Haiku) simply run alone, so it is safe to send on every request.
 */
export const AI_FALLBACK_BETA = 'server-side-fallback-2026-07-01';
export const AI_FALLBACKS_DEFAULT = 'default';

/** Per-attempt HTTP timeout; the SDK retries timeouts and 429/5xx itself. */
export const AI_REQUEST_TIMEOUT_MS = 60_000;
export const AI_MAX_RETRIES = 2;

/** Room for adaptive thinking plus a short answer; callers may raise it. */
export const AI_DEFAULT_MAX_TOKENS = 8_000;

/** Low effort suits classification/extraction; raise it per call when needed. */
export const AI_DEFAULT_EFFORT = 'low';

/** Domain event emitted after every billed AI call (see AiUsageEvent). */
export const AI_USAGE_EVENT = 'ai.usage';

/** Env switch: AI is on when a key is set, unless this is "false". */
export const AI_ENABLED_ENV = 'AI_ENABLED';
export const ANTHROPIC_API_KEY_ENV = 'ANTHROPIC_API_KEY';

/** Internal error messages (logged, never shown to shoppers). */
export const AI_ERROR_MESSAGES = {
  ANTHROPIC_UNAVAILABLE: 'Anthropic is not configured (ANTHROPIC_API_KEY)',
  REFUSED: 'The model declined the request',
  INCOMPLETE: 'The model response is incomplete',
  INVALID_OUTPUT: 'The model output does not match the expected format',
} as const;
