import { ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum ExamOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum ExamOverviewStatusFilter {
  Upcoming = 'UPCOMING',
  Completed = 'COMPLETED',
}

export class QuerySchoolExamOverviewDto {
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
    enum: ExamOverviewTimeGrain,
    default: ExamOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(ExamOverviewTimeGrain)
  timeGrain?: ExamOverviewTimeGrain = ExamOverviewTimeGrain.Day;

  @ApiPropertyOptional({
    description: 'Readiness threshold used by alert logic',
    default: 80,
  })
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
