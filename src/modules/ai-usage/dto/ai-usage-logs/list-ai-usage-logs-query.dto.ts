import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  DEFAULT_SORT_ORDER,
  SORT_ORDERS,
} from '../../../../core/response/constants/sort.constants';
import type { SortOrder } from '../../../../core/response/models/response.models';
import { AI_FEATURES } from '../../constants/ai-usage.constants';
import type { AiFeature } from '../../constants/ai-usage.constants';

export class ListAiUsageLogsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  readonly shopId: string;

  @ApiPropertyOptional({ enum: AI_FEATURES })
  @IsOptional()
  @IsIn(AI_FEATURES)
  readonly feature?: AiFeature;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: DEFAULT_SORT_ORDER })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }
    return value.toLowerCase();
  })
  @IsIn(SORT_ORDERS)
  readonly sortOrder?: SortOrder = DEFAULT_SORT_ORDER;
}
