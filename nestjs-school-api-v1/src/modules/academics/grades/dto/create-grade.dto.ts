import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
  Max,
  MaxLength,
  IsNotEmpty,
  ArrayMaxSize,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';

export class CreateGradeDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Student ID is required' })
  @Transform(({ value }) => value?.trim())
  studentId: string;

  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Subject ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Subject ID is required' })
  @Transform(({ value }) => value?.trim())
  subjectId: string;

  @ApiProperty({
    description: 'Class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Class ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Class ID is required' })
  @Transform(({ value }) => value?.trim())
  classId: string;

  @ApiProperty({
    description: 'Academic Year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Academic Year ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Academic Year ID is required' })
  @Transform(({ value }) => value?.trim())
  academicYearId: string;

  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Teacher ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Teacher ID is required' })
  @Transform(({ value }) => value?.trim())
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Exam ID (optional)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Exam ID must be a valid UUID v4' })
  @IsOptional()
  @Transform(({ value }) => value?.trim())
  examId?: string;

  @ApiPropertyOptional({
    description: 'Grading Scale ID (optional)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Grading Scale ID must be a valid UUID v4' })
  @IsOptional()
  @Transform(({ value }) => value?.trim())
  gradingScaleId?: string;

  @ApiProperty({
    description: 'Grade type (e.g., Midterm, Final, Quiz)',
    example: 'Midterm Exam',
    maxLength: 50,
  })
  @IsString({ message: 'Grade type must be a string' })
  @IsNotEmpty({ message: 'Grade type is required' })
  @MaxLength(50, { message: 'Grade type cannot exceed 50 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  gradeType: string;

  @ApiPropertyOptional({
    description: 'Grade type in Arabic',
    example: 'امتحان منتصف الفصل',
    maxLength: 50,
  })
  @IsString({ message: 'Grade type (Arabic) must be a string' })
  @IsOptional()
  @MaxLength(50, {
    message: 'Grade type (Arabic) cannot exceed 50 characters',
  })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  gradeTypeAr?: string;

  @ApiProperty({
    description: 'Student score',
    example: 85.5,
    minimum: 0,
  })
  @IsNumber({}, { message: 'Score must be a number' })
  @Min(0, { message: 'Score cannot be negative' })
  score: number;

  @ApiPropertyOptional({
    description: 'Maximum score possible',
    example: 100,
    minimum: 0,
  })
  @IsNumber({}, { message: 'Max score must be a number' })
  @Min(0, { message: 'Max score cannot be negative' })
  @IsOptional()
  maxScore?: number;

  @ApiPropertyOptional({
    description: 'Grade label (auto-calculated from grading scale)',
    example: 'A',
    maxLength: 20,
  })
  @IsString({ message: 'Grade label must be a string' })
  @IsOptional()
  @MaxLength(20, { message: 'Grade label cannot exceed 20 characters' })
  @Transform(({ value }) => value?.trim())
  gradeLabel?: string;

  @ApiPropertyOptional({
    description: 'Grade label in Arabic',
    example: 'ممتاز',
    maxLength: 20,
  })
  @IsString({ message: 'Grade label (Arabic) must be a string' })
  @IsOptional()
  @MaxLength(20, {
    message: 'Grade label (Arabic) cannot exceed 20 characters',
  })
  @Transform(({ value }) => value?.trim())
  gradeLabelAr?: string;

  @ApiPropertyOptional({
    description: 'GPA value (0-4.0)',
    example: 3.7,
    minimum: 0,
    maximum: 4,
  })
  @IsNumber({}, { message: 'GPA value must be a number' })
  @Min(0, { message: 'GPA value cannot be less than 0' })
  @Max(4, { message: 'GPA value cannot exceed 4.0' })
  @IsOptional()
  gpaValue?: number;

  @ApiPropertyOptional({
    description: 'Additional remarks',
    example: 'Excellent performance',
    maxLength: 500,
  })
  @IsString({ message: 'Remarks must be a string' })
  @IsOptional()
  @MaxLength(500, { message: 'Remarks cannot exceed 500 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Remarks in Arabic',
    example: 'أداء ممتاز',
    maxLength: 500,
  })
  @IsString({ message: 'Remarks (Arabic) must be a string' })
  @IsOptional()
  @MaxLength(500, {
    message: 'Remarks (Arabic) cannot exceed 500 characters',
  })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  remarksAr?: string;
}

export class BulkGradesDto {
  @ApiProperty({
    description: 'Array of grades to create',
    type: [CreateGradeDto],
    maxItems: 1000,
  })
  @Type(() => CreateGradeDto)
  @ArrayMaxSize(1000, {
    message: 'Cannot create more than 1000 grades at once (DoS protection)',
  })
  grades: CreateGradeDto[];
}
