/**
 * Query Uploads DTO
 *
 * Used for filtering and searching uploads
 */

import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { FileCategory, FileAccessLevel, UPLOAD_RELATED_ENTITIES } from './upload-file.dto';

const parseBooleanQuery = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return value;
  if (value.toLowerCase() === 'true') return true;
  if (value.toLowerCase() === 'false') return false;
  return value;
};

export class QueryUploadsDto {
  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    default: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    example: 10,
    default: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Filter by file category',
    enum: FileCategory,
  })
  @IsEnum(FileCategory)
  @IsOptional()
  category?: FileCategory;

  @ApiPropertyOptional({
    description: 'Filter by access level',
    enum: FileAccessLevel,
  })
  @IsEnum(FileAccessLevel)
  @IsOptional()
  accessLevel?: FileAccessLevel;

  @ApiPropertyOptional({
    description: 'Filter by related entity',
    example: 'users',
  })
  @IsString()
  @IsIn(UPLOAD_RELATED_ENTITIES)
  @IsOptional()
  relatedEntity?: string;

  @ApiPropertyOptional({
    description: 'Filter by related entity ID',
  })
  @IsUUID()
  @IsOptional()
  relatedEntityId?: string;

  @ApiPropertyOptional({
    description: 'Filter by uploader user ID',
  })
  @IsUUID()
  @IsOptional()
  uploadedBy?: string;

  @ApiPropertyOptional({
    description: 'Include deleted files',
    default: false,
  })
  @Transform(parseBooleanQuery)
  @IsBoolean()
  @IsOptional()
  includeDeleted?: boolean = false;
}
