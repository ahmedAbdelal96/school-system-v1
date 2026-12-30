import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { WalletModule } from '../wallet/wallet.module';
import { WalletFundingAdminController } from './wallet-funding-admin.controller';
import { WalletFundingController } from './wallet-funding.controller';
import { WalletFundingWebhooksController } from './wallet-funding-webhooks.controller';
import { WalletFundingService } from './wallet-funding.service';
import { MoyasarService, PaymobService } from './providers';

@Module({
  imports: [PrismaModule, WalletModule],
  controllers: [WalletFundingController, WalletFundingAdminController, WalletFundingWebhooksController],
  providers: [WalletFundingService, PaymobService, MoyasarService],
  exports: [WalletFundingService, PaymobService, MoyasarService],
})
export class WalletFundingModule {}
