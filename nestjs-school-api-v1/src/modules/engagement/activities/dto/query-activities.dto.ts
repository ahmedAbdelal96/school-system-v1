import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ActivityStatus, ActivityCategory } from '../../../../shared/constants/activity.enums';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryActivitiesDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search in activity name or description',
    example: 'football',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Activity category',
    enum: ActivityCategory,
    example: 'Sports',
  })
  @IsOptional()
  @IsEnum(ActivityCategory)
  category?: ActivityCategory;

  @ApiPropertyOptional({
    description: 'Activity status',
    enum: ActivityStatus,
    example: 'Active',
  })
  @IsOptional()
  @IsEnum(ActivityStatus)
  status?: ActivityStatus;

  @ApiPropertyOptional({
    description: 'Start date',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Activity location',
    example: 'School Football Field',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    description: 'Include supervisors',
    example: true,
  })
  @Type(() => Boolean)
  @IsOptional()
  @IsBoolean()
  includeSupervisors?: boolean;

  @ApiPropertyOptional({
    description: 'Include participants',
    example: true,
  })
  @Type(() => Boolean)
  @IsOptional()
  @IsBoolean()
  includeRegistrations?: boolean;

  @ApiPropertyOptional({
    description: 'Include statistics',
    example: true,
  })
  @Type(() => Boolean)
  @IsOptional()
  @IsBoolean()
  includeStats?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['createdAt', 'name', 'startDate', 'currentParticipants'],
    example: 'createdAt',
  })
  @IsOptional()
  @IsIn(['createdAt', 'name', 'startDate', 'currentParticipants'])
  sortBy?: 'createdAt' | 'name' | 'startDate' | 'currentParticipants' = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    example: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}

export class QueryActivityRegistrationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Registration status',
    example: 'registered',
  })
  @IsOptional()
  @IsString()
  status?: string;
}

export class QueryActivityAttendanceDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Specific date',
    example: '2025-01-15',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Start date range',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'End date range',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Attendance status',
    example: 'Present',
  })
  @IsOptional()
  @IsString()
  status?: string;
}

export class QueryActivityFeedbackDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Minimum rating',
    example: 4,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  minRating?: number;

  @ApiPropertyOptional({
    description: 'Maximum rating',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  maxRating?: number;
}
