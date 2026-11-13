import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LedgerModule } from '../../operations/ledger/ledger.module';
import { AuditLogsModule } from '../../platform/audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PartnerManagementController } from './partner-management.controller';
import { PartnerManagementService } from './partner-management.service';
import { PartnerSelfController } from './partner-self.controller';
import { PartnerSelfService } from './partner-self.service';

@Module({
  imports: [PrismaModule, LedgerModule, AuditLogsModule, NotificationsModule],
  controllers: [PartnerSelfController, PartnerManagementController],
  providers: [PartnerManagementService, PartnerSelfService],
  exports: [PartnerManagementService],
})
export class PartnerManagementModule {}
