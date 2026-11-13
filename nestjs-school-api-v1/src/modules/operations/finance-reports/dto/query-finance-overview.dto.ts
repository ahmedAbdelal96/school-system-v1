import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum FinanceTrendTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum FinanceSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export enum FinanceSeverity {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical',
}

export enum FinanceAgingBucket {
  Current = 'current',
  Days1To30 = '1_30',
  Days31To60 = '31_60',
  Days61To90 = '61_90',
  Days90Plus = '90_plus',
}

export class QueryFinanceOverviewDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  feeType?: string;

  @ApiPropertyOptional({ enum: FinanceSeverity })
  @IsOptional()
  @IsEnum(FinanceSeverity)
  severity?: FinanceSeverity;

  @ApiPropertyOptional({ enum: FinanceAgingBucket })
  @IsOptional()
  @IsEnum(FinanceAgingBucket)
  ageBucket?: FinanceAgingBucket;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cashierUserId?: string;

  @ApiPropertyOptional({ enum: FinanceTrendTimeGrain, default: FinanceTrendTimeGrain.Day })
  @IsOptional()
  @IsEnum(FinanceTrendTimeGrain)
  timeGrain?: FinanceTrendTimeGrain = FinanceTrendTimeGrain.Day;

  @ApiPropertyOptional({ enum: FinanceSortOrder, default: FinanceSortOrder.Desc })
  @IsOptional()
  @IsEnum(FinanceSortOrder)
  sortOrder?: FinanceSortOrder = FinanceSortOrder.Desc;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;
}
