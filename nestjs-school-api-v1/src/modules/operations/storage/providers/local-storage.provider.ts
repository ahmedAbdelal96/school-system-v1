/**
 * Local Storage Provider
 *
 * This provider stores files on the local filesystem.
 * Ideal for development environment and small-scale applications.
 *
 * For production, consider using S3 or cloud storage for better scalability.
 */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotImplementedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import { createReadStream } from 'fs';
import * as path from 'path';
import sharp from 'sharp'; // Import sharp as default export
import { v4 as uuidv4 } from 'uuid';
import {
  IStorageProvider,
  UploadOptions,
  UploadResult,
  StorageReadResult,
} from '../interfaces/storage-provider.interface';

@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);

  // Base directory where all uploads are stored
  private readonly uploadDir: string;
  private readonly uploadRoot: string;

  // Base URL for accessing files (e.g., http://localhost:8000)
  private readonly baseUrl: string;

  constructor(private configService: ConfigService) {
    // Get upload directory from environment variables
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR', 'uploads');
    this.uploadRoot = path.resolve(this.uploadDir);
    this.baseUrl = this.configService.get<string>('FILE_BASE_URL', 'http://localhost:8000');

    // Create the base upload directory if it doesn't exist
    void this.ensureUploadDirExists();
  }

  /**
   * Upload a file to local storage
   */
  async upload(file: Express.Multer.File, options: UploadOptions): Promise<UploadResult> {
    try {
      // Generate a unique filename to avoid conflicts
      const uniqueFileName = this.generateUniqueFileName(file.originalname, options.originalName);

      // Construct the full folder path
      const folderPath = path.join(this.uploadDir, options.folder);
      await this.assertContainedPath(folderPath, true);

      // Ensure the folder exists
      await this.ensureFolderExists(folderPath);

      // Full path where file will be saved
      const filePath = path.join(folderPath, uniqueFileName);

      // Full absolute path
      const absolutePath = await this.assertContainedPath(filePath, true);

      let processedBuffer = file.buffer;
      let width: number | undefined;
      let height: number | undefined;
      let thumbnailPath: string | undefined;
      let thumbnailUrl: string | undefined;

      // If it's an image, process it
      if (this.isImage(file.mimetype)) {
        const imageInfo = await sharp(file.buffer).metadata();
        width = imageInfo.width;
        height = imageInfo.height;

        // Compress image if requested
        if (options.compress) {
          const quality = parseInt(this.configService.get<string>('IMAGE_QUALITY', '85'), 10);
          processedBuffer = await sharp(file.buffer)
            .jpeg({ quality }) // Convert to JPEG and compress
            .toBuffer();

          this.logger.log(`Compressed image: ${uniqueFileName}`);
        }

        // Generate thumbnail if requested
        if (options.generateThumbnail) {
          const thumbnailSize = parseInt(
            this.configService.get<string>('THUMBNAIL_SIZE', '200'),
            10,
          );
          const thumbnailFileName = `thumb_${uniqueFileName}`;
          thumbnailPath = path.join(folderPath, thumbnailFileName);

          await sharp(file.buffer)
            .resize(thumbnailSize, thumbnailSize, {
              fit: 'cover', // Crop to fit
              position: 'center',
            })
            .jpeg({ quality: 80 })
            .toFile(path.resolve(thumbnailPath));

          thumbnailUrl = `${this.baseUrl}/uploads/${options.folder}/${thumbnailFileName}`.replace(
            /\\/g,
            '/',
          );

          this.logger.log(`Generated thumbnail: ${thumbnailFileName}`);
        }
      }

      // Write the file to disk
      await fs.writeFile(absolutePath, processedBuffer);

      // Construct the public URL (add /uploads prefix)
      const url = `${this.baseUrl}/uploads/${options.folder}/${uniqueFileName}`.replace(/\\/g, '/');

      this.logger.log(`File uploaded successfully: ${uniqueFileName}`);

      // Return the upload result
      return {
        fileName: uniqueFileName,
        path: filePath,
        url,
        size: processedBuffer.length,
        mimeType: file.mimetype,
        provider: 'local',
        thumbnailPath,
        thumbnailUrl,
        width,
        height,
      };
    } catch (error) {
      this.logger.error(`Failed to upload file: ${error.message}`, error.stack);
      throw new InternalServerErrorException(`File upload failed: ${error.message}`);
    }
  }

  /**
   * Delete a file from local storage
   */
  async delete(filePath: string): Promise<boolean> {
    const absolutePath = await this.assertContainedPath(filePath, false);

    try {
      this.logger.log(`🗑️ Attempting to delete file: ${filePath}`);
      this.logger.log(`📂 Absolute path: ${absolutePath}`);

      // Check if file exists
      const exists = await this.fileExists(filePath);
      if (!exists) {
        this.logger.warn(`❌ File not found for deletion: ${filePath} (${absolutePath})`);
        return false;
      }

      this.logger.log(`✅ File exists, proceeding with deletion`);

      // Delete the file
      await fs.unlink(absolutePath);
      this.logger.log(`✅ Main file deleted: ${filePath}`);

      // Also delete thumbnail if exists
      const thumbnailPath = this.getThumbnailPath(filePath);
      const thumbnailExists = await this.fileExists(thumbnailPath);
      if (thumbnailExists) {
        const safeThumbnailPath = await this.assertContainedPath(thumbnailPath, false);
        await fs.unlink(safeThumbnailPath);
        this.logger.log(`✅ Thumbnail deleted: ${thumbnailPath}`);
      }

      this.logger.log(`✅ File deletion completed successfully: ${filePath}`);
      return true;
    } catch (error) {
      this.logger.error(`❌ Failed to delete file: ${error.message}`, error.stack);
      return false;
    }
  }

  async read(filePath: string): Promise<StorageReadResult> {
    const absolutePath = await this.assertContainedPath(filePath, false);
    const stats = await fs.stat(absolutePath);
    if (!stats.isFile()) {
      throw new BadRequestException('Stored path is not a file');
    }

    return { stream: createReadStream(absolutePath), size: stats.size };
  }

  /**
   * Get a signed URL (not really needed for local storage, just returns the file path)
   * This is here to maintain the interface compatibility with cloud providers
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getSignedUrl(_filePath: string, _expiresIn: number): Promise<string> {
    return Promise.reject(
      new NotImplementedException(
        'Local storage does not provide signed URLs; use the authenticated upload delivery endpoint',
      ),
    );
  }

  /**
   * Check if a file exists on disk
   */
  async fileExists(filePath: string): Promise<boolean> {
    const absolutePath = await this.assertContainedPath(filePath, false);
    try {
      await fs.access(absolutePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Generate a unique filename using UUID and timestamp
   * Format: prefix-uuid-timestamp.extension
   */
  private generateUniqueFileName(originalName: string, preferredName?: string): string {
    // Use preferred name if provided, otherwise use original name
    const baseName = preferredName || originalName;

    // Extract file extension
    const ext = path.extname(baseName).toLowerCase();

    // Get name without extension
    const nameWithoutExt = path.basename(baseName, ext);

    // Sanitize the name (remove special characters, spaces)
    const sanitizedName = nameWithoutExt
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-') // Replace special chars with dash
      .replace(/-+/g, '-') // Replace multiple dashes with single dash
      .substring(0, 50); // Limit length

    // Generate unique filename: name-uuid-timestamp.ext
    const uuid = uuidv4().substring(0, 8); // Use first 8 chars of UUID
    const timestamp = Date.now();

    return `${sanitizedName}-${uuid}-${timestamp}${ext}`;
  }

  /**
   * Check if MIME type is an image
   */
  private isImage(mimeType: string): boolean {
    return mimeType.startsWith('image/');
  }

  /**
   * Get thumbnail path from original file path
   */
  private getThumbnailPath(filePath: string): string {
    const dir = path.dirname(filePath);
    const fileName = path.basename(filePath);
    return path.join(dir, `thumb_${fileName}`);
  }

  /**
   * Ensure the base upload directory exists
   */
  private async ensureUploadDirExists(): Promise<void> {
    try {
      await fs.access(this.uploadRoot);
      await this.assertContainedPath(this.uploadRoot, false);
    } catch {
      await fs.mkdir(this.uploadRoot, { recursive: true });
      this.logger.log(`Created upload directory: ${this.uploadRoot}`);
    }
  }

  /**
   * Ensure a specific folder exists within the upload directory
   */
  private async ensureFolderExists(folderPath: string): Promise<void> {
    await this.assertContainedPath(folderPath, true);
    try {
      await fs.access(folderPath);
    } catch {
      await fs.mkdir(folderPath, { recursive: true });
      this.logger.log(`Created folder: ${folderPath}`);
    }
  }

  private async assertContainedPath(filePath: string, allowMissing: boolean): Promise<string> {
    if (!filePath || filePath.includes('\0')) {
      throw new BadRequestException('Invalid storage path');
    }

    let decodedPath = filePath;
    try {
      decodedPath = decodeURIComponent(filePath);
    } catch {
      throw new BadRequestException('Invalid storage path');
    }

    const absolutePath = path.resolve(decodedPath);
    const relativePath = path.relative(this.uploadRoot, absolutePath);
    if (
      relativePath === '..' ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      throw new BadRequestException('Storage path is outside the configured upload root');
    }

    let existingPath = absolutePath;
    while (true) {
      try {
        const realExistingPath = await fs.realpath(existingPath);
        const realRoot = await fs.realpath(this.uploadRoot);
        const realRelativePath = path.relative(realRoot, realExistingPath);
        if (
          realRelativePath === '..' ||
          realRelativePath.startsWith(`..${path.sep}`) ||
          path.isAbsolute(realRelativePath)
        ) {
          throw new BadRequestException('Storage path resolves outside the configured upload root');
        }
        return absolutePath;
      } catch (error) {
        if (!allowMissing || (error as NodeJS.ErrnoException).code !== 'ENOENT') {
          if (error instanceof BadRequestException) throw error;
          throw error;
        }
        const parent = path.dirname(existingPath);
        if (parent === existingPath) throw new BadRequestException('Invalid storage path');
        existingPath = parent;
      }
    }
  }
}
