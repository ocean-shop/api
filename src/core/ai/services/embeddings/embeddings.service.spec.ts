import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AI_EMBEDDING_DIMENSIONS,
  AI_USAGE_EVENT,
  VOYAGE_API_URL,
  VOYAGE_MAX_BATCH_SIZE,
} from '../../constants/ai.constants';
import { AiUnavailableError } from '../../errors/ai/ai.errors';
import { EmbeddingsService } from './embeddings.service';

const context = { feature: 'product_embedding', shopId: 'shop-1' };

const voyageResponse = (count: number, tokens = 10) => ({
  ok: true,
  status: 200,
  json: jest.fn().mockResolvedValue({
    // Returned out of order on purpose: the service must sort by index.
    data: Array.from({ length: count }, (_, i) => ({
      index: count - 1 - i,
      embedding: [count - 1 - i, 0.5],
    })),
    model: 'voyage-4',
    usage: { total_tokens: tokens },
  }),
});

describe('EmbeddingsService', () => {
  let service: EmbeddingsService;
  let eventEmitter: { emit: jest.Mock };
  let fetchMock: jest.Mock;
  const originalFetch = global.fetch;

  const buildModule = async (env: Record<string, string>): Promise<void> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmbeddingsService,
        {
          provide: ConfigService,
          useValue: { get: jest.fn((key: string) => env[key]) },
        },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<EmbeddingsService>(EmbeddingsService);
  };

  beforeEach(async () => {
    eventEmitter = { emit: jest.fn() };
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    await buildModule({ VOYAGE_API_KEY: 'test-key' });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('should be defined and enabled', () => {
    expect(service.isEnabled()).toBe(true);
  });

  describe('embedQuery', () => {
    it('should embed a query and emit usage', async () => {
      fetchMock.mockResolvedValue(voyageResponse(1, 7));

      const result = await service.embedQuery('warm jacket', context);

      expect(result).toEqual([0, 0.5]);
      expect(fetchMock).toHaveBeenCalledWith(
        VOYAGE_API_URL,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            input: ['warm jacket'],
            model: 'voyage-4',
            input_type: 'query',
            output_dimension: AI_EMBEDDING_DIMENSIONS,
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(AI_USAGE_EVENT, {
        ...context,
        model: 'voyage-4',
        inputTokens: 7,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
      });
    });

    it('should throw on an HTTP error', async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 429 });

      await expect(service.embedQuery('q', context)).rejects.toThrow(
        'HTTP 429',
      );
    });

    it('should throw on an unexpected response shape', async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({ data: 'nope' }),
      });

      await expect(service.embedQuery('q', context)).rejects.toThrow(
        'unexpected shape',
      );
    });
  });

  describe('embedDocuments', () => {
    it('should split large inputs into batches and keep input order', async () => {
      const texts = Array.from(
        { length: VOYAGE_MAX_BATCH_SIZE + 2 },
        (_, i) => `product ${i}`,
      );
      fetchMock
        .mockResolvedValueOnce(voyageResponse(VOYAGE_MAX_BATCH_SIZE, 100))
        .mockResolvedValueOnce(voyageResponse(2, 5));

      const result = await service.embedDocuments(texts, context);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.embeddings).toHaveLength(VOYAGE_MAX_BATCH_SIZE + 2);
      expect(result.embeddings[0]).toEqual([0, 0.5]);
      expect(result.embeddings[VOYAGE_MAX_BATCH_SIZE + 1]).toEqual([1, 0.5]);
      expect(result.totalTokens).toBe(105);
    });
  });

  it('should throw AiUnavailableError without a key', async () => {
    await buildModule({});

    expect(service.isEnabled()).toBe(false);
    await expect(service.embedQuery('q', context)).rejects.toThrow(
      AiUnavailableError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should be disabled by AI_ENABLED=false even with a key', async () => {
    await buildModule({ VOYAGE_API_KEY: 'test-key', AI_ENABLED: 'false' });

    expect(service.isEnabled()).toBe(false);
  });
});
