import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class StudentProfile360QueryDto {
  @ApiPropertyOptional({
    description:
      'Optional academic year that scopes the cards/alerts. Omit for the full history since admission.',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}

export const STUDENT_TIMELINE_DOMAINS = [
  'admission',
  'placement',
  'attendance',
  'grades',
  'certificates',
  'homework',
  'exams',
  'finance',
  'clinic',
  'library',
  'activities',
  'complaints',
  'transport',
  'notes',
] as const;

export type StudentTimelineDomain = (typeof STUDENT_TIMELINE_DOMAINS)[number];

export class StudentTimelineV2QueryDto {
  @ApiPropertyOptional({ description: 'Opaque server cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;

  @ApiPropertyOptional({ description: 'Page size, 1-100 (default 50)', example: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  limit?: string;

  @ApiPropertyOptional({ enum: STUDENT_TIMELINE_DOMAINS })
  @IsOptional()
  @IsIn(STUDENT_TIMELINE_DOMAINS)
  domain?: StudentTimelineDomain;

  @ApiPropertyOptional({ description: 'Optional academic year filter' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export class UpsertStudentHealthProfileDto {
  @ApiPropertyOptional({ enum: BLOOD_TYPES, nullable: true })
  @IsOptional()
  @IsIn(BLOOD_TYPES)
  bloodType?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  allergies?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  chronicConditions?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  medications?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
