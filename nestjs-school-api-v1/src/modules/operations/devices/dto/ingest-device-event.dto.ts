import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { DEVICE_EVENT_TYPES, DeviceEventType } from './device-event.constants';

export class IngestDeviceEventDto {
  @ApiProperty({ example: 'gate-reader-01' })
  @IsString()
  @MaxLength(100)
  deviceUid!: string;

  @ApiProperty({ example: 'b4f4a6d77b0f4e2db3f4f3d0c2a7b5f1' })
  @IsString()
  @MaxLength(255)
  secret!: string;

  @ApiProperty({ enum: DEVICE_EVENT_TYPES })
  @IsIn(DEVICE_EVENT_TYPES)
  eventType!: DeviceEventType;

  @ApiPropertyOptional({ example: 'scan-123' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  externalEventId?: string;

  @ApiProperty({ example: '2026-04-29T20:55:00.000Z' })
  @IsDateString()
  occurredAt!: string;

  @ApiProperty({ example: 'device:gate-reader-01:scan-123:1' })
  @IsString()
  @MaxLength(255)
  idempotencyKey!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  payload!: Record<string, unknown>;
}
