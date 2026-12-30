import { Module, forwardRef } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { DashboardController } from './dashboard.controller';
import { IntelligenceActionController } from './intelligence-action.controller';
import { IntelligenceOutcomeController } from './intelligence-outcome.controller';
import { DashboardService } from './dashboard.service';
import { SchoolTodayService } from './school-today.service';
import { OperationalIntelligenceService } from './services/operational-intelligence.service';
import { ManagementIntelligenceReadModelService } from './services/management-intelligence-read-model.service';
import { InterventionEngineService } from './services/intervention-engine.service';
import { InterventionOutcomeService } from './services/intervention-outcome.service';
import { OutcomeCalculator } from './services/outcome-calculator';
import { LearningDatasetBuilder } from './services/learning-dataset-builder';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { AcademicYearsModule } from '../../academics/academic-years/academic-years.module';

@Module({
  imports: [
    CacheModule.register({
      ttl: 180, // 3 minutes TTL for executive analytics
      max: 1000,
    }),
    UsersModule,
    forwardRef(() => NotificationsModule),
    AcademicYearsModule,
  ],
  controllers: [DashboardController, IntelligenceActionController, IntelligenceOutcomeController],
  providers: [
    DashboardService,
    SchoolTodayService,
    OperationalIntelligenceService,
    ManagementIntelligenceReadModelService,
    InterventionEngineService,
    InterventionOutcomeService,
    OutcomeCalculator,
    LearningDatasetBuilder,
  ],
  exports: [
    DashboardService,
    SchoolTodayService,
    OperationalIntelligenceService,
    ManagementIntelligenceReadModelService,
    InterventionEngineService,
    InterventionOutcomeService,
    OutcomeCalculator,
    LearningDatasetBuilder,
  ],
})
export class DashboardModule {}
