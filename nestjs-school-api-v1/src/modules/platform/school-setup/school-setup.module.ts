import { Module } from '@nestjs/common';
import { SchoolSetupController } from './school-setup.controller';
import { SchoolSetupService } from './school-setup.service';
import { CountryTemplatesController } from './country-templates.controller';
import { CountryTemplatesService } from './country-templates.service';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LedgerModule } from '../../operations/ledger/ledger.module';
import { AcademicYearsModule } from '../../academics/academic-years/academic-years.module';

@Module({
  imports: [PrismaModule, LedgerModule, AcademicYearsModule],
  controllers: [SchoolSetupController, CountryTemplatesController],
  providers: [SchoolSetupService, CountryTemplatesService],
})
export class SchoolSetupModule {}
