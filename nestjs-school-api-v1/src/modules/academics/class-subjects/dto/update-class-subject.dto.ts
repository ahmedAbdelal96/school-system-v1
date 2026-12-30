import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class UpdateClassSubjectDto {
  @ApiProperty({
    description: 'Teacher ID (User ID with TEACHER role)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  teacherId: string;

  @ApiPropertyOptional({ description: 'Assigned weekly periods' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  weeklyPeriods?: number | null;

  @ApiPropertyOptional({
    description: 'Assistant teacher user IDs (replaces the set)',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  assistantTeacherIds?: string[];
}
