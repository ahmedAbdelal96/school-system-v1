import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsNotEmpty,
  IsNumber,
  Min,
  Max,
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for a single student result
 */
export class StudentResultDto {
  @ApiProperty({
    description: 'Student ID',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({
    description: 'Score obtained by the student',
    example: 85.5,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  score: number;

  @ApiPropertyOptional({
    description: 'Remarks or feedback for the student',
    example: 'Good performance, needs improvement in algebra',
  })
  @IsString()
  @IsOptional()
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Remarks in Arabic',
    example: 'أداء جيد، يحتاج إلى تحسين في الجبر',
  })
  @IsString()
  @IsOptional()
  remarksAr?: string;
}

/**
 * DTO for recording exam results for multiple students
 */
export class RecordExamResultsDto {
  @ApiProperty({
    description: 'Array of student results',
    type: [StudentResultDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StudentResultDto)
  @IsNotEmpty()
  results: StudentResultDto[];

  @ApiPropertyOptional({
    description: 'Grading Scale ID to use for grade calculation (overrides exam default)',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsOptional()
  gradingScaleId?: string;
}

/**
 * DTO for recording a single student result
 */
export class RecordSingleResultDto {
  @ApiProperty({
    description: 'Student ID',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({
    description: 'Score obtained by the student',
    example: 85.5,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  score: number;

  @ApiPropertyOptional({
    description: 'Remarks or feedback for the student',
    example: 'Good performance',
  })
  @IsString()
  @IsOptional()
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Remarks in Arabic',
    example: 'أداء جيد',
  })
  @IsString()
  @IsOptional()
  remarksAr?: string;

  @ApiPropertyOptional({
    description: 'Grading Scale ID to use for grade calculation',
    example: 'uuid-here',
  })
  @IsUUID()
  @IsOptional()
  gradingScaleId?: string;
}
