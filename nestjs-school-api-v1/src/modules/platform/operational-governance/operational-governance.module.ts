import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { OperationalGovernanceController } from './operational-governance.controller';
import { OperationalEventService } from './services/operational-event.service';
import { SLAComplianceService } from './services/sla-compliance.service';
import { DecisionContextService } from './services/decision-context.service';
import { GovernanceReportService } from './services/governance-report.service';
import { AuditSearchService } from './services/audit-search.service';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    CacheModule.register({
      ttl: 300,
      max: 1000,
    }),
    UsersModule,
  ],
  controllers: [OperationalGovernanceController],
  providers: [
    OperationalEventService,
    SLAComplianceService,
    DecisionContextService,
    GovernanceReportService,
    AuditSearchService,
  ],
  exports: [
    OperationalEventService,
    SLAComplianceService,
    DecisionContextService,
    GovernanceReportService,
    AuditSearchService,
  ],
})
export class OperationalGovernanceModule {}
