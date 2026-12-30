import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsIn,
  IsBoolean,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';

export class QueryGradesDto {
  @ApiPropertyOptional({
    description: 'Page number for pagination',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of records per page (DoS protection: max 100)',
    example: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(100, { message: 'Limit cannot exceed 100 records (DoS protection)' })
  @Type(() => Number)
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Search term for student name, grade type, or remarks (max 100 characters, sanitized)',
    example: 'Math',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Search must be a string' })
  @MaxLength(100, { message: 'Search term cannot exceed 100 characters' })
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
    description: 'Field to sort by',
    example: 'createdAt',
    enum: ['createdAt', 'score', 'gradeType', 'studentName'],
  })
  @IsOptional()
  @IsString({ message: 'Sort by must be a string' })
  @IsIn(['createdAt', 'score', 'gradeType', 'studentName'], {
    message: "Sort by must be one of: 'createdAt', 'score', 'gradeType', 'studentName'",
  })
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort order direction',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsString({ message: 'Sort order must be a string' })
  @IsIn(['asc', 'desc'], {
    message: "Sort order must be either 'asc' or 'desc'",
  })
  sortOrder?: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({
    description: 'Filter by Student ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Subject ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Subject ID must be a valid UUID v4' })
  subjectId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Class ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Class ID must be a valid UUID v4' })
  classId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Exam ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Exam ID must be a valid UUID v4' })
  examId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Academic Year ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Academic Year ID must be a valid UUID v4' })
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Teacher ID (UUID v4 format)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Teacher ID must be a valid UUID v4' })
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Filter by Grade Type (e.g., Midterm, Final, Quiz)',
    example: 'Midterm Exam',
  })
  @IsOptional()
  @IsString({ message: 'Grade type must be a string' })
  gradeType?: string;

  @ApiPropertyOptional({
    description: 'Filter by grade approval status',
    example: 'approved',
    enum: ['draft', 'pending_approval', 'approved', 'published', 'rejected'],
  })
  @IsOptional()
  @IsString({ message: 'Status must be a string' })
  @IsIn(['draft', 'pending_approval', 'approved', 'published', 'rejected'], {
    message:
      "Status must be one of: 'draft', 'pending_approval', 'approved', 'published', 'rejected'",
  })
  status?: 'draft' | 'pending_approval' | 'approved' | 'published' | 'rejected';

  @ApiPropertyOptional({
    description: 'Filter locked/unlocked grades',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isLocked must be a boolean value' })
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    if (value === true || value === 'true') {
      return true;
    }
    if (value === false || value === 'false') {
      return false;
    }
    return value;
  })
  isLocked?: boolean;
}
