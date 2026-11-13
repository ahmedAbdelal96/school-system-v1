import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import sanitizeHtml from 'sanitize-html';

export enum ClassSortField {
  NAME = 'name',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

/**
 * Query Classes DTO
 *
 * **Security Features**:
 * - UUID validation (SQL injection protection)
 * - Input sanitization (XSS protection)
 * - DoS protection (max 100 items per page)
 * - Enum validation (SQL injection protection)
 * - Max length validation
 *
 * **Performance Features**:
 * - Pagination (memory optimization)
 * - Sorting support
 * - Search functionality
 * - Filter by school and grade level
 */
export class QueryClassesDto {
  // Internal tenant scope injected server-side from authenticated context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Grade Level ID to filter classes',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Grade Level ID must be a valid UUID v4' })
  @IsOptional()
  @Transform(({ value }) => value?.trim())
  gradeLevelId?: string;

  @ApiPropertyOptional({
    description: 'Search term for class name',
    example: 'Class 1',
  })
  @IsString({ message: 'Search must be a string' })
  @MaxLength(100, { message: 'Search query cannot exceed 100 characters' })
  @IsOptional()
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  search?: string;

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page (DoS protection: max 100)',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit cannot exceed 100 items per page (DoS protection)' })
  @IsOptional()
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Field to sort by',
    enum: ClassSortField,
    default: ClassSortField.NAME,
  })
  @IsEnum(ClassSortField, {
    message: `Sort field must be one of: ${Object.values(ClassSortField).join(', ')}`,
  })
  @IsOptional()
  sortBy?: ClassSortField = ClassSortField.NAME;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: SortOrder,
    default: SortOrder.ASC,
  })
  @IsEnum(SortOrder, {
    message: `Sort order must be one of: ${Object.values(SortOrder).join(', ')}`,
  })
  @IsOptional()
  sortOrder?: SortOrder = SortOrder.ASC;

  @ApiPropertyOptional({
    description: 'Include soft deleted classes',
    default: false,
  })
  @IsBoolean({ message: 'Include deleted must be a boolean' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  includeDeleted?: boolean;
}
