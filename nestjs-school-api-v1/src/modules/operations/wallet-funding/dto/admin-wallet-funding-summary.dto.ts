import { ApiProperty } from '@nestjs/swagger';

export class WalletFundingReconciliationMismatchCountEntity {
  @ApiProperty()
  confirmedIntentWithoutWalletTransaction!: number;

  @ApiProperty()
  gatewayTransactionWithoutIntent!: number;

  @ApiProperty()
  processedWebhookWithoutGatewayTransaction!: number;
}

export class WalletFundingReconciliationSummaryEntity {
  @ApiProperty()
  pendingIntentCount!: number;

  @ApiProperty()
  awaitingPaymentCount!: number;

  @ApiProperty()
  confirmedIntentCount!: number;

  @ApiProperty()
  failedIntentCount!: number;

  @ApiProperty()
  webhookFailedCount!: number;

  @ApiProperty()
  gatewayTransactionFailedCount!: number;

  @ApiProperty()
  totalConfirmedAmount!: string;

  @ApiProperty()
  totalPendingAmount!: string;

  @ApiProperty({ type: WalletFundingReconciliationMismatchCountEntity })
  mismatchCount!: WalletFundingReconciliationMismatchCountEntity;
}
