import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const PROCESS_PENDING_NFC_SCAN_DIRECTIONS = ['ENTRY', 'EXIT', 'AUTO'] as const;

export type ProcessPendingNfcScanDirection = (typeof PROCESS_PENDING_NFC_SCAN_DIRECTIONS)[number];

export class ProcessPendingNfcScansDto {
  @ApiProperty({
    description: 'Attendance direction to apply for each NFC scan event',
    enum: PROCESS_PENDING_NFC_SCAN_DIRECTIONS,
    example: 'AUTO',
  })
  @IsIn(PROCESS_PENDING_NFC_SCAN_DIRECTIONS, {
    message: `Direction must be one of: ${PROCESS_PENDING_NFC_SCAN_DIRECTIONS.join(', ')}`,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  direction!: ProcessPendingNfcScanDirection;

  @ApiPropertyOptional({
    description: 'Maximum number of events to process',
    example: 50,
    default: 50,
  })
  @IsOptional()
  @Transform(({ value }) => (value === undefined || value === null || value === '' ? undefined : Number(value)))
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Restrict processing to a specific device',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4')
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  deviceId?: string;

  @ApiPropertyOptional({
    description: 'Start date filter',
    example: '2026-04-29T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'dateFrom must be a valid ISO 8601 date string' })
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'End date filter',
    example: '2026-04-29T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'dateTo must be a valid ISO 8601 date string' })
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Include failed events in the batch retry set',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  retryFailed?: boolean;
}
