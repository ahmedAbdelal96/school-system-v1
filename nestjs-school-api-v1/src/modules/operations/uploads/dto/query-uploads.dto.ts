/**
 * Query Uploads DTO
 *
 * Used for filtering and searching uploads
 */

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { FileCategory, FileAccessLevel } from './upload-file.dto';

export class QueryUploadsDto {
  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    default: 1,
  })
  @Type(() => Number)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    example: 10,
    default: 10,
  })
  @Type(() => Number)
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
  @Type(() => Boolean)
  @IsOptional()
  includeDeleted?: boolean = false;
}
