/**
 * Upload Entity
 *
 * Represents the structure of upload data returned from API
 * This matches the Prisma Uploads model
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory, FileAccessLevel } from '../dto/upload-file.dto';

export class Upload {
  @ApiProperty({
    description: 'Unique identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'School ID (null for system-wide files)',
  })
  schoolId: string | null;

  @ApiProperty({
    description: 'Generated unique filename',
    example: 'avatar-abc123-1634567890.jpg',
  })
  fileName: string;

  @ApiProperty({
    description: 'Original filename from user',
    example: 'my-photo.jpg',
  })
  originalName: string;

  @ApiProperty({
    description: 'File MIME type',
    example: 'image/jpeg',
  })
  mimeType: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 1024000,
  })
  size: number;

  @ApiProperty({
    description: 'File extension',
    example: 'jpg',
  })
  extension: string;

  @ApiProperty({
    description: 'Full file path',
    example: '/uploads/users/avatars/avatar-abc123-1634567890.jpg',
  })
  path: string;

  @ApiProperty({
    description: 'Public URL to access file',
    example: 'http://localhost:8000/uploads/users/avatars/avatar-abc123-1634567890.jpg',
  })
  url: string;

  @ApiProperty({
    description: 'Storage provider',
    example: 'local',
  })
  storageProvider: string;

  @ApiProperty({
    description: 'File category',
    enum: FileCategory,
  })
  category: FileCategory;

  @ApiProperty({
    description: 'Access level',
    enum: FileAccessLevel,
  })
  accessLevel: FileAccessLevel;

  @ApiPropertyOptional({
    description: 'Related entity name',
    example: 'users',
  })
  relatedEntity: string | null;

  @ApiPropertyOptional({
    description: 'Related entity ID',
  })
  relatedEntityId: string | null;

  @ApiPropertyOptional({
    description: 'Image width in pixels',
  })
  width: number | null;

  @ApiPropertyOptional({
    description: 'Image height in pixels',
  })
  height: number | null;

  @ApiPropertyOptional({
    description: 'Thumbnail path',
  })
  thumbnailPath: string | null;

  @ApiPropertyOptional({
    description: 'Thumbnail URL',
  })
  thumbnailUrl: string | null;

  @ApiProperty({
    description: 'User who uploaded the file',
  })
  uploadedBy: string;

  @ApiProperty({
    description: 'Upload timestamp',
  })
  uploadedAt: Date;

  @ApiProperty({
    description: 'Is file deleted',
  })
  isDeleted: boolean;

  @ApiPropertyOptional({
    description: 'Deletion timestamp',
  })
  deletedAt: Date | null;

  @ApiPropertyOptional({
    description: 'User who deleted the file',
  })
  deletedBy: string | null;

  @ApiProperty({
    description: 'Creation timestamp',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
  })
  updatedAt: Date;
}
