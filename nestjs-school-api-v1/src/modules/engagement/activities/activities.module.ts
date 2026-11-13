import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Controller
import { ActivitiesController } from './activities.controller';

// Repositories
import {
  ActivityRepository,
  ActivityRegistrationRepository,
  ActivitySupervisorRepository,
  ActivityAttendanceRepository,
  ActivityFeedbackRepository,
} from './repositories';

// Services
import {
  ActivityValidationService,
  ActivityService,
  ActivityQueryService,
  ActivityEnrollmentService,
  ActivityStatisticsService,
} from './services';

const repositories = [
  ActivityRepository,
  ActivityRegistrationRepository,
  ActivitySupervisorRepository,
  ActivityAttendanceRepository,
  ActivityFeedbackRepository,
];

const services = [
  ActivityValidationService,
  ActivityService,
  ActivityQueryService,
  ActivityEnrollmentService,
  ActivityStatisticsService,
];

@Module({
  imports: [PrismaModule, LoggerModule, CountersModule],
  controllers: [ActivitiesController],
  providers: [...repositories, ...services],
  exports: [...services],
})
export class ActivitiesModule {}
