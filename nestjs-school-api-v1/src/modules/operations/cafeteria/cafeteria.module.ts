import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { DevicesModule } from '../devices/devices.module';
import { NfcModule } from '../nfc/nfc.module';
import { WalletModule } from '../wallet/wallet.module';
import { CafeteriaController } from './cafeteria.controller';
import { CafeteriaService } from './cafeteria.service';

@Module({
  imports: [PrismaModule, WalletModule, DevicesModule, NfcModule],
  controllers: [CafeteriaController],
  providers: [CafeteriaService],
  exports: [CafeteriaService],
})
export class CafeteriaModule {}
