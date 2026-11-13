import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum SecurityComplianceTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum SecurityComplianceDetailsSortBy {
  CreatedAt = 'createdAt',
  Severity = 'severity',
  Category = 'category',
  ItemType = 'itemType',
}

export enum SecurityComplianceDetailsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export enum SecurityComplianceLevelFilter {
  Info = 'info',
  Warning = 'warning',
  Critical = 'critical',
}

export class QuerySecurityComplianceOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    enum: SecurityComplianceTimeGrain,
    default: SecurityComplianceTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(SecurityComplianceTimeGrain)
  timeGrain?: SecurityComplianceTimeGrain = SecurityComplianceTimeGrain.Day;

  @ApiPropertyOptional({
    enum: SecurityComplianceDetailsSortBy,
    default: SecurityComplianceDetailsSortBy.CreatedAt,
  })
  @IsOptional()
  @IsEnum(SecurityComplianceDetailsSortBy)
  sortBy?: SecurityComplianceDetailsSortBy = SecurityComplianceDetailsSortBy.CreatedAt;

  @ApiPropertyOptional({
    enum: SecurityComplianceDetailsSortOrder,
    default: SecurityComplianceDetailsSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(SecurityComplianceDetailsSortOrder)
  sortOrder?: SecurityComplianceDetailsSortOrder = SecurityComplianceDetailsSortOrder.Desc;

  @ApiPropertyOptional({ enum: SecurityComplianceLevelFilter })
  @IsOptional()
  @IsEnum(SecurityComplianceLevelFilter)
  level?: SecurityComplianceLevelFilter;

  @ApiPropertyOptional({ description: 'Actor filter' })
  @IsOptional()
  @IsString()
  actor?: string;

  @ApiPropertyOptional({ description: 'Source IP filter' })
  @IsOptional()
  @IsString()
  sourceIp?: string;

  @ApiPropertyOptional({ description: 'Category filter' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Item type filter' })
  @IsOptional()
  @IsString()
  itemType?: string;

  @ApiPropertyOptional({ description: 'Action filter' })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({ description: 'Entity/resource type filter' })
  @IsOptional()
  @IsString()
  entity?: string;

  @ApiPropertyOptional({ description: 'Only actionable items', default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  actionableOnly?: boolean = false;

  @ApiPropertyOptional({ description: 'Recurrence threshold', default: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(50)
  recurrenceThreshold?: number = 3;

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

  @ApiPropertyOptional({ description: 'Start date (required)', example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ description: 'End date (required)', example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;
}
