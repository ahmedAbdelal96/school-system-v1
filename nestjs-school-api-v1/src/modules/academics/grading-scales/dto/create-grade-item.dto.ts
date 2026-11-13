import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsNumber, IsBoolean, IsOptional, Min, Max } from 'class-validator';

/**
 * DTO for creating a grade item within a grading scale
 * Each grade item represents a grade level (e.g., A, B, C or امتياز، جيد جداً)
 */
export class CreateGradeItemDto {
  @ApiProperty({
    description: 'Grade code (e.g., A, B, C, D, F)',
    example: 'A',
  })
  @IsString()
  @IsNotEmpty()
  grade: string;

  @ApiProperty({
    description: 'Grade label/display name (e.g., Excellent, Good)',
    example: 'Excellent',
  })
  @IsString()
  @IsNotEmpty()
  gradeLabel: string;

  @ApiProperty({
    description: 'Arabic grade label (e.g., امتياز، جيد جداً)',
    example: 'امتياز',
    required: false,
  })
  @IsString()
  @IsOptional()
  gradeAr?: string;

  @ApiProperty({
    description: 'Minimum score for this grade',
    example: 90,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  minScore: number;

  @ApiProperty({
    description: 'Maximum score for this grade',
    example: 100,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  maxScore: number;

  @ApiProperty({
    description: 'GPA value for this grade (e.g., 4.0 for A)',
    example: 4.0,
    required: false,
  })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(5)
  gpaValue?: number;

  @ApiProperty({
    description: 'Description of this grade level',
    example: 'Excellent performance',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Arabic description',
    example: 'أداء ممتاز',
    required: false,
  })
  @IsString()
  @IsOptional()
  descriptionAr?: string;

  @ApiProperty({
    description: 'Whether this grade is passing',
    example: true,
  })
  @IsBoolean()
  passingGrade: boolean;

  @ApiProperty({
    description: 'Display order',
    example: 1,
    required: false,
  })
  @IsNumber()
  @IsOptional()
  @Min(0)
  order?: number;
}
