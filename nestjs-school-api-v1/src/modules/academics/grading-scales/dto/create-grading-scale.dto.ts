import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateGradeItemDto } from './create-grade-item.dto';

/**
 * DTO for creating a grading scale
 * A grading scale defines the grade levels and their score ranges for a school
 */
export class CreateGradingScaleDto {
  @ApiProperty({
    description: 'Grading scale name',
    example: 'High School Grading Scale',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Arabic grading scale name',
    example: 'سلم تقديرات المرحلة الثانوية',
    required: false,
  })
  @IsString()
  @IsOptional()
  nameAr?: string;

  @ApiProperty({
    description: 'School ID this grading scale belongs to',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  schoolId?: string;

  @ApiProperty({
    description: 'Description of the grading scale',
    example: 'Standard grading scale for high school students',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Whether this is the default grading scale for the school',
    example: true,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @ApiProperty({
    description: 'Grade items (grade levels) for this scale',
    type: [CreateGradeItemDto],
    required: false,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateGradeItemDto)
  @IsOptional()
  grades?: CreateGradeItemDto[];
}
