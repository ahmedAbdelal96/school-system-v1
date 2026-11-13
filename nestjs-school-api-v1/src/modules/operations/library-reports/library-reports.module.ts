import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { LibraryReportsController } from './library-reports.controller';
import { LibraryReportsService } from './library-reports.service';

@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [LibraryReportsController],
  providers: [LibraryReportsService],
  exports: [LibraryReportsService],
})
export class LibraryReportsModule {}
