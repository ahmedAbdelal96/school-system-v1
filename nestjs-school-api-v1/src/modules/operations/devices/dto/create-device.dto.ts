import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DeviceLocationType } from '@prisma/client';
import { DEVICE_STATUSES, DEVICE_TYPES, DeviceStatus, DeviceType } from './device.constants';

export class CreateDeviceDto {
  @ApiProperty({ example: 'gate-reader-01' })
  @IsString()
  @MaxLength(100)
  deviceUid!: string;

  @ApiProperty({ enum: DEVICE_TYPES })
  @IsIn(DEVICE_TYPES)
  deviceType!: DeviceType;

  @ApiPropertyOptional({ enum: DeviceLocationType })
  @IsOptional()
  @IsEnum(DeviceLocationType)
  locationType?: DeviceLocationType;

  @ApiPropertyOptional({ description: 'Optional physical location identifier' })
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @ApiPropertyOptional({ enum: DEVICE_STATUSES, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(DEVICE_STATUSES)
  status?: DeviceStatus;
}
