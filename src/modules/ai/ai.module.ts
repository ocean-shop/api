import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiUsageLog } from './entities/ai-usage-log.entity';

/**
 * AI features (moderation, smart search, landings, assistant). For now it only
 * owns the usage log entity; providers are added with each feature.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AiUsageLog])],
})
export class AiModule {}
