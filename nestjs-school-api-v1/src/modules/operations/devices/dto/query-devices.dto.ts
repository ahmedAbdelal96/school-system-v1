import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DeviceLocationType } from '@prisma/client';
import { DEVICE_STATUSES, DEVICE_TYPES, DeviceStatus, DeviceType } from './device.constants';

export class QueryDevicesDto {
  @ApiPropertyOptional({ enum: DEVICE_STATUSES })
  @IsOptional()
  @IsIn(DEVICE_STATUSES)
  status?: DeviceStatus;

  @ApiPropertyOptional({ enum: DEVICE_TYPES })
  @IsOptional()
  @IsIn(DEVICE_TYPES)
  deviceType?: DeviceType;

  @ApiPropertyOptional({ enum: DeviceLocationType })
  @IsOptional()
  @IsEnum(DeviceLocationType)
  locationType?: DeviceLocationType;

  @ApiPropertyOptional({ description: 'Search by device UID' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
