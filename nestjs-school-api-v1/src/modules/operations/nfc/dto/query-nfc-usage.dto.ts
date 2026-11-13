import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';
import { CARD_USAGE_TYPES, CardUsageType } from './nfc.constants';

export class QueryNfcUsageDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Filter by tag UID',
    example: 'CARD-2026-0001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tagUid?: string;

  @ApiPropertyOptional({
    description: 'Filter by device ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  @ApiPropertyOptional({
    description: 'Usage type',
    enum: CARD_USAGE_TYPES,
  })
  @IsOptional()
  @IsIn(CARD_USAGE_TYPES)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  usageType?: CardUsageType;

  @ApiPropertyOptional({
    description: 'Start date filter',
    example: '2026-04-29T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'from must be a valid ISO 8601 date string' })
  from?: string;

  @ApiPropertyOptional({
    description: 'End date filter',
    example: '2026-04-29T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'to must be a valid ISO 8601 date string' })
  to?: string;
}
