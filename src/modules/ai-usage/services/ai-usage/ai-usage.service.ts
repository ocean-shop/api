import { Injectable } from '@nestjs/common';
import type { AiUsageEvent } from '../../../../core/ai/models/ai.models';
import {
  resolvePagination,
  toListResponse,
} from '../../../../core/response/helpers/list-response/list-response.helpers';
import type { AiFeature } from '../../constants/ai-usage.constants';
import { ListAiUsageLogsQueryDto } from '../../dto/ai-usage-logs/list-ai-usage-logs-query.dto';
import { AiUsageLogsListResponse } from '../../models/ai-usage-log.models';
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

  async listAiUsageLogs(
    query: ListAiUsageLogsQueryDto,
  ): Promise<AiUsageLogsListResponse> {
    const { page, limit, skip } = resolvePagination(query);
    const filters = {
      shopId: query.shopId,
      ...(query.feature ? { feature: query.feature } : {}),
      ...(query.sortOrder ? { sortOrder: query.sortOrder } : {}),
    };

    const { items, total } = await this.aiUsageLogRepository.findAllPaginated(
      filters,
      skip,
      limit,
    );

    return toListResponse(items, total, page, limit);
  }
}
