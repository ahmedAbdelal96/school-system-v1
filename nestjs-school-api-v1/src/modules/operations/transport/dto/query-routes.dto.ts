import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryBusRoutesDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search in route name, Arabic name, and description',
    example: 'Red',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by bus' })
  @IsOptional()
  @IsUUID()
  busId?: string;

  @ApiPropertyOptional({ description: 'Filter assigned/unassigned routes' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  assigned?: boolean;

  @ApiPropertyOptional({ description: 'Filter by activation state' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Include bus relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeBus?: boolean;

  @ApiPropertyOptional({ description: 'Include students relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeStudents?: boolean;

  @ApiPropertyOptional({ description: 'Include student count relation' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeStudentCount?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['name', 'estimatedTime', 'isActive', 'createdAt', 'updatedAt'],
    example: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'estimatedTime', 'isActive', 'createdAt', 'updatedAt'])
  sortBy?: 'name' | 'estimatedTime' | 'isActive' | 'createdAt' | 'updatedAt' = 'name';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    example: 'asc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'asc';
}
