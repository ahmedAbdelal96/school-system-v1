import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { AcademicOperationsReportsController } from './academic-operations-reports.controller';
import { AcademicOperationsReportsService } from './academic-operations-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [AcademicOperationsReportsController],
  providers: [AcademicOperationsReportsService],
  exports: [AcademicOperationsReportsService],
})
export class AcademicOperationsReportsModule {}
