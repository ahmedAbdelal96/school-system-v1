import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateTeacherSubjectDto {
  @ApiProperty({
    description: 'Teacher ID (User ID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  teacherId: string;

  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Qualification level for this subject',
    example: 'Masters Degree',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  qualificationLevel?: string;

  @ApiPropertyOptional({
    description: 'Years of experience teaching this subject',
    example: 5,
    minimum: 0,
    maximum: 50,
  })
  @IsInt()
  @IsOptional()
  @Min(0)
  @Max(50)
  yearsOfExperience?: number;

  @ApiPropertyOptional({
    description: 'Additional notes about teacher specialization',
    example: 'Specialized in advanced calculus and geometry',
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Whether this specialization is currently active',
    example: true,
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
