import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum HomeworkOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum HomeworkOverviewStatusFilter {
  Active = 'active',
  Overdue = 'overdue',
  Closed = 'closed',
}

export enum HomeworkAssignmentsSortBy {
  DueDate = 'dueDate',
  CreatedAt = 'createdAt',
  Title = 'title',
  CompletionRate = 'completionRate',
  GradingRate = 'gradingRate',
  SubmittedCount = 'submittedCount',
  PendingSubmissionCount = 'pendingSubmissionCount',
  PendingGradingCount = 'pendingGradingCount',
  LateSubmissions = 'lateSubmissions',
}

export enum HomeworkAssignmentsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryHomeworkOverviewDto {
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

  @ApiPropertyOptional({
    enum: HomeworkOverviewStatusFilter,
    description: 'Derived homework status filter',
  })
  @IsOptional()
  @IsEnum(HomeworkOverviewStatusFilter)
  status?: HomeworkOverviewStatusFilter;

  @ApiPropertyOptional({
    enum: HomeworkOverviewTimeGrain,
    default: HomeworkOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(HomeworkOverviewTimeGrain)
  timeGrain?: HomeworkOverviewTimeGrain = HomeworkOverviewTimeGrain.Day;

  @ApiPropertyOptional({
    enum: HomeworkAssignmentsSortBy,
    default: HomeworkAssignmentsSortBy.DueDate,
  })
  @IsOptional()
  @IsEnum(HomeworkAssignmentsSortBy)
  sortBy?: HomeworkAssignmentsSortBy = HomeworkAssignmentsSortBy.DueDate;

  @ApiPropertyOptional({
    enum: HomeworkAssignmentsSortOrder,
    default: HomeworkAssignmentsSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(HomeworkAssignmentsSortOrder)
  sortOrder?: HomeworkAssignmentsSortOrder = HomeworkAssignmentsSortOrder.Desc;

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
