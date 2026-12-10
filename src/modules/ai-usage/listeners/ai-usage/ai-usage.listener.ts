import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AI_USAGE_EVENT } from '../../../../core/ai/constants/ai.constants';
import type { AiUsageEvent } from '../../../../core/ai/models/ai.models';
import type { AiFeature } from '../../constants/ai-usage.constants';
import { AiUsageService } from '../../services/ai-usage/ai-usage.service';

/**
 * Persists token usage of AI calls. Runs asynchronously, so the AI call that
 * emitted the event never waits for the insert or fails with it.
 */
@Injectable()
export class AiUsageListener {
  private readonly logger = new Logger(AiUsageListener.name);

  constructor(private readonly aiUsageService: AiUsageService) {}

  @OnEvent(AI_USAGE_EVENT, { async: true })
  async handleAiUsage(event: AiUsageEvent<AiFeature>): Promise<void> {
    try {
      await this.aiUsageService.recordUsage(event);
    } catch (error) {
      this.logger.error(
        `Failed to record AI usage of ${event.feature}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
