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

export enum MedicalOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum MedicalConditionTypeFilter {
  Incident = 'incident',
  Chronic = 'chronic',
  Medication = 'medication',
  General = 'general',
}

export enum MedicalDetailsSortBy {
  Date = 'date',
  AlertLevel = 'alertLevel',
  VisitsInWindow = 'visitsInWindow',
  ConditionType = 'conditionType',
}

export enum MedicalDetailsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export enum MedicalAlertLevelFilter {
  Info = 'info',
  Warning = 'warning',
  Critical = 'critical',
}

export class QueryMedicalOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Grade level filter' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional({ description: 'Class filter' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ enum: MedicalConditionTypeFilter })
  @IsOptional()
  @IsEnum(MedicalConditionTypeFilter)
  conditionType?: MedicalConditionTypeFilter;

  @ApiPropertyOptional({ enum: MedicalAlertLevelFilter })
  @IsOptional()
  @IsEnum(MedicalAlertLevelFilter)
  alertLevel?: MedicalAlertLevelFilter;

  @ApiPropertyOptional({ description: 'Student filter for operational detail views' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Doctor name text filter' })
  @IsOptional()
  @IsString()
  doctorName?: string;

  @ApiPropertyOptional({ description: 'Restrict rows to actionable only', default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  actionableOnly?: boolean = false;

  @ApiPropertyOptional({
    description: 'Recurring threshold by visits in selected date window',
    default: 3,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(20)
  recurrenceMinVisits?: number = 3;

  @ApiPropertyOptional({ enum: MedicalOverviewTimeGrain, default: MedicalOverviewTimeGrain.Day })
  @IsOptional()
  @IsEnum(MedicalOverviewTimeGrain)
  timeGrain?: MedicalOverviewTimeGrain = MedicalOverviewTimeGrain.Day;

  @ApiPropertyOptional({ enum: MedicalDetailsSortBy, default: MedicalDetailsSortBy.Date })
  @IsOptional()
  @IsEnum(MedicalDetailsSortBy)
  sortBy?: MedicalDetailsSortBy = MedicalDetailsSortBy.Date;

  @ApiPropertyOptional({ enum: MedicalDetailsSortOrder, default: MedicalDetailsSortOrder.Desc })
  @IsOptional()
  @IsEnum(MedicalDetailsSortOrder)
  sortOrder?: MedicalDetailsSortOrder = MedicalDetailsSortOrder.Desc;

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
