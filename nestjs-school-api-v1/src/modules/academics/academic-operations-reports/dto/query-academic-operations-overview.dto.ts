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

export enum AcademicOperationsOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum AcademicOperationsDetailsSortBy {
  GapType = 'gapType',
  EntityName = 'entityName',
  Severity = 'severity',
  GradeLevelName = 'gradeLevelName',
}

export enum AcademicOperationsDetailsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryAcademicOperationsOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Academic year filter' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Academic term filter' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({ description: 'Grade level filter' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional({ description: 'Class filter' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Subject filter' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Teacher filter' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Timetable status filter' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    enum: AcademicOperationsOverviewTimeGrain,
    default: AcademicOperationsOverviewTimeGrain.Week,
  })
  @IsOptional()
  @IsEnum(AcademicOperationsOverviewTimeGrain)
  timeGrain?: AcademicOperationsOverviewTimeGrain = AcademicOperationsOverviewTimeGrain.Week;

  @ApiPropertyOptional({
    enum: AcademicOperationsDetailsSortBy,
    default: AcademicOperationsDetailsSortBy.Severity,
  })
  @IsOptional()
  @IsEnum(AcademicOperationsDetailsSortBy)
  sortBy?: AcademicOperationsDetailsSortBy = AcademicOperationsDetailsSortBy.Severity;

  @ApiPropertyOptional({
    enum: AcademicOperationsDetailsSortOrder,
    default: AcademicOperationsDetailsSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(AcademicOperationsDetailsSortOrder)
  sortOrder?: AcademicOperationsDetailsSortOrder = AcademicOperationsDetailsSortOrder.Desc;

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
