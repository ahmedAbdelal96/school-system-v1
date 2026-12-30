import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID, IsOptional, IsString, MaxLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Legacy single-entry substitution payload. Now creates a dated
 * substitution-layer record instead of mutating the weekly entry:
 * send either `date` (single day) or `startDate`/`endDate` (range).
 */
export class SubstituteTeacherDto {
  @ApiProperty({ description: 'Substitute teacher ID' })
  @IsUUID('4', { message: 'Substitute teacher ID must be a valid UUID' })
  @IsNotEmpty()
  substituteTeacherId: string;

  @ApiPropertyOptional({ description: 'Date of substitution (YYYY-MM-DD)', example: '2027-01-04' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: 'Date must be in YYYY-MM-DD format' })
  date?: string;

  @ApiPropertyOptional({ description: 'First covered date (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: 'startDate must be in YYYY-MM-DD format' })
  startDate?: string;

  @ApiPropertyOptional({ description: 'Last covered date (YYYY-MM-DD); defaults to startDate' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: 'endDate must be in YYYY-MM-DD format' })
  endDate?: string;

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
