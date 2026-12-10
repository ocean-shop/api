import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginatedResult } from '../../../../core/response/models/response.models';
import { AiUsageLog } from '../../entities/ai-usage-log.entity';
import { AiUsageLogFilters } from '../../models/ai-usage-log.models';

@Injectable()
export class AiUsageLogRepository {
  constructor(
    @InjectRepository(AiUsageLog)
    private readonly repository: Repository<AiUsageLog>,
  ) {}

  /** Append-only insert: usage rows are never updated. */
  async create(
    payload: Omit<AiUsageLog, 'id' | 'createdAt' | 'shop'>,
  ): Promise<void> {
    await this.repository.insert(payload);
  }

  async findAllPaginated(
    filters: AiUsageLogFilters,
    skip: number,
    take: number,
  ): Promise<PaginatedResult<AiUsageLog>> {
    const query = this.repository
      .createQueryBuilder('log')
      .where('log.shopId = :shopId', { shopId: filters.shopId })
      .orderBy('log.createdAt', filters.sortOrder === 'asc' ? 'ASC' : 'DESC')
      .skip(skip)
      .take(take);

    if (filters.feature) {
      query.andWhere('log.feature = :feature', { feature: filters.feature });
    }

    const [items, total] = await query.getManyAndCount();

    return { items, total };
  }
}
