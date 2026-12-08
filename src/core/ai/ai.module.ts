import { Global, Logger, Module, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import {
  AI_ENABLED_ENV,
  AI_MAX_RETRIES,
  AI_REQUEST_TIMEOUT_MS,
  ANTHROPIC_API_KEY_ENV,
  ANTHROPIC_CLIENT,
} from './constants/ai.constants';
import { AnthropicService } from './services/anthropic/anthropic.service';
import { EmbeddingsService } from './services/embeddings/embeddings.service';

/**
 * Null when AI is off or no key is set: the app still starts, and
 * AnthropicService throws AiUnavailableError so features can degrade.
 */
const anthropicClientProvider: Provider = {
  provide: ANTHROPIC_CLIENT,
  useFactory: (configService: ConfigService): Anthropic | null => {
    const enabled = configService.get<string>(AI_ENABLED_ENV) !== 'false';
    const apiKey = configService.get<string>(ANTHROPIC_API_KEY_ENV);

    if (!enabled || !apiKey) {
      new Logger('AnthropicClient').warn('Claude AI features are disabled');
      return null;
    }

    return new Anthropic({
      apiKey,
      timeout: AI_REQUEST_TIMEOUT_MS,
      maxRetries: AI_MAX_RETRIES,
    });
  },
  inject: [ConfigService],
};

@Global()
@Module({
  providers: [anthropicClientProvider, AnthropicService, EmbeddingsService],
  exports: [AnthropicService, EmbeddingsService],
})
export class AiModule {}
