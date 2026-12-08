import { Injectable } from '@nestjs/common';
import type { AiUsageEvent } from '../../../../core/ai/models/ai.models';
import type { AiFeature } from '../../constants/ai-usage.constants';
import { AiUsageLogRepository } from '../../repositories/ai-usage-log/ai-usage-log.repository';

@Injectable()
export class AiUsageService {
  constructor(private readonly aiUsageLogRepository: AiUsageLogRepository) {}

  async recordUsage(event: AiUsageEvent<AiFeature>): Promise<void> {
    await this.aiUsageLogRepository.create({
      shopId: event.shopId,
      feature: event.feature,
      model: event.model,
      inputTokens: event.inputTokens,
      outputTokens: event.outputTokens,
      cacheReadTokens: event.cacheReadTokens,
      cacheCreationTokens: event.cacheCreationTokens,
    });
  }
}
