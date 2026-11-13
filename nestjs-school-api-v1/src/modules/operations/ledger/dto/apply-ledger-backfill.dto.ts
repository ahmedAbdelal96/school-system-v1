import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum LedgerBackfillSourceType {
  FeeInvoice = 'FeeInvoice',
  FeePayment = 'FeePayment',
  FeeAdjustment = 'FeeAdjustment',
  FeePaymentReversal = 'FeePaymentReversal',
}

export class ApplyLedgerBackfillDto {
  @ApiProperty({ example: '2026-01-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  dateTo!: string;

  @ApiPropertyOptional({ description: 'Student UUID' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Invoice UUID' })
  @IsOptional()
  @IsUUID()
  invoiceId?: string;

  @ApiPropertyOptional({
    enum: LedgerBackfillSourceType,
    isArray: true,
    description: 'Filter the source types to backfill',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsEnum(LedgerBackfillSourceType, { each: true })
  sourceTypes?: LedgerBackfillSourceType[];

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(1000)
  maxRecords?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }) => value !== false && value !== 'false')
  @IsBoolean()
  dryRunFirst?: boolean;
}
