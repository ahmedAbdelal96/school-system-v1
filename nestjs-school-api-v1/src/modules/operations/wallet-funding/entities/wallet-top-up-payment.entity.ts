import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WalletTopUpPaymentEntity {
  @ApiProperty()
  intentId!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  provider!: string;

  @ApiPropertyOptional({ nullable: true })
  providerOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  checkoutUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  expiresAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerReference?: string | null;
}
