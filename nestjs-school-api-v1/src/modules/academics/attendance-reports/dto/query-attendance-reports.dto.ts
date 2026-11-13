import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsEnum, IsDateString } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export enum ReportPeriod {
  Daily = 'Daily',
  Weekly = 'Weekly',
  Monthly = 'Monthly',
  Quarterly = 'Quarterly',
  Semester = 'Semester',
  AcademicYear = 'AcademicYear',
  Custom = 'Custom',
}

export enum ReportType {
  StudentSummary = 'StudentSummary',
  ClassSummary = 'ClassSummary',
  SubjectSummary = 'SubjectSummary',
  ActivitySummary = 'ActivitySummary',
  TeacherSummary = 'TeacherSummary',
  SchoolOverview = 'SchoolOverview',
  Comparative = 'Comparative',
}

export class QueryAttendanceReportsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Report type',
    enum: ReportType,
    example: ReportType.StudentSummary,
  })
  @IsOptional()
  @IsEnum(ReportType)
  reportType?: ReportType;

  @ApiPropertyOptional({
    description: 'Report period',
    enum: ReportPeriod,
    example: ReportPeriod.Monthly,
  })
  @IsOptional()
  @IsEnum(ReportPeriod)
  period?: ReportPeriod = ReportPeriod.Monthly;

  @ApiPropertyOptional({
    description: 'Academic year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'Class ID (for class-specific reports)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({
    description: 'Student ID (for student-specific reports)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Teacher ID (for teacher-specific reports)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Subject ID (for subject-specific reports)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({
    description: 'Activity ID (for activity-specific reports)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({
    description: 'Start date for custom period',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date for custom period',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Include calendar constraints (exclude holidays)',
    example: true,
    default: true,
  })
  @IsOptional()
  includeCalendarConstraints?: boolean = true;

  @ApiPropertyOptional({
    description: 'Include comparison with previous period',
    example: true,
  })
  @IsOptional()
  includeComparison?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'attendanceRate',
    enum: ['attendanceRate', 'absentCount', 'lateCount', 'name'],
  })
  @IsOptional()
  @IsEnum(['attendanceRate', 'absentCount', 'lateCount', 'name'])
  sortBy?: string = 'attendanceRate';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
