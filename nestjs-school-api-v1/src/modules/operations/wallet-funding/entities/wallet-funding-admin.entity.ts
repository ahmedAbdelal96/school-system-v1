import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WalletTopUpIntentEntity } from './wallet-top-up-intent.entity';
import {
  WalletFundingReconciliationMismatchCountEntity,
  WalletFundingReconciliationSummaryEntity,
} from '../dto/admin-wallet-funding-summary.dto';

export class WalletGatewayTransactionAdminEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  walletTopUpIntentId!: string;

  @ApiPropertyOptional({ nullable: true })
  provider?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerTransactionId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerEventId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  providerReference?: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  amount!: string;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ nullable: true })
  signatureValid?: boolean | null;

  @ApiPropertyOptional({ nullable: true })
  verifiedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  settledAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  errorReason?: string | null;

  @ApiPropertyOptional({ nullable: true })
  createdAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt?: string | null;
}

export class WalletWebhookLogAdminEntity {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ nullable: true })
  schoolId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  walletTopUpIntentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  provider?: string | null;

  @ApiProperty()
  eventType!: string;

  @ApiPropertyOptional({ nullable: true })
  externalEventId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  signatureValid?: boolean | null;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  errorReason?: string | null;

  @ApiProperty()
  receivedAt!: string;

  @ApiPropertyOptional({ nullable: true })
  processedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  createdAt?: string | null;
}

export class WalletFundingTopUpIntentPageEntity {
  @ApiProperty({ type: [WalletTopUpIntentEntity] })
  items!: WalletTopUpIntentEntity[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}

export class WalletFundingGatewayTransactionPageEntity {
  @ApiProperty({ type: [WalletGatewayTransactionAdminEntity] })
  items!: WalletGatewayTransactionAdminEntity[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}

export class WalletFundingWebhookLogPageEntity {
  @ApiProperty({ type: [WalletWebhookLogAdminEntity] })
  items!: WalletWebhookLogAdminEntity[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}

export {
  WalletFundingReconciliationMismatchCountEntity,
  WalletFundingReconciliationSummaryEntity,
};
