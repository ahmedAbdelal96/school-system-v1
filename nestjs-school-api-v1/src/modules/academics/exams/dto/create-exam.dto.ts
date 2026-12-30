import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsDateString,
  IsNumber,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsEnum,
} from 'class-validator';

/**
 * Enum for Exam Types
 */
export enum ExamType {
  CHECK_TEST = 'CheckTest',
  MIDTERM = 'MidTerm',
  FINAL = 'Final',
  QUIZ = 'Quiz',
}

/**
 * DTO for creating a new exam
 */
export class CreateExamDto {
  @ApiProperty({
    description: 'Exam name in English',
    example: 'Mathematics Midterm Exam',
    minLength: 3,
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({
    description: 'Exam name in Arabic',
    example: 'امتحان نصف الترم - الرياضيات',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  nameAr?: string;

  @ApiProperty({
    description: 'Type of exam',
    enum: ExamType,
    example: ExamType.MIDTERM,
  })
  @IsEnum(ExamType)
  @IsNotEmpty()
  examType: ExamType;

  @ApiProperty({
    description: 'Subject ID',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({
    description: 'Class ID',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsNotEmpty()
  classId: string;

  @ApiPropertyOptional({
    description: 'Academic Year ID (auto-assigned to current year if not provided)',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsOptional()
  academicYearId?: string;

  @ApiProperty({
    description: 'Exam date',
    example: '2025-12-15',
  })
  @IsDateString()
  @IsNotEmpty()
  examDate: string;

  @ApiProperty({
    description: 'Exam start time',
    example: '09:00:00',
  })
  @IsString()
  @IsNotEmpty()
  startTime: string;

  @ApiProperty({
    description: 'Exam end time',
    example: '11:00:00',
  })
  @IsString()
  @IsNotEmpty()
  endTime: string;

  @ApiProperty({
    description: 'Exam duration in minutes',
    example: 120,
    minimum: 1,
    maximum: 480,
  })
  @IsNumber()
  @Min(1)
  @Max(480)
  @IsNotEmpty()
  duration: number;

  @ApiProperty({
    description: 'Total marks for the exam',
    example: 100,
    minimum: 1,
    maximum: 1000,
  })
  @IsNumber()
  @Min(1)
  @Max(1000)
  @IsNotEmpty()
  totalMarks: number;

  @ApiProperty({
    description: 'Passing marks (minimum to pass)',
    example: 50,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  passingMarks: number;

  @ApiPropertyOptional({
    description: 'Exam room',
    example: 'Room 101',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  room?: string;

  @ApiPropertyOptional({
    description: 'Exam instructions',
    example: 'Please bring calculator and ID card',
  })
  @IsString()
  @IsOptional()
  instructions?: string;

  @ApiPropertyOptional({
    description: 'Grading Scale ID to use for this exam',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsOptional()
  gradingScaleId?: string;

  @ApiPropertyOptional({ description: 'Term ID (الترم) — assessment link' })
  @IsUUID()
  @IsOptional()
  termId?: string | null;

  @ApiPropertyOptional({ description: 'Teaching assignment ID (إسناد التدريس)' })
  @IsUUID()
  @IsOptional()
  classSubjectId?: string | null;

  @ApiPropertyOptional({
    description: 'Assessment policy component ID: results flow into this component grade',
  })
  @IsUUID()
  @IsOptional()
  componentId?: string | null;
}
