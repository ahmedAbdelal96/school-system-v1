import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QuerySecurityFailedLoginsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'General search on email/ip/reason' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by email' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  email?: string;

  @ApiPropertyOptional({ description: 'Filter by IP address' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  ipAddress?: string;

  @ApiPropertyOptional({ description: 'Filter from this date (ISO)' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Filter until this date (ISO)' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class QueryLockedUsersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'General search on fullName/email/phone' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
