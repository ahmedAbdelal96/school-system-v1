import { Module } from '@nestjs/common';
import { AcademicTermsService } from './services/academic-terms.service';
import { AcademicTermsController } from './academic-terms.controller';
import { AcademicTermRepository } from './repositories/academic-term.repository';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { AcademicYearsModule } from '../academic-years/academic-years.module';

@Module({
  imports: [PrismaModule, CountersModule, AcademicYearsModule],
  controllers: [AcademicTermsController],
  providers: [AcademicTermsService, AcademicTermRepository],
  exports: [AcademicTermsService],
})
export class AcademicTermsModule {}
