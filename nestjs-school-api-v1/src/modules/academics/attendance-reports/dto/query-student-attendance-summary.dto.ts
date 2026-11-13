import { ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType, AttendanceStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AttendanceOverviewTimeGrain } from './query-school-attendance-overview.dto';
import { ReportSortOrder } from './query-class-attendance-summary.dto';

export enum StudentAttendanceHistorySortBy {
  RecordDate = 'recordDate',
  Status = 'status',
  ContextType = 'contextType',
}

export class QueryStudentAttendanceSummaryDto {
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

  @ApiPropertyOptional({ description: 'Class filter for student class-session records' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Subject filter for class-session records' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Teacher filter for class-session records' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Timetable filter for class-session records' })
  @IsOptional()
  @IsUUID()
  timetableId?: string;

  @ApiPropertyOptional({ enum: AttendanceContextType, description: 'Academic attendance context' })
  @IsOptional()
  @IsEnum(AttendanceContextType)
  contextType?: AttendanceContextType;

  @ApiPropertyOptional({
    enum: AttendanceOverviewTimeGrain,
    default: AttendanceOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(AttendanceOverviewTimeGrain)
  timeGrain?: AttendanceOverviewTimeGrain = AttendanceOverviewTimeGrain.Day;

  @ApiPropertyOptional({ description: 'Attendance threshold used by alert logic', default: 90 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  threshold?: number = 90;

  @ApiPropertyOptional({ description: 'Start date', example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ description: 'End date', example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;
}

export class QueryStudentAttendanceHistoryDto extends QueryStudentAttendanceSummaryDto {
  @ApiPropertyOptional({ enum: AttendanceStatus, description: 'Optional history status filter' })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  attendanceStatus?: AttendanceStatus;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    enum: StudentAttendanceHistorySortBy,
    default: StudentAttendanceHistorySortBy.RecordDate,
  })
  @IsOptional()
  @IsEnum(StudentAttendanceHistorySortBy)
  sortBy?: StudentAttendanceHistorySortBy = StudentAttendanceHistorySortBy.RecordDate;

  @ApiPropertyOptional({ enum: ReportSortOrder, default: ReportSortOrder.Desc })
  @IsOptional()
  @IsEnum(ReportSortOrder)
  sortOrder?: ReportSortOrder = ReportSortOrder.Desc;
}
