import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const GATE_ATTENDANCE_DIRECTIONS = ['ENTRY', 'EXIT'] as const;

export type GateAttendanceDirection = (typeof GATE_ATTENDANCE_DIRECTIONS)[number];

export class ApplyGateAttendanceDto {
  @ApiProperty({
    description: 'Gate direction derived from the NFC scan',
    enum: GATE_ATTENDANCE_DIRECTIONS,
    example: 'ENTRY',
  })
  @IsIn(GATE_ATTENDANCE_DIRECTIONS, {
    message: `Direction must be one of: ${GATE_ATTENDANCE_DIRECTIONS.join(', ')}`,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  direction!: GateAttendanceDirection;

  @ApiPropertyOptional({
    description: 'Occurrence timestamp; defaults to the device event occurredAt',
    example: '2026-04-29T08:15:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'occurredAt must be a valid ISO 8601 date string' })
  occurredAt?: string;

  @ApiPropertyOptional({
    description: 'Optional note to store on the attendance record',
    example: 'Front gate entry',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  note?: string;
}
