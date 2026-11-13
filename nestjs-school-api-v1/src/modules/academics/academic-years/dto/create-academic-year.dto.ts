import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, IsDateString, IsOptional, MaxLength, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';
import { ACADEMIC_YEAR_STATUSES, AcademicYearStatus } from '../../academic-lifecycle';

/**
 * DTO for creating a new academic year
 *
 * **Security Features**:
 * ✅ Input Sanitization - Prevents XSS attacks
 * ✅ Trim whitespace - Prevents accidental spaces
 * ✅ Max length validation - Prevents buffer overflow attacks
 * ✅ UUID validation - Prevents SQL injection
 */
export class CreateAcademicYearDto {
  @ApiPropertyOptional({ enum: ACADEMIC_YEAR_STATUSES, default: 'active' })
  @IsOptional()
  @IsString()
  @IsIn(ACADEMIC_YEAR_STATUSES)
  status?: AcademicYearStatus;
  @ApiProperty({
    description: 'Academic year name',
    example: '2024-2025',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50, { message: 'Name cannot exceed 50 characters' })
  @Transform(({ value }) =>
    sanitizeHtml(value?.trim() || '', {
      allowedTags: [], // No HTML tags allowed
      allowedAttributes: {},
    }),
  )
  name: string;

  @ApiPropertyOptional({
    description: 'Academic year name in Arabic',
    example: '2024-2025',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Arabic name cannot exceed 50 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [], // No HTML tags allowed
          allowedAttributes: {},
        })
      : value,
  )
  nameAr?: string;

  @ApiProperty({
    description: 'Start date (ISO 8601 format)',
    example: '2024-09-01',
  })
  @IsDateString({}, { message: 'Start date must be a valid ISO 8601 date string' })
  @IsNotEmpty()
  @Transform(({ value }) => value?.trim())
  startDate: string;

  @ApiProperty({
    description: 'End date (ISO 8601 format)',
    example: '2025-06-30',
  })
  @IsDateString({}, { message: 'End date must be a valid ISO 8601 date string' })
  @IsNotEmpty()
  @Transform(({ value }) => value?.trim())
  endDate: string;

  @ApiProperty({
    description: 'School ID (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  @IsNotEmpty()
  @Transform(({ value }) => value?.trim())
  schoolId: string;
}
