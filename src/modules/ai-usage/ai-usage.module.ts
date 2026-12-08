import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiUsageLog } from './entities/ai-usage-log.entity';
import { AiUsageListener } from './listeners/ai-usage/ai-usage.listener';
import { AiUsageLogRepository } from './repositories/ai-usage-log/ai-usage-log.repository';
import { AiUsageService } from './services/ai-usage/ai-usage.service';

/** Stores token usage of every AI call (emitted by core/ai) per shop. */
@Module({
  imports: [TypeOrmModule.forFeature([AiUsageLog])],
  providers: [AiUsageLogRepository, AiUsageService, AiUsageListener],
})
export class AiUsageModule {}
