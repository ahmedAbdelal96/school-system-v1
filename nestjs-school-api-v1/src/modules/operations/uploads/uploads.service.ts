/**
 * Uploads Service
 *
 * This service handles all business logic for file uploads.
 * It coordinates between storage providers and database operations.
 *
 * Key responsibilities:
 * 1. Validate files before upload
 * 2. Use StorageService to physically store files
 * 3. Save file metadata to database (Prisma)
 * 4. Handle file deletion (soft delete)
 * 5. Retrieve file information
 */

import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { UploadFileDto, FileCategory, FileAccessLevel } from './dto/upload-file.dto';
import { QueryUploadsDto } from './dto/query-uploads.dto';
import { CountersService } from '../../platform/counters/counters.service';
import * as path from 'path';
import { Prisma } from '@prisma/client';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  // Maximum file sizes from environment config
  private readonly maxFileSize: number;
  private readonly maxAvatarSize: number;
  private readonly maxDocumentSize: number;

  // Allowed MIME types
  private readonly allowedImageTypes: string[];
  private readonly allowedDocumentTypes: string[];

  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
    private configService: ConfigService,
    private countersService: CountersService,
  ) {
    // Load configuration values
    this.maxFileSize = this.configService.get<number>('MAX_FILE_SIZE', 5242880); // 5MB default
    this.maxAvatarSize = this.configService.get<number>('MAX_AVATAR_SIZE', 2097152); // 2MB default
    this.maxDocumentSize = this.configService.get<number>('MAX_DOCUMENT_SIZE', 10485760); // 10MB default

    // Parse allowed MIME types from comma-separated string
    this.allowedImageTypes = this.configService
      .get<string>('ALLOWED_IMAGE_TYPES', 'image/jpeg,image/png,image/jpg,image/webp')
      .split(',');

    this.allowedDocumentTypes = this.configService
      .get<string>(
        'ALLOWED_DOCUMENT_TYPES',
        'application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      )
      .split(',');
  }

  /**
   * Upload a single file
   * This is the main method that other modules will call
   */
  async uploadFile(
    file: Express.Multer.File,
    uploadDto: UploadFileDto,
    userId: string,
    schoolId?: string,
  ) {
    // Step 1: Validate the file
    this.validateFile(file, uploadDto.category);

    // Step 2: Determine the folder structure based on category
    const folder = this.getFolderPath(uploadDto.category, uploadDto.relatedEntity);

    // Step 3: Upload file to storage (local or cloud)
    const uploadResult = await this.storageService.upload(file, {
      folder,
      originalName: file.originalname,
      generateThumbnail: uploadDto.generateThumbnail,
      compress: uploadDto.compress,
      isPublic: uploadDto.accessLevel === FileAccessLevel.Public,
    });

    // Step 4: Extract file extension
    const extension = path.extname(file.originalname).substring(1); // Remove the dot

    // Step 5: Save file metadata to database
    const upload = await this.prisma.$transaction(async (tx) => {
      const created = await tx.uploads.create({
        data: {
          schoolId: schoolId || null,
          fileName: uploadResult.fileName,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: uploadResult.size,
          extension,
          path: uploadResult.path,
          url: uploadResult.url,
          storageProvider: uploadResult.provider,
          category: uploadDto.category,
          accessLevel: uploadDto.accessLevel || FileAccessLevel.Private,
          relatedEntity: uploadDto.relatedEntity || null,
          relatedEntityId: uploadDto.relatedEntityId || null,
          width: uploadResult.width || null,
          height: uploadResult.height || null,
          thumbnailPath: uploadResult.thumbnailPath || null,
          thumbnailUrl: uploadResult.thumbnailUrl || null,
          uploadedBy: userId,
          uploadedAt: new Date(),
        },
      });

      if (created.schoolId) {
        await this.countersService.incrementCounters(
          created.schoolId,
          'uploads',
          { total: 1 },
          'list',
          tx as any,
        );
      }

      return created;
    });

    this.logger.log(`File uploaded and saved to database: ${upload.id}`);

    return upload;
  }

  /**
   * Get all uploads with filtering and pagination
   */
  async findAll(query: QueryUploadsDto, schoolId?: string) {
    const { page = 1, limit = 10, includeDeleted, ...filters } = query;

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      isDeleted: includeDeleted ? undefined : false,
    };

    // Add school filter if provided
    if (schoolId) {
      where.schoolId = schoolId;
    }

    // Add other filters
    if (filters.category) where.category = filters.category;
    if (filters.accessLevel) where.accessLevel = filters.accessLevel;
    if (filters.relatedEntity) where.relatedEntity = filters.relatedEntity;
    if (filters.relatedEntityId) where.relatedEntityId = filters.relatedEntityId;
    if (filters.uploadedBy) where.uploadedBy = filters.uploadedBy;

    // Execute query with pagination
    const [uploads, total] = await Promise.all([
      this.prisma.uploads.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          uploader: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.uploads.count({ where }),
    ]);

    return {
      data: uploads,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get uploads stats for dashboard/cards
   */
  async getStats(schoolId?: string) {
    const baseWhere: Prisma.UploadsWhereInput = {
      ...(schoolId ? { schoolId } : {}),
    };

    const [total, active, deleted, totalSize, byCategory] = await Promise.all([
      this.prisma.uploads.count({
        where: baseWhere,
      }),
      this.prisma.uploads.count({
        where: {
          ...baseWhere,
          isDeleted: false,
        },
      }),
      this.prisma.uploads.count({
        where: {
          ...baseWhere,
          isDeleted: true,
        },
      }),
      this.prisma.uploads.aggregate({
        where: {
          ...baseWhere,
          isDeleted: false,
        },
        _sum: {
          size: true,
        },
      }),
      this.prisma.uploads.groupBy({
        by: ['category'],
        where: {
          ...baseWhere,
          isDeleted: false,
        },
        _count: {
          id: true,
        },
      }),
    ]);

    return {
      total,
      active,
      deleted,
      totalSize: totalSize._sum.size || 0,
      provider: this.storageService.getProviderName(),
      byCategory: byCategory.map((item) => ({
        category: item.category,
        count: item._count.id,
      })),
    };
  }

  /**
   * Get a single upload by ID
   */
  async findOne(id: string, schoolId?: string) {
    const upload = await this.prisma.uploads.findFirst({
      where: {
        id,
        isDeleted: false,
        ...(schoolId && { schoolId }),
      },
      include: {
        uploader: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!upload) {
      throw new NotFoundException(`Upload with ID ${id} not found`);
    }

    return upload;
  }

  /**
   * Delete a file (soft delete)
   */
  async remove(id: string, userId: string, schoolId?: string) {
    // Find the upload
    const upload = await this.findOne(id, schoolId);

    // Check if user has permission (either owner or admin)
    // This is a simple check, you can make it more sophisticated
    if (upload.uploadedBy !== userId) {
      throw new ForbiddenException('You can only delete your own uploads');
    }

    // Soft delete in database
    await this.prisma.$transaction(async (tx) => {
      await tx.uploads.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: userId,
        },
      });

      if (upload.schoolId) {
        await this.countersService.incrementCounters(
          upload.schoolId,
          'uploads',
          { total: -1 },
          'list',
          tx as any,
        );
      }
    });

    // Optionally, delete the physical file
    // await this.storageService.delete(upload.path);

    this.logger.log(`Upload soft deleted: ${id}`);

    return { message: 'Upload deleted successfully' };
  }

  /**
   * Permanently delete a file (hard delete)
   * This should be restricted to admins only
   */
  async hardDelete(id: string, schoolId?: string) {
    const upload = await this.prisma.uploads.findUnique({
      where: { id },
    });

    if (!upload || (schoolId && upload.schoolId !== schoolId)) {
      throw new NotFoundException(`Upload with ID ${id} not found`);
    }

    // Delete physical file from storage
    await this.storageService.delete(upload.path);

    // Delete from database
    await this.prisma.$transaction(async (tx) => {
      await tx.uploads.delete({
        where: { id },
      });

      if (upload.schoolId && !upload.isDeleted) {
        await this.countersService.incrementCounters(
          upload.schoolId,
          'uploads',
          { total: -1 },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Upload permanently deleted: ${id}`);

    return { message: 'Upload permanently deleted' };
  }

  /**
   * Restore a soft-deleted upload
   */
  async restore(id: string, userId: string, schoolId?: string) {
    const upload = await this.prisma.uploads.findFirst({
      where: {
        id,
        ...(schoolId ? { schoolId } : {}),
      },
    });

    if (!upload) {
      throw new NotFoundException(`Upload with ID ${id} not found`);
    }

    if (!upload.isDeleted) {
      return { message: 'Upload is already active' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.uploads.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
          deletedBy: null,
        },
      });

      if (upload.schoolId) {
        await this.countersService.incrementCounters(
          upload.schoolId,
          'uploads',
          { total: 1 },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Upload restored: ${id} by user: ${userId}`);

    return { message: 'Upload restored successfully' };
  }

  /**
   * Validate file before upload
   * Checks file size and MIME type
   */
  private validateFile(file: Express.Multer.File, category: FileCategory): void {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Check file size based on category
    let maxSize = this.maxFileSize;

    if (category === FileCategory.Avatar || category === FileCategory.Logo) {
      maxSize = this.maxAvatarSize;
    } else if (category === FileCategory.Document) {
      maxSize = this.maxDocumentSize;
    }

    if (file.size > maxSize) {
      throw new BadRequestException(
        `File size exceeds maximum allowed size of ${this.formatBytes(maxSize)}`,
      );
    }

    // Check MIME type
    if (
      category === FileCategory.Avatar ||
      category === FileCategory.Logo ||
      category === FileCategory.Image
    ) {
      if (!this.allowedImageTypes.includes(file.mimetype)) {
        throw new BadRequestException(
          `Invalid file type. Allowed types: ${this.allowedImageTypes.join(', ')}`,
        );
      }
    } else if (category === FileCategory.Document) {
      if (!this.allowedDocumentTypes.includes(file.mimetype)) {
        throw new BadRequestException(
          `Invalid file type. Allowed types: ${this.allowedDocumentTypes.join(', ')}`,
        );
      }
    }

    this.logger.log(`File validated: ${file.originalname} (${this.formatBytes(file.size)})`);
  }

  /**
   * Determine folder path based on category and entity
   */
  private getFolderPath(category: FileCategory, relatedEntity?: string): string {
    // Create organized folder structure
    const baseFolder = category.toLowerCase();

    if (relatedEntity) {
      return `${relatedEntity}/${baseFolder}`;
    }

    return baseFolder;
  }

  /**
   * Format bytes to human-readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Delete a file by its URL
   * This is useful when updating user/school images
   */
  async deleteFileByUrl(fileUrl: string): Promise<void> {
    if (!fileUrl) {
      return; // Nothing to delete
    }

    this.logger.log(`Attempting to delete file by URL: ${fileUrl}`);

    try {
      // Find the upload record by URL
      const upload = await this.prisma.uploads.findFirst({
        where: { url: fileUrl },
      });

      if (upload) {
        this.logger.log(`Found upload record in database, path: ${upload.path}`);
        // Delete the file physically from storage using the path from database
        const deleted = await this.storageService.delete(upload.path);

        if (deleted) {
          this.logger.log(`✅ Physical file deleted from storage: ${upload.path}`);
        } else {
          this.logger.warn(`⚠️ Physical file not found or already deleted: ${upload.path}`);
        }

        // Always soft delete in database, even if physical file doesn't exist
        // This prevents orphaned database records
        await this.prisma.uploads.update({
          where: { id: upload.id },
          data: {
            deletedAt: new Date(),
            deletedBy: upload.uploadedBy, // Use the original uploader as deleter
          },
        });
        this.logger.log(`✅ Database record marked as deleted: ${fileUrl}`);
      } else {
        // File not in database, try to delete directly from URL
        this.logger.warn(
          `Upload record not found in database for URL: ${fileUrl}, attempting direct file deletion`,
        );

        try {
          // Extract the file path from URL
          // Example URL: http://localhost:8000/uploads/users/avatar/file.jpg
          // Convert to path: uploads/users/avatar/file.jpg
          const urlObj = new URL(fileUrl);
          const relativePath = urlObj.pathname.replace('/uploads/', '');
          const filePath = `uploads/${relativePath}`;

          this.logger.log(`Extracted file path: ${filePath}`);

          const deleted = await this.storageService.delete(filePath);

          if (deleted) {
            this.logger.log(`✅ File deleted directly from path: ${filePath}`);
          } else {
            this.logger.warn(`❌ Failed to delete file directly: ${filePath}`);
          }
        } catch (urlError) {
          // If URL parsing fails, try to extract path manually
          this.logger.warn(`Failed to parse URL, trying manual extraction: ${urlError.message}`);

          // Try to extract path manually
          // Handle both full URLs and relative paths
          let filePath = fileUrl;
          if (fileUrl.includes('/uploads/')) {
            const parts = fileUrl.split('/uploads/');
            filePath = `uploads/${parts[1]}`;
          }

          this.logger.log(`Manual extraction result: ${filePath}`);

          const deleted = await this.storageService.delete(filePath);
          if (deleted) {
            this.logger.log(`✅ File deleted using manual extraction: ${filePath}`);
          } else {
            this.logger.warn(`❌ Failed to delete file using manual extraction: ${filePath}`);
          }
        }
      }
    } catch (error) {
      this.logger.error(`❌ Error deleting file by URL: ${fileUrl}`, error.stack);
      // Don't throw error to prevent update failure
    }
  }
}
