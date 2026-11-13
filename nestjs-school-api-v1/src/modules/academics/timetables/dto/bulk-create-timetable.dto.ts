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
  IsArray,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class BulkTimetableEntryDto {
  @IsUUID('4')
  @IsNotEmpty()
  classId: string;

  @ApiPropertyOptional({ description: 'Academic Year ID' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiProperty({ description: 'Subject ID' })
  @IsUUID('4')
  @IsNotEmpty()
  subjectId: string;

  @ApiPropertyOptional({ description: 'Teacher ID' })
  @IsOptional()
  @IsUUID('4')
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Academic Term ID' })
  @IsOptional()
  @IsUUID('4')
  termId?: string;

  @ApiProperty({
    description: 'Day of week',
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  dayOfWeek: string;

  @ApiProperty({ description: 'Start time (HH:MM)', example: '08:00' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
  startTime: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '08:45' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
  endTime: string;

  @ApiPropertyOptional({ description: 'Period number', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  periodNumber?: number;

  @ApiPropertyOptional({ description: 'Room/Location' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  location?: string;
}

export class BulkCreateTimetableDto {
  @ApiProperty({ description: 'School ID' })
  @IsUUID('4')
  @IsNotEmpty()
  schoolId: string;

  @ApiPropertyOptional({ description: 'Academic Year ID (defaults to current)' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Academic Term ID (defaults to current active)' })
  @IsOptional()
  @IsUUID('4')
  termId?: string;

  @ApiProperty({ description: 'Array of timetable entries', type: [BulkTimetableEntryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @ArrayMinSize(1, { message: 'At least one entry is required' })
  @ArrayMaxSize(100, { message: 'Maximum 100 entries per batch' })
  @Type(() => BulkTimetableEntryDto)
  entries: BulkTimetableEntryDto[];
}
