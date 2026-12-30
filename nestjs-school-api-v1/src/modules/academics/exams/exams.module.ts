import { Module } from '@nestjs/common';
import { ExamsController } from './exams.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { AssessmentModule } from '../assessment/assessment.module';

// Repositories
import { ExamRepository } from './repositories/exam.repository';
import { ExamResultRepository } from './repositories/exam-result.repository';

// Services
import { ExamService } from './services/exam.service';
import { ExamQueryService } from './services/exam-query.service';
import { ExamValidationService } from './services/exam-validation.service';
import { ExamResultService } from './services/exam-result.service';
import { ExamStatisticsService } from './services/exam-statistics.service';

/**
 * Exams Module - Enterprise Grade Architecture
 *
 * Architecture:
 * ┌─────────────────────────────────────────────────────────────┐
 * │                    ExamsController                          │
 * │  (Routing only - delegates to services)                     │
 * └─────────────────────────────────────────────────────────────┘
 *                              │
 *          ┌───────────────────┼───────────────────┐
 *          ▼                   ▼                   ▼
 * ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
 * │  ExamService    │ │ExamQueryService │ │ExamResultService│
 * │  (CRUD)         │ │ (Read + Cache)  │ │ (Results)       │
 * └─────────────────┘ └─────────────────┘ └─────────────────┘
 *          │                   │                   │
 *          └───────────────────┼───────────────────┘
 *                              ▼
 * ┌─────────────────────────────────────────────────────────────┐
 * │               ExamValidationService                         │
 * │  (Business Rules - shared validation logic)                 │
 * └─────────────────────────────────────────────────────────────┘
 *                              │
 *          ┌───────────────────┴───────────────────┐
 *          ▼                                       ▼
 * ┌─────────────────┐                    ┌─────────────────┐
 * │ ExamRepository  │                    │ExamResultRepo   │
 * │ (Data Access)   │                    │ (Results Data)  │
 * └─────────────────┘                    └─────────────────┘
 *
 * Services:
 * - ExamService: Create, Update, Delete exams
 * - ExamQueryService: Read operations (findAll, findOne, upcoming)
 * - ExamResultService: Record single/bulk results
 * - ExamStatisticsService: Exam statistics
 * - ExamValidationService: Shared validation logic
 *
 * Repositories:
 * - ExamRepository: Exam data access
 * - ExamResultRepository: Results data access
 */
@Module({
  imports: [PrismaModule, LoggerModule, NotificationsModule, CountersModule, AssessmentModule],
  controllers: [ExamsController],
  providers: [
    // Repositories
    ExamRepository,
    ExamResultRepository,

    // Services
    ExamService,
    ExamQueryService,
    ExamValidationService,
    ExamResultService,
    ExamStatisticsService,
  ],
  exports: [
    ExamService,
    ExamQueryService,
    ExamResultService,
    ExamStatisticsService,
    ExamValidationService,
    ExamRepository,
    ExamResultRepository,
  ],
})
export class ExamsModule {}
