import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsOptional,
  IsIn,
  IsInt,
  Min,
  Max,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateTimetableDto {
  @ApiProperty({ description: 'School ID' })
  @IsUUID('4', { message: 'School ID must be a valid UUID' })
  @IsNotEmpty({ message: 'School ID is required' })
  schoolId: string;

  @ApiPropertyOptional({ description: 'Academic Year ID (defaults to current active)' })
  @IsOptional()
  @IsUUID('4', { message: 'Academic Year ID must be a valid UUID' })
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Academic Term ID' })
  @IsOptional()
  @IsUUID('4', { message: 'Academic Term ID must be a valid UUID' })
  termId?: string;

  @ApiProperty({ description: 'Class ID' })
  @IsUUID('4', { message: 'Class ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Class ID is required' })
  classId: string;

  @ApiProperty({ description: 'Subject ID' })
  @IsUUID('4', { message: 'Subject ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Subject ID is required' })
  subjectId: string;

  @ApiPropertyOptional({ description: 'Teacher ID (can be assigned later)' })
  @IsOptional()
  @IsUUID('4', { message: 'Teacher ID must be a valid UUID' })
  teacherId?: string;

  @ApiProperty({
    description: 'Day of week',
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  })
  @IsString()
  @IsNotEmpty({ message: 'Day of week is required' })
  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], {
    message: 'Invalid day of week',
  })
  dayOfWeek: string;

  @ApiProperty({ description: 'Start time (HH:MM format, 24-hour)', example: '08:00' })
  @IsString()
  @IsNotEmpty({ message: 'Start time is required' })
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'Start time must be in HH:MM format (24-hour)',
  })
  startTime: string;

  @ApiProperty({ description: 'End time (HH:MM format, 24-hour)', example: '08:45' })
  @IsString()
  @IsNotEmpty({ message: 'End time is required' })
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'End time must be in HH:MM format (24-hour)',
  })
  endTime: string;

  @ApiPropertyOptional({ description: 'Period number (1-12)', example: 1 })
  @IsOptional()
  @IsInt({ message: 'Period number must be an integer' })
  @Min(1, { message: 'Period number must be at least 1' })
  @Max(12, { message: 'Period number cannot exceed 12' })
  periodNumber?: number;

  @ApiPropertyOptional({ description: 'Room/Location', example: 'Room 101' })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Location cannot exceed 100 characters' })
  @Transform(({ value }) => value?.trim())
  location?: string;
}
