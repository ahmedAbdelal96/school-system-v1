import { Module } from '@nestjs/common';
import { AttendanceReportsService } from './attendance-reports.service';
import { AttendanceReportsController } from './attendance-reports.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [AttendanceReportsController],
  providers: [AttendanceReportsService],
  exports: [AttendanceReportsService],
})
export class AttendanceReportsModule {}
