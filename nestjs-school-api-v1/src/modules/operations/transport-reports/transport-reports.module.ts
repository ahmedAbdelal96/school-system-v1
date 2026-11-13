import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { TransportReportsController } from './transport-reports.controller';
import { TransportReportsService } from './transport-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [TransportReportsController],
  providers: [TransportReportsService],
  exports: [TransportReportsService],
})
export class TransportReportsModule {}
