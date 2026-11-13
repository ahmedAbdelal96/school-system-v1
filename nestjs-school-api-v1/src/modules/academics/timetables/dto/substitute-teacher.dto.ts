import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID, IsOptional, IsString, MaxLength, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';

export class SubstituteTeacherDto {
  @ApiProperty({ description: 'Substitute teacher ID' })
  @IsUUID('4', { message: 'Substitute teacher ID must be a valid UUID' })
  @IsNotEmpty()
  substituteTeacherId: string;

  @ApiProperty({ description: 'Date of substitution (YYYY-MM-DD)', example: '2026-02-10' })
  @IsDateString({}, { message: 'Date must be in YYYY-MM-DD format' })
  @IsNotEmpty()
  date: string;

  @ApiPropertyOptional({ description: 'Reason for substitution' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  reason?: string;
}

export class CloneTimetableDto {
  @ApiProperty({ description: 'School ID' })
  @IsUUID('4')
  @IsNotEmpty()
  schoolId: string;

  @ApiProperty({ description: 'Source academic year ID (copy from)' })
  @IsUUID('4')
  @IsNotEmpty()
  sourceAcademicYearId: string;

  @ApiProperty({ description: 'Target academic year ID (copy to)' })
  @IsUUID('4')
  @IsNotEmpty()
  targetAcademicYearId: string;
}
