import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DEVICE_EVENT_STATUSES, DEVICE_EVENT_TYPES, DeviceEventStatus, DeviceEventType } from '../dto/device-event.constants';

export class DeviceEventEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  deviceId!: string;

  @ApiPropertyOptional()
  deviceUid?: string | null;

  @ApiProperty({ enum: DEVICE_EVENT_TYPES })
  eventType!: DeviceEventType;

  @ApiPropertyOptional()
  externalEventId?: string | null;

  @ApiProperty()
  occurredAt!: string;

  @ApiProperty()
  receivedAt!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: Record<string, unknown>;

  @ApiProperty({ enum: DEVICE_EVENT_STATUSES })
  status!: DeviceEventStatus;

  @ApiProperty()
  idempotencyKey!: string;

  @ApiPropertyOptional()
  errorReason?: string | null;

  @ApiPropertyOptional()
  processedAt?: string | null;

  @ApiPropertyOptional()
  createdAt?: string | null;
}
