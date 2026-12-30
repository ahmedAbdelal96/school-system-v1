import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LedgerModule } from '../ledger/ledger.module';
import { FinanceOperationsController } from './finance-operations.controller';
import { FinanceOperationsService } from './finance-operations.service';

@Module({
  imports: [PrismaModule, LedgerModule],
  controllers: [FinanceOperationsController],
  providers: [FinanceOperationsService],
  exports: [FinanceOperationsService],
})
export class FinanceOperationsModule {}
