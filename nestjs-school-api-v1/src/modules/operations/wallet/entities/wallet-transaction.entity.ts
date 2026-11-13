import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, TransactionType } from '@prisma/client';

export class WalletTransactionEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  walletId!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty({ enum: TransactionType })
  transactionType!: TransactionType;

  @ApiPropertyOptional({ enum: PaymentMethod, nullable: true })
  paymentMethod?: PaymentMethod | null;

  @ApiPropertyOptional({ nullable: true })
  idempotencyKey?: string | null;

  @ApiPropertyOptional({ nullable: true })
  referenceType?: string | null;

  @ApiPropertyOptional({ nullable: true })
  referenceId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reversalOfTransactionId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  ledgerJournalId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  note?: string | null;

  @ApiPropertyOptional({ nullable: true })
  balanceBefore?: number | null;

  @ApiPropertyOptional({ nullable: true })
  balanceAfter?: number | null;

  @ApiPropertyOptional({ nullable: true })
  createdBy?: string | null;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
