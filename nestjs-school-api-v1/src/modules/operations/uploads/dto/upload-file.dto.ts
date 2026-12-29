/**
 * Upload File DTO (Data Transfer Object)
 *
 * This DTO defines the structure of data when uploading a file.
 * It includes validation rules and API documentation using Swagger decorators.
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, IsBoolean, IsUUID, IsIn } from 'class-validator';

// Enum for file categories - matches Prisma schema
export enum FileCategory {
  Avatar = 'Avatar',
  Logo = 'Logo',
  Document = 'Document',
  Image = 'Image',
  Video = 'Video',
  Audio = 'Audio',
  Other = 'Other',
}

// Enum for file access levels - matches Prisma schema
export enum FileAccessLevel {
  Public = 'Public',
  Private = 'Private',
  School = 'School',
  Authorized = 'Authorized',
}

export const UPLOAD_RELATED_ENTITIES = [
  'users',
  'schools',
  'students',
  'complaints',
  'absenceRequests',
  'leaves',
  'partners',
  'homework',
] as const;

export class UploadFileDto {
  @ApiProperty({
    description: 'File category (avatar, logo, document, etc.)',
    enum: FileCategory,
    example: FileCategory.Avatar,
  })
  @IsEnum(FileCategory)
  category: FileCategory;

  @ApiPropertyOptional({
    description: 'Access level for the file',
    enum: FileAccessLevel,
    default: FileAccessLevel.Private,
  })
  @IsEnum(FileAccessLevel)
  @IsOptional()
  accessLevel?: FileAccessLevel = FileAccessLevel.Private;

  @ApiPropertyOptional({
    description: 'Entity this file belongs to (users, schools, students, etc.)',
    example: 'users',
  })
  @IsString()
  @IsIn(UPLOAD_RELATED_ENTITIES)
  @IsOptional()
  relatedEntity?: string;

  @ApiPropertyOptional({
    description: 'ID of the related entity',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  relatedEntityId?: string;

  @ApiPropertyOptional({
    description: 'Generate thumbnail for images',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  generateThumbnail?: boolean = true;

  @ApiPropertyOptional({
    description: 'Compress images to reduce file size',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  compress?: boolean = true;
}
