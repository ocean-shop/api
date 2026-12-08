import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiUsageLog } from '../../entities/ai-usage-log.entity';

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
}
