import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsDateString, IsEnum } from 'class-validator';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';

export class CreateAttendanceDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiPropertyOptional({
    description: 'Device ID (for NFC-based attendance)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Attendance timestamp',
    example: '2024-11-18T08:30:00Z',
  })
  @IsOptional()
  @IsDateString()
  timestamp?: string;
}

export class BulkCreateAttendanceDto {
  @ApiProperty({
    type: [CreateAttendanceDto],
    description: 'List of attendance records to create',
  })
  attendances: CreateAttendanceDto[];
}
