import type Anthropic from '@anthropic-ai/sdk';
import type { AiModel } from '../constants/ai.constants';

export type AiEffort = 'low' | 'medium' | 'high';

/** Who the call is for: written to the usage log for cost tracking. */
export type AiCallContext<TFeature extends string = string> = {
  feature: TFeature;
  shopId: string | null;
};

export type AiTokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
};

/** Payload of AI_USAGE_EVENT. */
export type AiUsageEvent<TFeature extends string = string> =
  AiCallContext<TFeature> & AiTokenUsage & { model: string };

export type AiTextRequest = {
  context: AiCallContext;
  /** Defaults to AI_MODELS.FAST. */
  model?: AiModel;
  /** Stable instructions: cached between calls, so keep request data out. */
  system: string;
  /** A single user message, or a full conversation for multi-turn calls. */
  input: string | Anthropic.Beta.BetaMessageParam[];
  maxTokens?: number;
  effort?: AiEffort;
};

export type AiStructuredRequest<T> = AiTextRequest & {
  /** JSON schema the answer must follow (structured outputs). */
  schema: Record<string, unknown>;
  /** Narrows the parsed JSON to T; throw when it does not fit. */
  parse: (value: unknown) => T;
};

export type AiTextResult = {
  text: string;
  /** The model that actually answered (may be a fallback model). */
  model: string;
  usage: AiTokenUsage;
};

export type AiStructuredResult<T> = Omit<AiTextResult, 'text'> & { data: T };

export type EmbeddingInputType = 'document' | 'query';

export type EmbeddingResult = {
  /** One vector per input, in input order. */
  embeddings: number[][];
  model: string;
  totalTokens: number;
};
