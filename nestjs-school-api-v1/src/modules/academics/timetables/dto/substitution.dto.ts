import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_MESSAGE = 'Date must be in YYYY-MM-DD format';

/**
 * Create a dated substitution over a weekly timetable entry.
 * endDate defaults to startDate (single-day cover).
 */
export class CreateSubstitutionDto {
  @ApiProperty({ description: 'Substitute teacher ID (Users.id, Teacher role)' })
  @IsUUID('4', { message: 'Substitute teacher ID must be a valid UUID' })
  @IsNotEmpty()
  substituteTeacherId: string;

  @ApiProperty({ description: 'First covered date (YYYY-MM-DD)', example: '2027-01-04' })
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  @IsNotEmpty()
  startDate: string;

  @ApiPropertyOptional({
    description: 'Last covered date (YYYY-MM-DD); defaults to startDate',
    example: '2027-01-08',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  endDate?: string;

  @ApiPropertyOptional({ description: 'Reason for substitution (absence reason)' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  reason?: string;
}

export class CancelSubstitutionDto {
  @ApiPropertyOptional({ description: 'Reason for cancelling the substitution' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  reason?: string;
}

/**
 * Legacy revert: cancel active substitutions of one weekly entry.
 * With `date`, only covers including that date; without it, all active
 * covers of the entry.
 */
export class RevertSubstitutionDto {
  @ApiPropertyOptional({ description: 'Only revert covers including this date (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  date?: string;

  @ApiPropertyOptional({ description: 'Reason for reverting' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  reason?: string;
}

export class QuerySubstitutionsDto {
  @ApiPropertyOptional({
    description: 'Range start (YYYY-MM-DD); defaults to today',
    example: '2027-01-04',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  from?: string;

  @ApiPropertyOptional({
    description: 'Range end (YYYY-MM-DD); defaults to `from`',
    example: '2027-01-08',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  to?: string;

  @ApiPropertyOptional({ description: 'Filter by status', enum: ['active', 'cancelled'] })
  @IsOptional()
  @IsIn(['active', 'cancelled'])
  status?: 'active' | 'cancelled';

  @ApiPropertyOptional({ description: 'Filter by weekly timetable entry ID' })
  @IsOptional()
  @IsUUID('4')
  timetableId?: string;

  @ApiPropertyOptional({ description: 'Filter by substitute teacher ID' })
  @IsOptional()
  @IsUUID('4')
  substituteTeacherId?: string;
}

export class SubstitutionCandidatesQueryDto {
  @ApiProperty({ description: 'Cover date (YYYY-MM-DD); must match the session weekday' })
  @IsString()
  @Matches(DATE_ONLY, { message: DATE_MESSAGE })
  @IsNotEmpty()
  date: string;
}
