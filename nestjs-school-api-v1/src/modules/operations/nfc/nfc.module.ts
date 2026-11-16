import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { AttendanceModule } from '../../academics/attendance/attendance.module';
import { NfcIdentityController } from './nfc-identity.controller';
import { NfcController } from './nfc.controller';
import { NfcScansBatchController } from './nfc-scans-batch.controller';
import { NfcScansController } from './nfc-scans.controller';
import { NfcService } from './nfc.service';

@Module({
  imports: [PrismaModule, AttendanceModule],
  controllers: [NfcIdentityController, NfcController, NfcScansController, NfcScansBatchController],
  providers: [NfcService],
  exports: [NfcService],
})
export class NfcModule {}
