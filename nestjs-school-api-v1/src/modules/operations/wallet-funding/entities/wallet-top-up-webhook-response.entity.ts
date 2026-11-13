import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WalletTopUpWebhookResponseEntity {
  @ApiProperty()
  intentId!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  provider?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerTransactionId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  walletTransactionId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  webhookLogId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  message?: string | null;
}
