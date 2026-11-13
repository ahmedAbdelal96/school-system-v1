import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { HomeworkReportsController } from './homework-reports.controller';
import { HomeworkReportsService } from './homework-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [HomeworkReportsController],
  providers: [HomeworkReportsService],
  exports: [HomeworkReportsService],
})
export class HomeworkReportsModule {}
