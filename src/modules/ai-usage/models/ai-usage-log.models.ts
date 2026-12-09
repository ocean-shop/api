import {
  ListResponse,
  SortOrder,
} from '../../../core/response/models/response.models';
import type { AiFeature } from '../constants/ai-usage.constants';
import { AiUsageLog } from '../entities/ai-usage-log.entity';

export type AiUsageLogFilters = {
  shopId: string;
  feature?: AiFeature;
  sortOrder?: SortOrder;
};

export type AiUsageLogsListResponse = ListResponse<AiUsageLog>;
