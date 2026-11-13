import { ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ExamOverviewStatusFilter, ExamOverviewTimeGrain } from './query-school-exam-overview.dto';

export enum StudentExamHistorySortBy {
  ExamDate = 'examDate',
  Score = 'score',
  Status = 'status',
  ExamType = 'examType',
}

export enum StudentExamHistorySortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryStudentExamReportDto {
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
    enum: ExamOverviewTimeGrain,
    default: ExamOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(ExamOverviewTimeGrain)
  timeGrain?: ExamOverviewTimeGrain = ExamOverviewTimeGrain.Day;

  @ApiPropertyOptional({ default: 80, description: 'Alert threshold for pass rate' })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  threshold?: number = 80;

  @ApiPropertyOptional({
    enum: StudentExamHistorySortBy,
    default: StudentExamHistorySortBy.ExamDate,
  })
  @IsOptional()
  @IsEnum(StudentExamHistorySortBy)
  sortBy?: StudentExamHistorySortBy = StudentExamHistorySortBy.ExamDate;

  @ApiPropertyOptional({
    enum: StudentExamHistorySortOrder,
    default: StudentExamHistorySortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(StudentExamHistorySortOrder)
  sortOrder?: StudentExamHistorySortOrder = StudentExamHistorySortOrder.Desc;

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
