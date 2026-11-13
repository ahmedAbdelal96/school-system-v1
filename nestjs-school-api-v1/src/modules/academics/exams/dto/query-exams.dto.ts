import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsNumber,
  Min,
  Max,
  IsUUID,
  IsEnum,
  IsDateString,
  IsBoolean,
  IsIn,
} from 'class-validator';
import { ExamType } from './create-exam.dto';

const EXAM_SORT_FIELDS = ['examDate', 'createdAt', 'name', 'totalMarks'] as const;
const EXAM_SORT_ORDERS = ['asc', 'desc'] as const;

/**
 * DTO for querying exams with pagination and filters
 */
export class QueryExamsDto {
  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 10,
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Search in title and description',
    example: 'Mathematics',
  })
  @IsOptional()
  @IsString()
  search?: string;

  // Internal tenant scope injected server-side from authenticated context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Filter by subject ID',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({
    description: 'Filter by class ID',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({
    description: 'Filter by academic year ID',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'Filter by exam type',
    enum: ExamType,
    example: ExamType.MIDTERM,
  })
  @IsOptional()
  @IsEnum(ExamType)
  examType?: ExamType;

  @ApiPropertyOptional({
    description: 'Filter exams from this date (ISO 8601)',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Filter exams until this date (ISO 8601)',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({
    description: 'Show only upcoming exams',
    example: true,
    default: false,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  upcomingOnly?: boolean = false;

  @ApiPropertyOptional({
    description: 'Sort by field',
    example: 'examDate',
    default: 'examDate',
    enum: EXAM_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(EXAM_SORT_FIELDS)
  sortBy?: (typeof EXAM_SORT_FIELDS)[number] = 'examDate';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'asc',
    default: 'asc',
    enum: EXAM_SORT_ORDERS,
  })
  @IsOptional()
  @IsIn(EXAM_SORT_ORDERS)
  sortOrder?: (typeof EXAM_SORT_ORDERS)[number] = 'asc';

  @ApiPropertyOptional({
    description: 'Include related data (subject, class, teacher)',
    example: true,
    default: false,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeRelations?: boolean = false;
}
