import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import sanitizeHtml from 'sanitize-html';

/**
 * DTO for searching and filtering academic years
 *
 * **Security Features**:
 * ✅ Input Sanitization - Prevents XSS in search queries
 * ✅ Pagination limits - Prevents DoS via large page sizes
 * ✅ Enum validation - Prevents SQL injection in sort fields
 * ✅ UUID validation - Prevents SQL injection
 */
export class QueryAcademicYearsDto {
  @ApiPropertyOptional({
    description: 'Page number',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100, { message: 'Limit cannot exceed 100 items per page (DoS protection)' })
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Search in name (sanitized for XSS protection)',
    example: '2024',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Search query cannot exceed 100 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [], // No HTML tags in search
          allowedAttributes: {},
        })
      : value,
  )
  search?: string;

  // Internal tenant scope injected server-side from authenticated context.
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Sort by field',
    enum: ['name', 'startDate', 'endDate', 'createdAt'],
    default: 'startDate',
  })
  @IsOptional()
  @IsEnum(['name', 'startDate', 'endDate', 'createdAt'], {
    message: 'Sort field must be one of: name, startDate, endDate, createdAt',
  })
  sortBy?: string = 'startDate';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'], {
    message: 'Sort order must be either asc or desc',
  })
  sortOrder?: 'asc' | 'desc' = 'desc';
}
