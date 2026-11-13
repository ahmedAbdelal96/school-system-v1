import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, Max, IsString, IsUUID, IsIn } from 'class-validator';

export class QueryTimetablesDto {
  @ApiPropertyOptional({ description: 'Page number', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Items per page', minimum: 1, maximum: 100, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  // Internal tenant scope injected server-side from authenticated context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Filter by academic year ID' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Filter by academic term ID' })
  @IsOptional()
  @IsUUID('4')
  termId?: string;

  @ApiPropertyOptional({ description: 'Filter by class ID' })
  @IsOptional()
  @IsUUID('4')
  classId?: string;

  @ApiPropertyOptional({ description: 'Filter by subject ID' })
  @IsOptional()
  @IsUUID('4')
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Filter by teacher ID' })
  @IsOptional()
  @IsUUID('4')
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Filter by day of week',
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  dayOfWeek?: string;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['active', 'cancelled', 'substituted'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['active', 'cancelled', 'substituted'])
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by room/location (partial match)' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['dayOfWeek', 'startTime', 'endTime', 'periodNumber', 'createdAt'],
    default: 'dayOfWeek',
  })
  @IsOptional()
  @IsString()
  @IsIn(['dayOfWeek', 'startTime', 'endTime', 'periodNumber', 'createdAt'])
  sortBy?: string = 'dayOfWeek';

  @ApiPropertyOptional({ description: 'Sort order', enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'asc';
}
