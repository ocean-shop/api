import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  AI_EMBEDDING_DIMENSIONS,
  AI_ENABLED_ENV,
  AI_ERROR_MESSAGES,
  AI_USAGE_EVENT,
  VOYAGE_API_KEY_ENV,
  VOYAGE_API_URL,
  VOYAGE_EMBEDDING_MODEL,
  VOYAGE_MAX_BATCH_SIZE,
  VOYAGE_REQUEST_TIMEOUT_MS,
} from '../../constants/ai.constants';
import { AiUnavailableError } from '../../errors/ai/ai.errors';
import type {
  AiCallContext,
  AiUsageEvent,
  EmbeddingInputType,
  EmbeddingResult,
} from '../../models/ai.models';

type VoyageResponse = {
  data: { embedding: number[]; index: number }[];
  model: string;
  usage: { total_tokens: number };
};

const isNumberArray = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'number');

const isVoyageResponse = (value: unknown): value is VoyageResponse => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { data, model, usage } = value as Record<string, unknown>;

  return (
    Array.isArray(data) &&
    data.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        isNumberArray((item as Record<string, unknown>).embedding) &&
        typeof (item as Record<string, unknown>).index === 'number',
    ) &&
    typeof model === 'string' &&
    typeof usage === 'object' &&
    usage !== null &&
    typeof (usage as Record<string, unknown>).total_tokens === 'number'
  );
};

/**
 * Voyage AI embeddings over plain HTTPS (no SDK needed). Documents and search
 * queries are embedded with different `input_type`s, which Voyage tunes for
 * retrieval. Emits AI_USAGE_EVENT per request.
 */
@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private readonly apiKey: string | null;

  constructor(
    configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    const enabled = configService.get<string>(AI_ENABLED_ENV) !== 'false';
    const apiKey = configService.get<string>(VOYAGE_API_KEY_ENV);
    this.apiKey = enabled && apiKey ? apiKey : null;

    if (!this.apiKey) {
      this.logger.warn('Voyage embeddings are disabled');
    }
  }

  isEnabled(): boolean {
    return this.apiKey !== null;
  }

  /** Embeds catalog texts (products) for storage. */
  async embedDocuments(
    texts: string[],
    context: AiCallContext,
  ): Promise<EmbeddingResult> {
    const result: EmbeddingResult = {
      embeddings: [],
      model: VOYAGE_EMBEDDING_MODEL,
      totalTokens: 0,
    };

    for (let start = 0; start < texts.length; start += VOYAGE_MAX_BATCH_SIZE) {
      const batch = texts.slice(start, start + VOYAGE_MAX_BATCH_SIZE);
      const response = await this.request(batch, 'document', context);
      result.embeddings.push(...response.embeddings);
      result.model = response.model;
      result.totalTokens += response.totalTokens;
    }

    return result;
  }

  /** Embeds a shopper's search query. */
  async embedQuery(text: string, context: AiCallContext): Promise<number[]> {
    const { embeddings } = await this.request([text], 'query', context);

    return embeddings[0];
  }

  private async request(
    input: string[],
    inputType: EmbeddingInputType,
    context: AiCallContext,
  ): Promise<EmbeddingResult> {
    if (!this.apiKey) {
      throw new AiUnavailableError(AI_ERROR_MESSAGES.VOYAGE_UNAVAILABLE);
    }

    const response = await fetch(VOYAGE_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input,
        model: VOYAGE_EMBEDDING_MODEL,
        input_type: inputType,
        output_dimension: AI_EMBEDDING_DIMENSIONS,
      }),
      signal: AbortSignal.timeout(VOYAGE_REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(
        `${AI_ERROR_MESSAGES.VOYAGE_REQUEST_FAILED}: HTTP ${response.status}`,
      );
    }

    const body: unknown = await response.json();

    if (!isVoyageResponse(body) || body.data.length !== input.length) {
      throw new Error(AI_ERROR_MESSAGES.VOYAGE_INVALID_RESPONSE);
    }

    this.emitUsage(context, body.model, body.usage.total_tokens);

    return {
      embeddings: [...body.data]
        .sort((a, b) => a.index - b.index)
        .map((item) => item.embedding),
      model: body.model,
      totalTokens: body.usage.total_tokens,
    };
  }

  private emitUsage(
    context: AiCallContext,
    model: string,
    totalTokens: number,
  ): void {
    const event: AiUsageEvent = {
      ...context,
      model,
      inputTokens: totalTokens,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    };
    this.eventEmitter.emit(AI_USAGE_EVENT, event);
  }
}
