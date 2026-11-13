import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { ActivityAttendanceController } from './activity-attendance.controller';

// Repository
import { ActivityAttendanceRepository } from './repositories/activity-attendance.repository';

// Services
import { ActivityAttendanceValidationService } from './services/activity-attendance-validation.service';
import { ActivityAttendanceService } from './services/activity-attendance.service';
import { ActivityAttendanceQueryService } from './services/activity-attendance-query.service';
import { ActivityAttendanceBulkService } from './services/activity-attendance-bulk.service';

/**
 * Activity Attendance Module
 *
 * Enterprise-Grade Architecture:
 * - Repository Pattern (Data Access Layer)
 * - CQRS Pattern (Command/Query Separation)
 * - Validation Service (Business Rules)
 * - Intelligent Caching
 * - Transaction Support
 */
@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    NotificationsModule,
    CountersModule,
    CacheModule.register({
      ttl: 30000, // 30 seconds default
      max: 100, // Maximum cached items
    }),
  ],
  controllers: [ActivityAttendanceController],
  providers: [
    // Repository
    ActivityAttendanceRepository,

    // Services
    ActivityAttendanceValidationService,
    ActivityAttendanceService,
    ActivityAttendanceQueryService,
    ActivityAttendanceBulkService,
  ],
  exports: [
    ActivityAttendanceService,
    ActivityAttendanceQueryService,
    ActivityAttendanceBulkService,
    ActivityAttendanceRepository,
  ],
})
export class ActivityAttendanceModule {}
