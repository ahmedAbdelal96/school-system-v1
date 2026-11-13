import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../../database/prisma/prisma.module';
import { WalletModule } from '../../../operations/wallet/wallet.module';
import { CountersModule } from '../../../platform/counters/counters.module';
import { StudentAdmissionController } from './student-admission.controller';
import { StudentAdmissionService } from './student-admission.service';

@Module({
  imports: [PrismaModule, WalletModule, CountersModule],
  controllers: [StudentAdmissionController],
  providers: [StudentAdmissionService],
  exports: [StudentAdmissionService],
})
export class StudentAdmissionModule {}
