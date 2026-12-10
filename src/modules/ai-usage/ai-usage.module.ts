import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../user/guards/roles/roles.guard';
import { AiUsageLogsController } from './controllers/ai-usage-logs/admin/ai-usage-logs.controller';
import { AiUsageLog } from './entities/ai-usage-log.entity';
import { AiUsageListener } from './listeners/ai-usage/ai-usage.listener';
import { AiUsageLogRepository } from './repositories/ai-usage-log/ai-usage-log.repository';
import { AiUsageService } from './services/ai-usage/ai-usage.service';

/** Stores token usage of every AI call (emitted by core/ai) per shop and lists it for admins. */
@Module({
  imports: [TypeOrmModule.forFeature([AiUsageLog])],
  controllers: [AiUsageLogsController],
  providers: [
    AiUsageLogRepository,
    AiUsageService,
    AiUsageListener,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class AiUsageModule {}
