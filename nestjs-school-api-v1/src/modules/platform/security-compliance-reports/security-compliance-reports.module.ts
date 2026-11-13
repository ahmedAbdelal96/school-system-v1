import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { SecurityComplianceReportsController } from './security-compliance-reports.controller';
import { SecurityComplianceReportsService } from './security-compliance-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [SecurityComplianceReportsController],
  providers: [SecurityComplianceReportsService],
  exports: [SecurityComplianceReportsService],
})
export class SecurityComplianceReportsModule {}
