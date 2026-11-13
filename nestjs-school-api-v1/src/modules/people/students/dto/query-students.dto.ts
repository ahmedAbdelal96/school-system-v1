import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsEnum, IsInt, Min, Max, IsString, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { StudentStatus } from '@prisma/client';
import sanitizeHtml from 'sanitize-html';

/**
 * DTO for querying and filtering students
 *
 * **Security Features**:
 * ✅ Input Sanitization - Prevents XSS in search queries
 * ✅ Pagination Limits - Prevents DoS via large page sizes (max 100)
 * ✅ Enum Validation - Prevents SQL injection in sort fields
 * ✅ UUID Validation - Prevents SQL injection
 *
 * **Performance**:
 * - Max limit: 100 items per page (prevents memory issues)
 * - Search is sanitized and limited to 100 chars
 * - Sort fields are validated against enum
 */
export class QueryStudentsDto {
  @ApiProperty({
    description: 'Page number',
    required: false,
    default: 1,
    minimum: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    description: 'Number of items per page',
    required: false,
    default: 10,
    minimum: 1,
    maximum: 100,
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100, { message: 'Limit cannot exceed 100 items per page (DoS protection)' })
  limit?: number = 10;

  @ApiProperty({
    description:
      'Search in user full name, Arabic name, email, or phone (partial match, sanitized for XSS protection)',
    required: false,
    example: 'Ahmed',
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
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  schoolId?: string;

  @ApiProperty({
    description: 'Filter by class ID (UUID)',
    required: false,
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Class ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  classId?: string;

  @ApiProperty({
    description: 'Filter by grade level ID (UUID)',
    required: false,
    example: '123e4567-e89b-12d3-a456-426614174002',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Grade level ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  gradeLevelId?: string;

  @ApiProperty({
    description: 'Filter by student status',
    required: false,
    enum: StudentStatus,
    example: StudentStatus.Active,
  })
  @IsOptional()
  @IsEnum(StudentStatus, {
    message: `Status must be one of: ${Object.values(StudentStatus).join(', ')}`,
  })
  status?: StudentStatus;

  @ApiProperty({
    description: 'Sort by field',
    required: false,
    enum: ['createdAt', 'updatedAt'],
    default: 'createdAt',
    example: 'createdAt',
  })
  @IsOptional()
  @IsEnum(['createdAt', 'updatedAt'], {
    message: 'Sort field must be one of: createdAt, updatedAt',
  })
  sortBy?: string = 'createdAt';

  @ApiProperty({
    description: 'Sort order',
    required: false,
    enum: ['asc', 'desc'],
    default: 'desc',
    example: 'desc',
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'], {
    message: 'Sort order must be either asc or desc',
  })
  sortOrder?: 'asc' | 'desc' = 'desc';
}
