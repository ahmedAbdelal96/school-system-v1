import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsDateString, IsEnum, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';
import { RecordingMethod } from '@prisma/client';

/**
 * DTO for creating a check-out event (end of session)
 *
 * **Security Features**:
 * - UUID v4 validation (SQL injection protection)
 * - Enum validation (data integrity)
 */
export class CheckOutDto {
  @ApiProperty({
    description: 'Session ID from check-in event',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Session ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'Session ID is required' })
  @Transform(({ value }) => value?.trim())
  sessionId: string;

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
    description: 'Check-out timestamp (defaults to now if not provided)',
    example: '2026-01-06T15:30:00Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Timestamp must be a valid ISO 8601 date string' })
  timestamp?: string;
}
