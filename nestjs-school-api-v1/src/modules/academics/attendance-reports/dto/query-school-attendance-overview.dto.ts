import { ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum AttendanceOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export class QuerySchoolAttendanceOverviewDto {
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

  @ApiPropertyOptional({ description: 'Subject filter (class session context only)' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Teacher filter (class session context only)' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Specific student filter' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Timetable filter (class session context only)' })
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
    description: 'Start date (required for overview requests)',
    example: '2026-03-01',
  })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({
    description: 'End date (required for overview requests)',
    example: '2026-03-31',
  })
  @IsDateString()
  dateTo!: string;
}
