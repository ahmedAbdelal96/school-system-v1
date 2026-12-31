import { LedgerAccountType, LedgerNormalBalance } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Type } from 'class-transformer';

export class CreateLedgerAccountDto {
  @IsString()
  @Length(1, 50)
  code!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  nameAr?: string;

  @IsEnum(LedgerAccountType)
  type!: LedgerAccountType;

  @IsEnum(LedgerNormalBalance)
  normalBalance!: LedgerNormalBalance;

  @IsOptional()
  @IsUUID()
  parentAccountId?: string;
}

export class UpdateLedgerAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  nameAr?: string;

  @IsOptional()
  @IsUUID()
  parentAccountId?: string | null;
}

export class SetLedgerAccountActiveDto {
  @IsBoolean()
  isActive!: boolean;
}

export class QueryLedgerAccountsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(LedgerAccountType)
  type?: LedgerAccountType;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isActive?: boolean;
}

export class CreateFinancialPeriodDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}

export class UpsertFinanceMappingDto {
  @IsString()
  @MinLength(1)
  mappingKey!: string;

  @IsUUID()
  accountId!: string;
}

export class ManualJournalLineDto {
  @IsUUID()
  accountId!: string;

  @IsEnum(['DEBIT', 'CREDIT'])
  direction!: 'DEBIT' | 'CREDIT';

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount!: number;

  @IsOptional()
  @IsString()
  memo?: string;
}

export class CreateManualJournalDto {
  @IsDateString()
  journalDate!: string;

  @IsString()
  @MinLength(2)
  description!: string;

  @IsString()
  @Length(8, 120)
  idempotencyKey!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManualJournalLineDto)
  lines!: ManualJournalLineDto[];
}

export class CreateOpeningBalanceDto {
  @IsDateString()
  journalDate!: string;

  @IsString()
  @MinLength(2)
  description!: string;

  @IsString()
  @Length(8, 120)
  idempotencyKey!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManualJournalLineDto)
  lines!: ManualJournalLineDto[];
}

export class QueryFinanceCurrencyResolutionDto {
  @ApiPropertyOptional({ description: 'Explicit school context for company-level operators' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeDetails?: boolean;
}

export class ResolveFinanceCurrencyDto {
  @IsString()
  @Length(1, 50)
  entityType!: string;

  @IsUUID()
  entityId!: string;

  @IsString()
  @Length(3, 3)
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  resolvedCurrency!: string;

  @IsString()
  @MinLength(5)
  reason!: string;
}

export class ApplyReconciliationSafeDto {
  @IsBoolean()
  confirm!: boolean;
}
