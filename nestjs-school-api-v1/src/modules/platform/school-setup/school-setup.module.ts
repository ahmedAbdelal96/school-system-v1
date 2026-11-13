import { Module } from '@nestjs/common';
import { SchoolSetupController } from './school-setup.controller';
import { SchoolSetupService } from './school-setup.service';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LedgerModule } from '../../operations/ledger/ledger.module';

@Module({
  imports: [PrismaModule, LedgerModule],
  controllers: [SchoolSetupController],
  providers: [SchoolSetupService],
})
export class SchoolSetupModule {}
