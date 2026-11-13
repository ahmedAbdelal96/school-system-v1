import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { AuditLogsModule } from '../../platform/audit-logs/audit-logs.module';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { OperationalRequestsController } from './operational-requests.controller';
import { OperationalRequestsService } from './operational-requests.service';

@Module({
  imports: [PrismaModule, AuditLogsModule, NotificationsModule],
  controllers: [OperationalRequestsController],
  providers: [OperationalRequestsService],
  exports: [OperationalRequestsService],
})
export class OperationalRequestsModule {}
