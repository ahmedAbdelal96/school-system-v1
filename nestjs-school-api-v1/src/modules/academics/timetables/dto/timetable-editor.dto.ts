import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

/**
 * DTOs for the timetable grid editor (محرر الجدول الشبكي): day
 * structures, rooms, versioned section timetables, grid save,
 * assisted generation and published views.
 *
 * schoolId is never taken from the body: it always comes from the
 * authenticated school context (CurrentSchool), and every referenced
 * id is re-checked against that school in the service (foreign ids
 * read as 404, never leak across tenants).
 */

export const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const STAGE_VALUES = [
  'Primary',
  'Secondary',
  'Tertiary',
  'PrePrimary',
  'Kindergarten',
  'MiddleSchool',
  'HighSchool',
  'Other',
] as const;

export class DayPeriodDto {
  @ApiProperty({ description: 'Period order within the day (1-based)', example: 1 })
  @IsInt()
  @Min(1)
  @Max(30)
  order: number;

  @ApiPropertyOptional({
    description: 'Display label, e.g. الحصة الأولى / فسحة',
    example: 'الحصة الأولى',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string | null;

  @ApiProperty({ description: 'Start time HH:MM (24h)', example: '08:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'startTime must be HH:MM' })
  startTime: string;

  @ApiProperty({ description: 'End time HH:MM (24h)', example: '08:45' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'endTime must be HH:MM' })
  endTime: string;

  @ApiPropertyOptional({
    description: 'true = break (فسحة), not a teaching period',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isBreak?: boolean;
}

export class CreateDayStructureDto {
  @ApiProperty({ description: 'Structure name', example: 'هيكل اليوم الابتدائي' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description:
      'Stage this structure applies to (GradeLevels.stage enum value); omit for a whole-school structure',
    enum: STAGE_VALUES,
    example: 'Primary',
  })
  @IsOptional()
  @IsIn(STAGE_VALUES as unknown as string[])
  stageId?: string | null;

  @ApiProperty({
    description: 'Working days (English weekday names)',
    example: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsIn(WEEK_DAYS as unknown as string[], { each: true })
  workingDays: string[];

  @ApiProperty({ type: [DayPeriodDto], description: 'Ordered periods and breaks' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DayPeriodDto)
  periods: DayPeriodDto[];

  @ApiPropertyOptional({ description: 'Mark as the school default structure', default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateDayStructureDto {
  @ApiPropertyOptional({ description: 'Structure name' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'Stage enum value, or null for whole-school',
    enum: STAGE_VALUES,
  })
  @IsOptional()
  @IsIn(STAGE_VALUES as unknown as string[])
  stageId?: string | null;

  @ApiPropertyOptional({ description: 'Working days (English weekday names)' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsIn(WEEK_DAYS as unknown as string[], { each: true })
  workingDays?: string[];

  @ApiPropertyOptional({ type: [DayPeriodDto], description: 'Full replacement of periods/breaks' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DayPeriodDto)
  periods?: DayPeriodDto[];

  @ApiPropertyOptional({ description: 'Mark as the school default structure' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class CopyDayStructureDto {
  @ApiPropertyOptional({ description: 'Name for the copy; defaults to «نسخة من …»' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'Stage for the copy; defaults to the source stage',
    enum: STAGE_VALUES,
  })
  @IsOptional()
  @IsIn(STAGE_VALUES as unknown as string[])
  stageId?: string | null;
}

export class QueryDayStructuresDto {
  @ApiPropertyOptional({ description: 'Filter by stage enum value', enum: STAGE_VALUES })
  @IsOptional()
  @IsIn(STAGE_VALUES as unknown as string[])
  stageId?: string;
}

export class CreateRoomDto {
  @ApiProperty({ description: 'Room name (unique per school)', example: 'معمل العلوم 1' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Arabic display name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nameAr?: string | null;

  @ApiPropertyOptional({ description: 'Seat capacity', example: 40 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity?: number | null;
}

export class UpdateRoomDto {
  @ApiPropertyOptional({ description: 'Room name (unique per school)' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Arabic display name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nameAr?: string | null;

  @ApiPropertyOptional({ description: 'Seat capacity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity?: number | null;
}

export class EditorQueryDto {
  @ApiPropertyOptional({ description: 'Academic year ID; defaults to the current active year' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Term ID; omit for the whole-year timetable' })
  @IsOptional()
  @IsUUID()
  termId?: string;
}

export class CreateDraftDto {
  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiPropertyOptional({ description: 'Term ID; omit for a whole-year draft' })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiProperty({ description: 'Day structure ID the grid is built on' })
  @IsUUID()
  dayStructureId: string;

  @ApiPropertyOptional({
    description:
      'Copy entries from this version (any section/year/term of the school); ' +
      'entries are remapped to this section assignments by subject and unmapped ones are reported. ' +
      'Defaults to copying the currently published version of the same scope, if any.',
  })
  @IsOptional()
  @IsUUID()
  copyFromVersionId?: string;
}

export class GridEntryDto {
  @ApiProperty({ description: 'Weekday (English name)', example: 'Sunday' })
  @IsIn(WEEK_DAYS as unknown as string[])
  dayOfWeek: string;

  @ApiProperty({ description: 'Period order in the day structure', example: 1 })
  @IsInt()
  @Min(1)
  @Max(30)
  periodOrder: number;

  @ApiProperty({ description: 'Teaching assignment ID (ClassSubjects row) for this section' })
  @IsUUID()
  teachingAssignmentId: string;

  @ApiPropertyOptional({ description: 'Room ID; omit for the section home room / no room' })
  @IsOptional()
  @IsUUID()
  roomId?: string | null;
}

export class SaveGridEntriesDto {
  @ApiProperty({
    type: [GridEntryDto],
    description: 'The complete draft grid; replaces all current draft entries atomically',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => GridEntryDto)
  entries: GridEntryDto[];
}

export class GenerateGridDto {
  @ApiPropertyOptional({
    description:
      'Teacher weekly-period ceiling override; defaults to the school setting (maxTeacherWeeklyPeriods)',
    example: 24,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  maxTeacherWeeklyPeriods?: number;
}

export class QueryVersionsDto {
  @ApiPropertyOptional({ description: 'Filter by section (class) ID' })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Filter by academic year ID' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Filter by term ID' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['draft', 'approved', 'published', 'archived'],
  })
  @IsOptional()
  @IsIn(['draft', 'approved', 'published', 'archived'])
  status?: string;
}

export class ViewQueryDto {
  @ApiPropertyOptional({ description: 'Academic year ID; defaults to the current active year' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description:
      'Term ID. Section view: exact scope (omit = whole-year version). ' +
      'Teacher/room views: term versions plus whole-year versions; omit = all published in the year.',
  })
  @IsOptional()
  @IsUUID()
  termId?: string;
}

export class OptionsQueryDto {
  @ApiPropertyOptional({ description: 'Search text filtering every picker list by name/code' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    description: 'Academic year ID whose terms are listed; defaults to current',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}
