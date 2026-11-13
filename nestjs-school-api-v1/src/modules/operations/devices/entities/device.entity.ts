import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeviceLocationType } from '@prisma/client';
import { DEVICE_STATUSES, DEVICE_TYPES, DeviceStatus, DeviceType } from '../dto/device.constants';

export class DeviceEntity {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional()
  schoolId?: string | null;

  @ApiProperty()
  deviceUid!: string;

  @ApiPropertyOptional({ enum: DEVICE_TYPES })
  deviceType?: DeviceType | null;

  @ApiPropertyOptional({ enum: DeviceLocationType })
  locationType?: DeviceLocationType | null;

  @ApiPropertyOptional()
  locationId?: string | null;

  @ApiPropertyOptional({ enum: DEVICE_STATUSES })
  status?: DeviceStatus;

  @ApiPropertyOptional()
  lastSeenAt?: string | null;

  @ApiPropertyOptional()
  lastOnline?: string | null;

  @ApiPropertyOptional()
  secretRotatedAt?: string | null;

  @ApiPropertyOptional()
  createdAt?: string | null;

  @ApiPropertyOptional()
  updatedAt?: string | null;
}

export class DeviceProvisioningResponseEntity {
  @ApiProperty({ type: DeviceEntity })
  device!: DeviceEntity;

  @ApiProperty({ description: 'One-time generated device secret' })
  secret!: string;
}

export class DeviceHeartbeatResponseEntity {
  @ApiProperty()
  deviceId!: string;

  @ApiProperty()
  deviceUid!: string;

  @ApiProperty({ enum: DEVICE_STATUSES })
  status!: DeviceStatus;

  @ApiPropertyOptional()
  lastSeenAt?: string | null;
}
