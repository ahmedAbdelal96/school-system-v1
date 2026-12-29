import { Module, forwardRef } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { UsersModule } from '../../platform/users/users.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { FeesFinanceModule } from '../../operations/fees-finance/fees-finance.module';

// Controllers
import { ParentsController } from './parents.controller';
import { ParentDashboardController } from './parent-dashboard.controller';

// Repositories
import { ParentRepository } from './repositories/parent.repository';
import { ParentStudentRepository } from './repositories/parent-student.repository';

// Services
import { ParentService } from './services/parent.service';
import { ParentQueryService } from './services/parent-query.service';
import { ParentValidationService } from './services/parent-validation.service';
import { ParentLinkService } from './services/parent-link.service';
import { FamilyIntelligenceService } from './services/family-intelligence.service';
import { ParentEngagementService } from './services/parent-engagement.service';

// Dashboard Services
import { ChildrenOverviewService } from './services/dashboard/children-overview.service';
import { ChildGradesService } from './services/dashboard/child-grades.service';
import { ChildAttendanceService } from './services/dashboard/child-attendance.service';
import { StudentsModule } from '../students/students.module';
import { StudentSelfServiceModule } from '../students/self-service/student-self-service.module';

@Module({
  imports: [
    PrismaModule,
    CountersModule,
    FeesFinanceModule,
    CacheModule.register({
      ttl: 60000, // 1 minute default
      max: 100,
    }),
    // Users Module - For creating user accounts with parents
    forwardRef(() => UsersModule),
    StudentsModule,
    StudentSelfServiceModule,
  ],
  controllers: [ParentsController, ParentDashboardController],
  providers: [
    // Repositories
    ParentRepository,
    ParentStudentRepository,
    // Services
    ParentService,
    ParentQueryService,
    ParentValidationService,
    ParentLinkService,
    FamilyIntelligenceService,
    ParentEngagementService,
    // Dashboard Services
    ChildrenOverviewService,
    ChildGradesService,
    ChildAttendanceService,
  ],
  exports: [
    ParentService,
    ParentQueryService,
    ParentLinkService,
    FamilyIntelligenceService,
    ParentEngagementService,
    ParentRepository,
    ParentStudentRepository,
  ],
})
export class ParentsModule {}
