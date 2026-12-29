import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WalletTopUpIntentEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewNote?: string | null;

  @ApiProperty()
  parentUserId!: string;

  @ApiProperty()
  amount!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  provider?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerPaymentKey?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerReference?: string | null;

  @ApiPropertyOptional({ nullable: true })
  checkoutUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  idempotencyKey?: string | null;

  @ApiPropertyOptional({ nullable: true })
  metadata?: unknown;

  @ApiPropertyOptional({ nullable: true })
  expiresAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  confirmedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  failedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  cancelledAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  createdAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt?: string | null;
}
