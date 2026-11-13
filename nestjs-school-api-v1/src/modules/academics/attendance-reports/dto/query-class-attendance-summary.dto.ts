import { ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType, AttendanceStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AttendanceOverviewTimeGrain } from './query-school-attendance-overview.dto';

export enum ClassAttendanceStudentSortBy {
  AttendanceRate = 'attendanceRate',
  StudentName = 'studentName',
  AbsentCount = 'absentCount',
  LateCount = 'lateCount',
  TotalRecords = 'totalRecords',
  LastAttendanceDate = 'lastAttendanceDate',
}

export enum ReportSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryClassAttendanceSummaryDto {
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

  @ApiPropertyOptional({ description: 'Subject filter within the selected class' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Teacher filter within the selected class' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Timetable filter within the selected class' })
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

  @ApiPropertyOptional({
    description: 'Start date (required for class summary requests)',
    example: '2026-03-01',
  })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({
    description: 'End date (required for class summary requests)',
    example: '2026-03-31',
  })
  @IsDateString()
  dateTo!: string;
}

export class QueryClassAttendanceStudentsDto extends QueryClassAttendanceSummaryDto {
  @ApiPropertyOptional({
    enum: AttendanceStatus,
    description: 'Optional status filter for class student rows',
  })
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
    enum: ClassAttendanceStudentSortBy,
    default: ClassAttendanceStudentSortBy.AttendanceRate,
  })
  @IsOptional()
  @IsEnum(ClassAttendanceStudentSortBy)
  sortBy?: ClassAttendanceStudentSortBy = ClassAttendanceStudentSortBy.AttendanceRate;

  @ApiPropertyOptional({ enum: ReportSortOrder, default: ReportSortOrder.Asc })
  @IsOptional()
  @IsIn([ReportSortOrder.Asc, ReportSortOrder.Desc])
  sortOrder?: ReportSortOrder = ReportSortOrder.Asc;
}
