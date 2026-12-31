import { forwardRef, Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { LedgerModule } from '../ledger/ledger.module';
import { FeesFinanceController } from './fees-finance.controller';
import { FeesFinanceService } from './fees-finance.service';
import { SiblingPolicyService } from './services/sibling-policy.service';
import { DigitalTuitionCheckoutService } from './services/digital-tuition-checkout.service';
import { PaymentPlanService } from './services/payment-plan.service';
import { PaymentChannelsService } from './services/payment-channels.service';
import { CollectionOverviewService } from './services/collection-overview.service';
import { AccountantDeskService } from './services/accountant-desk.service';
import { StudentsModule } from '../../people/students/students.module';
import { WalletFundingModule } from '../wallet-funding/wallet-funding.module';
import { PrintingModule } from '../../platform/printing/printing.module';

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    LedgerModule,
    WalletFundingModule,
    PrintingModule,
    forwardRef(() => StudentsModule),
  ],
  controllers: [FeesFinanceController],
  providers: [
    FeesFinanceService,
    SiblingPolicyService,
    DigitalTuitionCheckoutService,
    PaymentPlanService,
    PaymentChannelsService,
    CollectionOverviewService,
    AccountantDeskService,
  ],
  exports: [
    FeesFinanceService,
    SiblingPolicyService,
    DigitalTuitionCheckoutService,
    PaymentPlanService,
    PaymentChannelsService,
    CollectionOverviewService,
    AccountantDeskService,
  ],
})
export class FeesFinanceModule {}
