/** Features that call an AI provider; stored in ai_usage_logs.feature. */
export const AI_FEATURES = [
  'review_moderation',
  'product_embedding',
  'smart_search',
  'product_landing',
  'assistant',
] as const;

export type AiFeature = (typeof AI_FEATURES)[number];

/** Matches ai_usage_logs.feature VARCHAR(50). */
export const AI_USAGE_FEATURE_MAX_LENGTH = 50;

/** Matches ai_usage_logs.model VARCHAR(100). */
export const AI_USAGE_MODEL_MAX_LENGTH = 100;
