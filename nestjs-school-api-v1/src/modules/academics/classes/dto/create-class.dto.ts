import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import sanitizeHtml from 'sanitize-html';

/**
 * Create Class DTO
 *
 * **Security Features**:
 * - UUID v4 validation (SQL injection protection)
 * - Input sanitization (XSS protection)
 * - Trim whitespace (injection prevention)
 * - Max length validation
 * - Clear error messages
 *
 * **Business Rules**:
 * - School must exist
 * - Grade level must exist and belong to school
 * - Class name must be unique per school
 * - maxStudents ≥ 1
 * - minStudents ≥ 0
 * - minStudents ≤ maxStudents
 */
export class CreateClassDto {
  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'School ID is required' })
  @Transform(({ value }) => value?.trim())
  schoolId: string;

  @ApiProperty({
    description: 'Class name (English)',
    example: 'Class 1-A',
    maxLength: 100,
  })
  @IsString({ message: 'Class name must be a string' })
  @IsNotEmpty({ message: 'Class name is required' })
  @MaxLength(100, { message: 'Class name cannot exceed 100 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  name: string;

  @ApiPropertyOptional({
    description: 'Class name (Arabic)',
    example: 'الصف 1-أ',
    maxLength: 100,
  })
  @IsString({ message: 'Class name (Arabic) must be a string' })
  @IsOptional()
  @MaxLength(100, { message: 'Class name (Arabic) cannot exceed 100 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  nameAr?: string;

  @ApiProperty({
    description: 'Grade Level ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Grade Level ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Grade Level ID is required' })
  @Transform(({ value }) => value?.trim())
  gradeLevelId: string;

  @ApiPropertyOptional({
    description: 'Maximum number of students allowed in the class',
    example: 35,
    default: 35,
    minimum: 1,
  })
  @IsInt({ message: 'Maximum students must be an integer' })
  @Min(1, { message: 'Maximum students must be at least 1' })
  @IsOptional()
  maxStudents?: number;

  @ApiPropertyOptional({
    description: 'Minimum number of students required for the class',
    example: 10,
    default: 10,
    minimum: 0,
  })
  @IsInt({ message: 'Minimum students must be an integer' })
  @Min(0, { message: 'Minimum students cannot be negative' })
  @IsOptional()
  minStudents?: number;
}
