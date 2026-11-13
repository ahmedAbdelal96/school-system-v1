import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryBusesDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'General search in bus number, plate number, model, driver name, or phone',
    example: 'B-001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Search by bus number', example: 'B-001' })
  @IsOptional()
  @IsString()
  busNumber?: string;

  @ApiPropertyOptional({ description: 'Filter by driver id' })
  @IsOptional()
  @IsUUID()
  driverId?: string;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['Active', 'Inactive', 'Maintenance'],
  })
  @IsOptional()
  @IsIn(['Active', 'Inactive', 'Maintenance'])
  status?: string;

  @ApiPropertyOptional({ description: 'Filter assigned/unassigned buses' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  assigned?: boolean;

  @ApiPropertyOptional({ description: 'Include driver relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeDriver?: boolean;

  @ApiPropertyOptional({ description: 'Include route relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeRoutes?: boolean;

  @ApiPropertyOptional({ description: 'Include supervisors relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeSupervisors?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['busNumber', 'status', 'capacity', 'createdAt', 'updatedAt'],
    example: 'createdAt',
  })
  @IsOptional()
  @IsIn(['busNumber', 'status', 'capacity', 'createdAt', 'updatedAt'])
  sortBy?: 'busNumber' | 'status' | 'capacity' | 'createdAt' | 'updatedAt' = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    example: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
