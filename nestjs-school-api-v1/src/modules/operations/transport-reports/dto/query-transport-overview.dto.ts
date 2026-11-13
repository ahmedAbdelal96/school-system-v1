import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum TransportOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum TransportIssueSortBy {
  Severity = 'severity',
  IssueType = 'issueType',
  EntityName = 'entityName',
  metricValue = 'metricValue',
}

export enum TransportIssueSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export enum TransportIssueSeverityFilter {
  Warning = 'warning',
  Critical = 'critical',
}

export class QueryTransportOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Filter by route id' })
  @IsOptional()
  @IsUUID()
  routeId?: string;

  @ApiPropertyOptional({ description: 'Filter by bus id' })
  @IsOptional()
  @IsUUID()
  busId?: string;

  @ApiPropertyOptional({ description: 'Operational status filter (active/inactive/maintenance)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ enum: TransportIssueSeverityFilter })
  @IsOptional()
  @IsEnum(TransportIssueSeverityFilter)
  severity?: TransportIssueSeverityFilter;

  @ApiPropertyOptional({ description: 'Issue type filter for operational lists' })
  @IsOptional()
  @IsString()
  issueType?: string;

  @ApiPropertyOptional({ description: 'Restrict rows to actionable only', default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  actionableOnly?: boolean = false;

  @ApiPropertyOptional({ description: 'Capacity stress threshold (%)', default: 90 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(300)
  capacityStressThreshold?: number = 90;

  @ApiPropertyOptional({ description: 'Late rate threshold (%)', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  lateRateThreshold?: number = 20;

  @ApiPropertyOptional({
    enum: TransportOverviewTimeGrain,
    default: TransportOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(TransportOverviewTimeGrain)
  timeGrain?: TransportOverviewTimeGrain = TransportOverviewTimeGrain.Day;

  @ApiPropertyOptional({
    enum: TransportIssueSortBy,
    default: TransportIssueSortBy.Severity,
  })
  @IsOptional()
  @IsEnum(TransportIssueSortBy)
  sortBy?: TransportIssueSortBy = TransportIssueSortBy.Severity;

  @ApiPropertyOptional({
    enum: TransportIssueSortOrder,
    default: TransportIssueSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(TransportIssueSortOrder)
  sortOrder?: TransportIssueSortOrder = TransportIssueSortOrder.Desc;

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
