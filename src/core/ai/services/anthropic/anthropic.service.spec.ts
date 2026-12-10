import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AI_FALLBACK_BETA,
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
import { AnthropicService } from './anthropic.service';

const buildResponse = (overrides: Record<string, unknown> = {}) => ({
  model: 'claude-haiku-5-5',
  stop_reason: 'end_turn',
  stop_details: null,
  content: [
    { type: 'thinking', thinking: '' },
    { type: 'text', text: '{"verdict":"approve"}' },
  ],
  usage: {
    input_tokens: 100,
    output_tokens: 20,
    cache_read_input_tokens: 50,
    cache_creation_input_tokens: null,
  },
  ...overrides,
});

const context = { feature: 'review_moderation', shopId: 'shop-1' };

const parseVerdict = (value: unknown): { verdict: string } => {
  if (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).verdict === 'string'
  ) {
    return value as { verdict: string };
  }
  throw new Error('verdict missing');
};

describe('AnthropicService', () => {
  let service: AnthropicService;
  let create: jest.Mock;
  let eventEmitter: { emit: jest.Mock };

  const buildModule = async (client: unknown): Promise<void> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnthropicService,
        { provide: ANTHROPIC_CLIENT, useValue: client },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<AnthropicService>(AnthropicService);
  };

  beforeEach(async () => {
    create = jest.fn().mockResolvedValue(buildResponse());
    eventEmitter = { emit: jest.fn() };
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    await buildModule({ beta: { messages: { create } } });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined and enabled', () => {
    expect(service.isEnabled()).toBe(true);
  });

  describe('generateText', () => {
    it('should send a cached system prompt with fallbacks and return text', async () => {
      const result = await service.generateText({
        context,
        system: 'You are a moderator.',
        input: 'Review text',
      });

      expect(result).toEqual({
        text: '{"verdict":"approve"}',
        model: 'claude-haiku-5-5',
        usage: {
          inputTokens: 100,
          outputTokens: 20,
          cacheReadTokens: 50,
          cacheCreationTokens: 0,
        },
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: AI_MODELS.FAST,
          betas: [AI_FALLBACK_BETA],
          fallbacks: 'default',
          system: [
            {
              type: 'text',
              text: 'You are a moderator.',
              cache_control: { type: 'ephemeral' },
            },
          ],
          messages: [{ role: 'user', content: 'Review text' }],
          output_config: { effort: 'low' },
        }),
      );
    });

    it('should pass a conversation, model, effort and max tokens through', async () => {
      const messages = [
        { role: 'user' as const, content: 'Hi' },
        { role: 'assistant' as const, content: 'Hello' },
        { role: 'user' as const, content: 'Find shoes' },
      ];

      await service.generateText({
        context,
        model: AI_MODELS.SMART,
        system: 'Assistant',
        input: messages,
        effort: 'medium',
        maxTokens: 2000,
      });

      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: AI_MODELS.SMART,
          messages,
          max_tokens: 2000,
          output_config: { effort: 'medium' },
        }),
      );
    });

    it('should emit usage with the model that answered', async () => {
      await service.generateText({ context, system: 's', input: 'i' });

      expect(eventEmitter.emit).toHaveBeenCalledWith(AI_USAGE_EVENT, {
        feature: 'review_moderation',
        shopId: 'shop-1',
        model: 'claude-haiku-5-5',
        inputTokens: 100,
        outputTokens: 20,
        cacheReadTokens: 50,
        cacheCreationTokens: 0,
      });
    });

    it('should throw AiRefusalError and still emit usage on a refusal', async () => {
      create.mockResolvedValue(
        buildResponse({
          stop_reason: 'refusal',
          stop_details: { type: 'refusal', category: 'cyber' },
          content: [],
        }),
      );

      const promise = service.generateText({
        context,
        system: 's',
        input: 'i',
      });

      await expect(promise).rejects.toThrow(AiRefusalError);
      await expect(promise).rejects.toMatchObject({ category: 'cyber' });
      expect(eventEmitter.emit).toHaveBeenCalled();
    });

    it('should throw AiIncompleteResponseError when cut off', async () => {
      create.mockResolvedValue(buildResponse({ stop_reason: 'max_tokens' }));

      await expect(
        service.generateText({ context, system: 's', input: 'i' }),
      ).rejects.toThrow(AiIncompleteResponseError);
    });

    it('should throw AiUnavailableError without a client', async () => {
      await buildModule(null);

      expect(service.isEnabled()).toBe(false);
      await expect(
        service.generateText({ context, system: 's', input: 'i' }),
      ).rejects.toThrow(AiUnavailableError);
    });
  });

  describe('generateStructured', () => {
    const schema = {
      type: 'object',
      properties: { verdict: { type: 'string' } },
      required: ['verdict'],
      additionalProperties: false,
    };

    it('should request the JSON schema and return parsed data', async () => {
      const result = await service.generateStructured({
        context,
        system: 's',
        input: 'i',
        schema,
        parse: parseVerdict,
      });

      expect(result.data).toEqual({ verdict: 'approve' });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          output_config: {
            effort: 'low',
            format: { type: 'json_schema', schema },
          },
        }),
      );
    });

    it('should throw AiInvalidOutputError on invalid JSON', async () => {
      create.mockResolvedValue(
        buildResponse({ content: [{ type: 'text', text: 'not json' }] }),
      );

      await expect(
        service.generateStructured({
          context,
          system: 's',
          input: 'i',
          schema,
          parse: parseVerdict,
        }),
      ).rejects.toThrow(AiInvalidOutputError);
    });

    it('should throw AiInvalidOutputError when the parser rejects the data', async () => {
      create.mockResolvedValue(
        buildResponse({ content: [{ type: 'text', text: '{"other":1}' }] }),
      );

      await expect(
        service.generateStructured({
          context,
          system: 's',
          input: 'i',
          schema,
          parse: parseVerdict,
        }),
      ).rejects.toThrow('verdict missing');
    });
  });
});
