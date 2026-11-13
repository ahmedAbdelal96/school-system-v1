import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsDateString, IsEnum } from 'class-validator';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';

export class CreateActivityAttendanceDto {
  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  activityId: string;

  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Attendance date (defaults to current date)',
    example: '2024-11-19',
  })
  @IsOptional()
  @IsDateString()
  date?: string;
}

export class BulkCreateActivityAttendanceDto {
  @ApiProperty({
    description: 'Activity ID',
  })
  @IsUUID()
  activityId: string;

  @ApiProperty({
    type: [CreateActivityAttendanceDto],
    description: 'List of attendance records for students in this activity',
  })
  attendances: Omit<CreateActivityAttendanceDto, 'activityId'>[];
}

export class MarkActivityAttendanceDto {
  @ApiProperty({
    description: 'Activity ID',
  })
  @IsUUID()
  activityId: string;

  @ApiProperty({
    description: 'Attendance date',
    example: '2024-11-19',
  })
  @IsDateString()
  date: string;

  @ApiProperty({
    type: 'object',
    description: 'Map of student IDs to attendance status',
    additionalProperties: {
      type: 'string',
      enum: ['Present', 'Absent', 'Late', 'Boarded', 'Left'],
    },
    example: {
      'student1-uuid': 'Present',
      'student2-uuid': 'Absent',
      'student3-uuid': 'Late',
    },
  })
  studentStatuses: Record<string, AttendanceStatus>;
}
