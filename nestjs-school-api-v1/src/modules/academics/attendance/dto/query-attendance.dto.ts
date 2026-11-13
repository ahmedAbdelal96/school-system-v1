import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsString,
  IsIn,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { AttendanceLocationType, AttendanceEventType } from '@prisma/client';

/**
 * DTO for querying attendance records with filters and pagination
 *
 * **Security Features**:
 * - UUID v4 validation
 * - Pagination limits (DoS protection)
 * - Enum validation
 */
export class QueryAttendanceDto {
  // Internal tenant scope injected server-side from authenticated context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Student ID filter',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Location type filter',
    enum: AttendanceLocationType,
    example: AttendanceLocationType.SchoolGate,
  })
  @IsOptional()
  @IsEnum(AttendanceLocationType)
  locationType?: AttendanceLocationType;

  @ApiPropertyOptional({
    description: 'Location ID filter',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Location ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  locationId?: string;

  @ApiPropertyOptional({
    description: 'Event type filter',
    enum: AttendanceEventType,
    example: AttendanceEventType.CheckIn,
  })
  @IsOptional()
  @IsEnum(AttendanceEventType)
  eventType?: AttendanceEventType;

  @ApiPropertyOptional({
    description: 'Start date filter (ISO 8601)',
    example: '2026-01-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'End date filter (ISO 8601)',
    example: '2026-01-31T23:59:59Z',
  })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  page?: number;

  @ApiPropertyOptional({
    description: 'Number of records per page',
    example: 10,
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit cannot exceed 100 (DoS protection)' })
  limit?: number;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'timestamp',
    default: 'timestamp',
  })
  @IsOptional()
  @IsString()
  @IsIn(['timestamp', 'createdAt', 'studentId', 'locationType'], {
    message: 'Sort by must be one of: timestamp, createdAt, studentId, locationType',
  })
  sortBy?: string;

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'], { message: 'Sort order must be asc or desc' })
  sortOrder?: 'asc' | 'desc';

  @ApiPropertyOptional({
    description: 'Include soft-deleted records',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  includeDeleted?: boolean;
}
