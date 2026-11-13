import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import sanitizeHtml from 'sanitize-html';

export enum TeacherSortField {
  FULL_NAME = 'fullName',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export enum TeacherFilterStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

/**
 * Query Teachers DTO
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
 */
export class QueryTeachersDto {
  // Legacy-compatible query field. Controller/service still enforce tenant scope from auth context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Search term for teacher name, email, or phone (partial match)',
    example: 'John',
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
    description: 'Filter teachers by account status',
    enum: TeacherFilterStatus,
    example: TeacherFilterStatus.ACTIVE,
  })
  @IsEnum(TeacherFilterStatus, {
    message: `Status must be one of: ${Object.values(TeacherFilterStatus).join(', ')}`,
  })
  @IsOptional()
  status?: TeacherFilterStatus;

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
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
    enum: TeacherSortField,
    default: TeacherSortField.CREATED_AT,
  })
  @IsEnum(TeacherSortField, {
    message: `Sort field must be one of: ${Object.values(TeacherSortField).join(', ')}`,
  })
  @IsOptional()
  sortBy?: TeacherSortField = TeacherSortField.CREATED_AT;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: SortOrder,
    default: SortOrder.DESC,
  })
  @IsEnum(SortOrder, {
    message: `Sort order must be one of: ${Object.values(SortOrder).join(', ')}`,
  })
  @IsOptional()
  sortOrder?: SortOrder = SortOrder.DESC;
}
