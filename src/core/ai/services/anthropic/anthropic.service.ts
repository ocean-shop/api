import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import Anthropic from '@anthropic-ai/sdk';
import {
  AI_DEFAULT_EFFORT,
  AI_DEFAULT_MAX_TOKENS,
  AI_FALLBACK_BETA,
  AI_FALLBACKS_DEFAULT,
  AI_MODELS,
  AI_USAGE_EVENT,
  ANTHROPIC_CLIENT,
} from '../../constants/ai.constants';
import {
  AiIncompleteResponseError,
  AiInvalidOutputError,
  AiRefusalError,
  AiUnavailableError,
} from '../../errors/ai/ai.errors';
import type {
  AiCallContext,
  AiStructuredRequest,
  AiStructuredResult,
  AiTextRequest,
  AiTextResult,
  AiTokenUsage,
  AiUsageEvent,
} from '../../models/ai.models';

type JsonSchema = Record<string, unknown>;

/** Stop reasons after which the answer is complete. */
const COMPLETE_STOP_REASONS: ReadonlySet<string> = new Set([
  'end_turn',
  'stop_sequence',
]);

/**
 * Thin wrapper over the Claude Messages API. Infrastructure only: features
 * bring their own prompts and schemas. Every call:
 * - caches the system prompt (cheap repeated calls),
 * - opts into server-side refusal fallback,
 * - emits AI_USAGE_EVENT with token usage, even when the answer is rejected,
 * - turns refusals / truncation / bad JSON into typed errors.
 */
@Injectable()
export class AnthropicService {
  private readonly logger = new Logger(AnthropicService.name);

  constructor(
    @Inject(ANTHROPIC_CLIENT) private readonly client: Anthropic | null,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  isEnabled(): boolean {
    return this.client !== null;
  }

  /** Free-form text answer. */
  async generateText(request: AiTextRequest): Promise<AiTextResult> {
    return this.send(request);
  }

  /** JSON answer constrained by `schema` and narrowed by `parse`. */
  async generateStructured<T>(
    request: AiStructuredRequest<T>,
  ): Promise<AiStructuredResult<T>> {
    const { text, model, usage } = await this.send(request, request.schema);

    return { data: this.parseOutput(text, request.parse), model, usage };
  }

  private async send(
    request: AiTextRequest,
    schema?: JsonSchema,
  ): Promise<AiTextResult> {
    const client = this.getClient();

    const response = await client.beta.messages.create({
      model: request.model ?? AI_MODELS.FAST,
      max_tokens: request.maxTokens ?? AI_DEFAULT_MAX_TOKENS,
      betas: [AI_FALLBACK_BETA],
      fallbacks: AI_FALLBACKS_DEFAULT,
      system: [
        {
          type: 'text',
          text: request.system,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: this.toMessages(request.input),
      output_config: {
        effort: request.effort ?? AI_DEFAULT_EFFORT,
        ...(schema ? { format: { type: 'json_schema', schema } } : {}),
      },
    });

    const usage = this.toUsage(response.usage);
    this.emitUsage(request.context, response.model, usage);
    this.ensureComplete(response, request.context);

    return { text: this.extractText(response), model: response.model, usage };
  }

  private getClient(): Anthropic {
    if (!this.client) {
      throw new AiUnavailableError();
    }

    return this.client;
  }

  private toMessages(
    input: AiTextRequest['input'],
  ): Anthropic.Beta.BetaMessageParam[] {
    return typeof input === 'string'
      ? [{ role: 'user', content: input }]
      : input;
  }

  private ensureComplete(
    response: Anthropic.Beta.BetaMessage,
    context: AiCallContext,
  ): void {
    if (response.stop_reason === 'refusal') {
      const category = response.stop_details?.category ?? null;
      this.logger.warn(
        `Refusal in ${context.feature} (category: ${category ?? 'none'})`,
      );
      throw new AiRefusalError(category);
    }

    if (
      !response.stop_reason ||
      !COMPLETE_STOP_REASONS.has(response.stop_reason)
    ) {
      this.logger.warn(
        `Incomplete answer in ${context.feature} (stop_reason: ${response.stop_reason ?? 'none'})`,
      );
      throw new AiIncompleteResponseError(response.stop_reason);
    }
  }

  private extractText(response: Anthropic.Beta.BetaMessage): string {
    return response.content
      .filter(
        (block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text',
      )
      .map((block) => block.text)
      .join('');
  }

  private parseOutput<T>(text: string, parse: (value: unknown) => T): T {
    let json: unknown;

    try {
      json = JSON.parse(text);
    } catch {
      throw new AiInvalidOutputError();
    }

    try {
      return parse(json);
    } catch (error) {
      throw new AiInvalidOutputError(
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  private toUsage(usage: Anthropic.Beta.BetaUsage): AiTokenUsage {
    return {
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      cacheReadTokens: usage.cache_read_input_tokens ?? 0,
      cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
    };
  }

  private emitUsage(
    context: AiCallContext,
    model: string,
    usage: AiTokenUsage,
  ): void {
    const event: AiUsageEvent = { ...context, model, ...usage };
    this.eventEmitter.emit(AI_USAGE_EVENT, event);
  }
}
