// @ts-nocheck
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AttendanceOverviewTimeGrain } from './query-school-attendance-overview.dto';
import { ReportSortOrder } from './query-class-attendance-summary.dto';

export enum ClassSessionTimetableSortBy {
  CoverageRate = 'coverageRate',
  MarkedSessions = 'markedSessions',
  ScheduledSessions = 'scheduledSessions',
  SubjectName = 'subjectName',
  TeacherName = 'teacherName',
  ClassName = 'className',
  LatestMarkedDate = 'latestMarkedDate',
}

export enum ClassSessionStudentSortBy {
  StudentName = 'studentName',
  Status = 'status',
  IsMarked = 'isMarked',
}

export class QueryClassSessionReportDto {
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

  @ApiPropertyOptional({ description: 'Timetable filter' })
  @IsOptional()
  @IsUUID()
  timetableId?: string;

  @ApiPropertyOptional({
    enum: AttendanceOverviewTimeGrain,
    default: AttendanceOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(AttendanceOverviewTimeGrain)
  timeGrain?: AttendanceOverviewTimeGrain = AttendanceOverviewTimeGrain.Day;

  @ApiPropertyOptional({ description: 'Attendance threshold percentage', default: 90 })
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
    enum: ClassSessionTimetableSortBy,
    default: ClassSessionTimetableSortBy.CoverageRate,
  })
  @IsOptional()
  @IsEnum(ClassSessionTimetableSortBy)
  sortBy?: ClassSessionTimetableSortBy = ClassSessionTimetableSortBy.CoverageRate;

  @ApiPropertyOptional({ enum: ReportSortOrder, default: ReportSortOrder.Desc })
  @IsOptional()
  @IsEnum(ReportSortOrder)
  sortOrder?: ReportSortOrder = ReportSortOrder.Desc;
}

export class QueryClassSessionStudentsDto extends QueryClassSessionReportDto {
  @ApiProperty({ description: 'Timetable session to inspect' })
  @IsUUID()
  timetableId!: string;

  @ApiProperty({ description: 'Specific session date', example: '2026-03-25' })
  @IsDateString()
  sessionDate!: string;

  @ApiPropertyOptional({ enum: AttendanceStatus, description: 'Optional attendance status filter' })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  attendanceStatus?: AttendanceStatus;

  @ApiPropertyOptional({
    enum: ClassSessionStudentSortBy,
    default: ClassSessionStudentSortBy.StudentName,
  })
  @IsOptional()
  @IsEnum(ClassSessionStudentSortBy)
  sortBy?: ClassSessionStudentSortBy = ClassSessionStudentSortBy.StudentName;
}
