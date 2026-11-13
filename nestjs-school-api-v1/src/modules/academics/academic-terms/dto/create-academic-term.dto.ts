import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, IsDateString, IsOptional, MaxLength, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';
import { ACADEMIC_TERM_STATUSES, AcademicTermStatus } from '../../academic-lifecycle';

export class CreateAcademicTermDto {
  @ApiPropertyOptional({ enum: ACADEMIC_TERM_STATUSES, default: 'active' })
  @IsOptional()
  @IsString()
  @IsIn(ACADEMIC_TERM_STATUSES)
  status?: AcademicTermStatus;
  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsNotEmpty()
  @IsUUID()
  schoolId: string;

  @ApiProperty({
    description: 'Academic Year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsNotEmpty()
  @IsUUID()
  academicYearId: string;

  @ApiProperty({
    description: 'Term name (e.g., Term 1)',
    example: 'First Term',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => sanitizeHtml(value?.trim()))
  name: string;

  @ApiPropertyOptional({
    description: 'Term name in Arabic',
    example: 'الفصل الدراسي الأول',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => sanitizeHtml(value?.trim()))
  nameAr?: string;

  @ApiProperty({
    description: 'Start date of the term',
    example: '2024-09-01',
  })
  @IsNotEmpty()
  @IsDateString()
  startDate: string;

  @ApiProperty({
    description: 'End date of the term',
    example: '2024-12-15',
  })
  @IsNotEmpty()
  @IsDateString()
  endDate: string;
}
