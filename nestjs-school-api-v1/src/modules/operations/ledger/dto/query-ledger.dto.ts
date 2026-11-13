import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { LedgerJournalStatus } from '@prisma/client';

export class QueryLedgerDto {
  @ApiPropertyOptional({ description: 'Explicit school context for company-level operators' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: 'Ledger account UUID' })
  @IsOptional()
  @IsUUID()
  accountId?: string;

  @ApiPropertyOptional({ description: 'Financial period UUID' })
  @IsOptional()
  @IsUUID()
  financialPeriodId?: string;

  @ApiPropertyOptional({ description: 'Student UUID' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Source type', example: 'FeeInvoice' })
  @IsOptional()
  @IsString()
  sourceType?: string;

  @ApiPropertyOptional({ description: 'Source identifier', example: 'invoice-uuid-or-reference' })
  @IsOptional()
  @IsString()
  sourceId?: string;

  @ApiPropertyOptional({ description: 'Invoice UUID for backfill and student statement filters' })
  @IsOptional()
  @IsUUID()
  invoiceId?: string;

  @ApiPropertyOptional({ enum: LedgerJournalStatus })
  @IsOptional()
  @IsEnum(LedgerJournalStatus)
  status?: LedgerJournalStatus;

  @ApiPropertyOptional({ description: 'Include dry-run detail rows' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  includeDetails?: boolean;
}
