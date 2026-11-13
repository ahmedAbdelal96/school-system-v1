import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsOptional,
  IsDateString,
  IsEnum,
  IsString,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { Transform } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';
import { AttendanceLocationType, RecordingMethod, AttendanceStatus } from '@prisma/client';

/**
 * DTO for creating a check-in event (start of session)
 *
 * **Security Features**:
 * - UUID v4 validation (SQL injection protection)
 * - HTML sanitization (XSS protection)
 * - MaxLength validation (DoS protection)
 * - Enum validation (data integrity)
 */
export class CheckInDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Student ID is required' })
  @Transform(({ value }) => value?.trim())
  studentId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'School ID is required' })
  @Transform(({ value }) => value?.trim())
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Location type where check-in occurred',
    enum: AttendanceLocationType,
    example: AttendanceLocationType.SchoolGate,
  })
  @IsOptional()
  @IsEnum(AttendanceLocationType, {
    message: `Location type must be one of: ${Object.values(AttendanceLocationType).join(', ')}`,
  })
  locationType?: AttendanceLocationType;

  @ApiPropertyOptional({
    description: 'Location ID (bus ID, class ID, etc.)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Location ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  locationId?: string;

  @ApiPropertyOptional({
    description: 'Timetable session ID for class-session attendance',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Timetable ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  timetableId?: string;

  @ApiPropertyOptional({
    description: 'Location name (readable name for display)',
    example: 'Main School Gate',
    maxLength: 200,
  })
  @IsOptional()
  @IsString({ message: 'Location name must be a string' })
  @MaxLength(200, { message: 'Location name cannot exceed 200 characters' })
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(value.trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : value,
  )
  locationName?: string;

  @ApiPropertyOptional({
    description: 'Recording method used',
    enum: RecordingMethod,
    example: RecordingMethod.NFC,
    default: RecordingMethod.Manual,
  })
  @IsOptional()
  @IsEnum(RecordingMethod, {
    message: `Recording method must be one of: ${Object.values(RecordingMethod).join(', ')}`,
  })
  method?: RecordingMethod;

  @ApiPropertyOptional({
    description: 'Device ID (NFC reader, QR scanner, etc.)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Device ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  deviceId?: string;

  @ApiPropertyOptional({
    description: 'Attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  @IsOptional()
  @IsEnum(AttendanceStatus, {
    message: `Status must be one of: ${Object.values(AttendanceStatus).join(', ')}`,
  })
  status?: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Check-in timestamp (defaults to now if not provided)',
    example: '2026-01-06T08:30:00Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Timestamp must be a valid ISO 8601 date string' })
  timestamp?: string;
}
