import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { EmployeeCommandController } from './employee-command.controller';
import { EmployeeWorkQueueService } from './services/employee-work-queue.service';
import { PriorityScoringService } from './services/priority-scoring.service';
import { DailyBriefService } from './services/daily-brief.service';
import { WorkloadAnalyticsService } from './services/workload-analytics.service';
import { DashboardModule } from '../dashboard/dashboard.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    CacheModule.register({
      ttl: 120,
      max: 1000,
    }),
    DashboardModule,
    UsersModule,
  ],
  controllers: [EmployeeCommandController],
  providers: [
    EmployeeWorkQueueService,
    PriorityScoringService,
    DailyBriefService,
    WorkloadAnalyticsService,
  ],
  exports: [
    EmployeeWorkQueueService,
    PriorityScoringService,
    DailyBriefService,
    WorkloadAnalyticsService,
  ],
})
export class EmployeeCommandModule {}
