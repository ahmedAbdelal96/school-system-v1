import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { AcademicCalendarController } from './academic-calendar.controller';
import { AcademicCalendarRepository } from './repositories';
import {
  AcademicCalendarService,
  AcademicCalendarQueryService,
  AcademicCalendarValidationService,
} from './services';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    CacheModule.register({
      ttl: 300000, // 5 minutes default
      max: 100,
    }),
    CountersModule,
  ],
  controllers: [AcademicCalendarController],
  providers: [
    AcademicCalendarRepository,
    AcademicCalendarService,
    AcademicCalendarQueryService,
    AcademicCalendarValidationService,
  ],
  exports: [AcademicCalendarService, AcademicCalendarQueryService, AcademicCalendarRepository],
})
export class AcademicCalendarModule {}
