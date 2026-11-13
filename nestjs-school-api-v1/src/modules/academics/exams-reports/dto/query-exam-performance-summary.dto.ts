import { ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ExamOverviewStatusFilter } from './query-school-exam-overview.dto';

export enum ExamPerformanceSortBy {
  PassRate = 'passRate',
  AverageScore = 'averageScore',
  ResultCompletenessRate = 'resultCompletenessRate',
  TotalResults = 'totalResults',
  TotalExams = 'totalExams',
}

export enum ExamPerformanceSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryExamPerformanceSummaryDto {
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

  @ApiPropertyOptional({ description: 'Class filter' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Grade level filter' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional({ description: 'Subject filter' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ enum: ExamType, description: 'Exam type filter' })
  @IsOptional()
  @IsEnum(ExamType)
  examType?: ExamType;

  @ApiPropertyOptional({
    enum: ExamOverviewStatusFilter,
    description: 'Derived exam schedule status filter',
  })
  @IsOptional()
  @IsEnum(ExamOverviewStatusFilter)
  status?: ExamOverviewStatusFilter;

  @ApiPropertyOptional({
    enum: ExamPerformanceSortBy,
    default: ExamPerformanceSortBy.PassRate,
  })
  @IsOptional()
  @IsEnum(ExamPerformanceSortBy)
  sortBy?: ExamPerformanceSortBy = ExamPerformanceSortBy.PassRate;

  @ApiPropertyOptional({
    enum: ExamPerformanceSortOrder,
    default: ExamPerformanceSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(ExamPerformanceSortOrder)
  sortOrder?: ExamPerformanceSortOrder = ExamPerformanceSortOrder.Desc;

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

  @ApiPropertyOptional({ default: 80, description: 'Alert threshold for pass rate' })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  threshold?: number = 80;

  @ApiPropertyOptional({
    description: 'Start date (required)',
    example: '2026-03-01',
  })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({
    description: 'End date (required)',
    example: '2026-03-31',
  })
  @IsDateString()
  dateTo!: string;
}
