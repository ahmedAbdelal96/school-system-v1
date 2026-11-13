import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBooleanString, IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { GatewayProvider, GatewayTransactionStatus, GatewayWebhookStatus, WalletTopUpIntentStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class AdminListWalletTopUpIntentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: WalletTopUpIntentStatus })
  @IsOptional()
  @IsEnum(WalletTopUpIntentStatus)
  status?: WalletTopUpIntentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  parentUserId?: string;

  @ApiPropertyOptional({ enum: GatewayProvider })
  @IsOptional()
  @IsEnum(GatewayProvider)
  provider?: GatewayProvider;

  @ApiPropertyOptional({ example: '2026-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-01-31T23:59:59.999Z' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

export class AdminListWalletGatewayTransactionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: GatewayTransactionStatus })
  @IsOptional()
  @IsEnum(GatewayTransactionStatus)
  status?: GatewayTransactionStatus;

  @ApiPropertyOptional({ enum: GatewayProvider })
  @IsOptional()
  @IsEnum(GatewayProvider)
  provider?: GatewayProvider;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  providerTransactionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  providerOrderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  walletTopUpIntentId?: string;

  @ApiPropertyOptional({ example: '2026-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-01-31T23:59:59.999Z' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

export class AdminListWalletWebhookLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: GatewayWebhookStatus })
  @IsOptional()
  @IsEnum(GatewayWebhookStatus)
  status?: GatewayWebhookStatus;

  @ApiPropertyOptional({ enum: GatewayProvider })
  @IsOptional()
  @IsEnum(GatewayProvider)
  provider?: GatewayProvider;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  externalEventId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBooleanString()
  signatureValid?: string;

  @ApiPropertyOptional({ example: '2026-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-01-31T23:59:59.999Z' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}
