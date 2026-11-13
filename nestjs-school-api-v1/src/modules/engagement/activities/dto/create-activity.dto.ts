import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, IsInt, IsEnum, IsUUID } from 'class-validator';
import { ActivityStatus } from '../../../../shared/constants/activity.enums';

/**
 *@desc DTO for creating a new activity
 */
export class CreateActivityDto {
  @ApiProperty({
    description: 'Activity name',
    example: 'Football Club',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Activity name in Arabic',
    example: 'Football Club',
  })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Activity description',
    example: 'Weekly football training and matches for students',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Activity category',
    example: 'Sports',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Activity location',
    example: 'School Football Field',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    description: 'Start date',
    example: '2025-01-15',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date',
    example: '2025-06-15',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Maximum number of participants',
    example: 25,
    default: 30,
  })
  @IsOptional()
  @IsInt()
  maxParticipants?: number;

  @ApiPropertyOptional({
    description: 'Activity status',
    enum: ActivityStatus,
    example: 'Active',
  })
  @IsOptional()
  @IsEnum(ActivityStatus)
  status?: ActivityStatus;
}

/**
 *@desc DTO for creating a new activity supervisor
 */
export class CreateActivitySupervisorDto {
  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Supervisor role',
    example: 'Head Coach',
  })
  @IsOptional()
  @IsString()
  role?: string;
}

export class CreateActivityRegistrationDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;
}

export class CreateActivitySessionAttendanceDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiProperty({
    description: 'Attendance date',
    example: '2025-01-15',
  })
  @IsDateString()
  date: string;

  @ApiProperty({
    description: 'Attendance status',
    example: 'Present',
  })
  @IsString()
  status: string;
}

export class CreateActivityFeedbackDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiPropertyOptional({
    description: 'Rating (1-5)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  @IsInt()
  rating?: number;

  @ApiPropertyOptional({
    description: 'Feedback',
    example: 'Great activity! Really enjoyed the training sessions.',
  })
  @IsOptional()
  @IsString()
  feedback?: string;
}
