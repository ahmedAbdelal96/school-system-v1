import { Module } from '@nestjs/common';
import { UploadsModule } from '../../operations/uploads/uploads.module';
import { HomeworkController } from './homework.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { StudentsModule } from '../../people/students/students.module';
import { AssessmentModule } from '../assessment/assessment.module';

// Repositories
import { HomeworkRepository } from './repositories/homework.repository';
import { HomeworkSubmissionRepository } from './repositories/homework-submission.repository';

// Services
import { HomeworkService } from './services/homework.service';
import { HomeworkQueryService } from './services/homework-query.service';
import { HomeworkValidationService } from './services/homework-validation.service';
import { HomeworkSubmissionService } from './services/homework-submission.service';
import { HomeworkGradingService } from './services/homework-grading.service';

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    NotificationsModule,
    CountersModule,
    StudentsModule,
    UploadsModule,
    AssessmentModule,
  ],
  controllers: [HomeworkController],
  providers: [
    // Repositories
    HomeworkRepository,
    HomeworkSubmissionRepository,
    // Services
    HomeworkService,
    HomeworkQueryService,
    HomeworkValidationService,
    HomeworkSubmissionService,
    HomeworkGradingService,
  ],
  exports: [
    HomeworkService,
    HomeworkQueryService,
    HomeworkSubmissionService,
    HomeworkGradingService,
    HomeworkRepository,
    HomeworkSubmissionRepository,
  ],
})
export class HomeworkModule {}
