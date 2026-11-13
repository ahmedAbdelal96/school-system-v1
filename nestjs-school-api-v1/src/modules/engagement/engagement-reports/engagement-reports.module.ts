import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { EngagementReportsController } from './engagement-reports.controller';
import { EngagementReportsService } from './engagement-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [EngagementReportsController],
  providers: [EngagementReportsService],
  exports: [EngagementReportsService],
})
export class EngagementReportsModule {}
