import { Module } from '@nestjs/common';
import { AcademicTermsService } from './services/academic-terms.service';
import { AcademicTermsController } from './academic-terms.controller';
import { AcademicTermRepository } from './repositories/academic-term.repository';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { CountersModule } from '../../platform/counters/counters.module';

@Module({
  imports: [PrismaModule, CountersModule],
  controllers: [AcademicTermsController],
  providers: [AcademicTermsService, AcademicTermRepository],
  exports: [AcademicTermsService],
})
export class AcademicTermsModule {}
