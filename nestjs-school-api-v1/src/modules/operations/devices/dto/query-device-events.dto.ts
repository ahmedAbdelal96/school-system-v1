import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DEVICE_EVENT_STATUSES, DEVICE_EVENT_TYPES, DeviceEventStatus, DeviceEventType } from './device-event.constants';

export class QueryDeviceEventsDto {
  @ApiPropertyOptional({ enum: DEVICE_EVENT_TYPES })
  @IsOptional()
  @IsIn(DEVICE_EVENT_TYPES)
  eventType?: DeviceEventType;

  @ApiPropertyOptional({ enum: DEVICE_EVENT_STATUSES })
  @IsOptional()
  @IsIn(DEVICE_EVENT_STATUSES)
  status?: DeviceEventStatus;

  @ApiPropertyOptional({ description: 'Filter by device ID' })
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  @ApiPropertyOptional({ description: 'Filter from date (inclusive)' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: 'Filter to date (inclusive)' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: 'Search by external event id' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  externalEventId?: string;
}
