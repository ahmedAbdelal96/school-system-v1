import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsEnum,
  IsString,
  IsBoolean,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsIn,
  MaxLength,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { MaterialType } from '../../../../shared/constants/material-types.enum';

export class QuerySubjectMaterialsDto {
  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 10,
    default: 10,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Filter by subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({
    description: 'Filter by teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Filter by material type',
    enum: MaterialType,
    example: MaterialType.PDF,
  })
  @IsOptional()
  @IsEnum(MaterialType)
  materialType?: MaterialType;

  @ApiPropertyOptional({
    description: 'Search in title and description',
    example: 'algebra',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by visibility',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isVisible?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by upload date from',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  uploadedFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter by upload date to',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  uploadedTo?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'uploadedAt',
    enum: [
      'uploadedAt',
      'title',
      'materialType',
      'isVisible',
      'viewCount',
      'downloadCount',
      'createdAt',
      'updatedAt',
    ],
  })
  @IsOptional()
  @IsIn([
    'uploadedAt',
    'title',
    'materialType',
    'isVisible',
    'viewCount',
    'downloadCount',
    'createdAt',
    'updatedAt',
  ])
  sortBy?:
    | 'uploadedAt'
    | 'title'
    | 'materialType'
    | 'isVisible'
    | 'viewCount'
    | 'downloadCount'
    | 'createdAt'
    | 'updatedAt' = 'uploadedAt';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
