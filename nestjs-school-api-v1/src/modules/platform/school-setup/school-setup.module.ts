import { Module } from '@nestjs/common';
import { SchoolSetupController } from './school-setup.controller';
import { SchoolSetupService } from './school-setup.service';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LedgerModule } from '../../operations/ledger/ledger.module';
import { AcademicYearsModule } from '../../academics/academic-years/academic-years.module';

@Module({
  imports: [PrismaModule, LedgerModule, AcademicYearsModule],
  controllers: [SchoolSetupController],
  providers: [SchoolSetupService],
})
export class SchoolSetupModule {}
