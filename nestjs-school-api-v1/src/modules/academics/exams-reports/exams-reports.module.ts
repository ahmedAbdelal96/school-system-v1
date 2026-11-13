import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { ExamsReportsController } from './exams-reports.controller';
import { ExamsReportsService } from './exams-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [ExamsReportsController],
  providers: [ExamsReportsService],
  exports: [ExamsReportsService],
})
export class ExamsReportsModule {}
