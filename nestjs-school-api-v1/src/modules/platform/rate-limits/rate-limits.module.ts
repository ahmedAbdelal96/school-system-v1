import { Module } from '@nestjs/common';
import { RateLimitsService } from './rate-limits.service';
import { RateLimitsController } from './rate-limits.controller';
import { RateLimitGuard } from './rate-limits.guard';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { CountersModule } from '../counters/counters.module';

@Module({
  imports: [PrismaModule, LoggerModule, AuditLogsModule, CountersModule],
  providers: [RateLimitsService, RateLimitGuard],
  controllers: [RateLimitsController],
  exports: [RateLimitsService, RateLimitGuard], // للاستخدام من موديولز أخرى
})
export class RateLimitsModule {}
