import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, IsOptional, IsIn, Matches } from 'class-validator';

export class CheckConflictsDto {
  @ApiProperty({ description: 'School ID' })
  @IsUUID('4', { message: 'School ID must be a valid UUID' })
  @IsNotEmpty()
  schoolId: string;

  @ApiPropertyOptional({ description: 'Exclude timetable ID (for updates)' })
  @IsOptional()
  @IsUUID('4')
  excludeId?: string;

  @ApiPropertyOptional({ description: 'Academic Year ID' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Academic Term ID' })
  @IsOptional()
  @IsUUID('4')
  termId?: string;

  @ApiPropertyOptional({ description: 'Class ID to check' })
  @IsOptional()
  @IsUUID('4')
  classId?: string;

  @ApiPropertyOptional({ description: 'Teacher ID to check' })
  @IsOptional()
  @IsUUID('4')
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Room/Location to check' })
  @IsOptional()
  @IsString()
  location?: string;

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
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Start time must be in HH:MM format' })
  startTime: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '08:45' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'End time must be in HH:MM format' })
  endTime: string;
}
