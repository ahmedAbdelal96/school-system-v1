/**
 * Storage Service
 *
 * This is the main service that other modules will use to interact with file storage.
 * It acts as a facade that delegates to the appropriate storage provider based on configuration.
 *
 * This service abstracts away the storage implementation details, making it easy to:
 * 1. Switch between storage providers (local, S3, Azure)
 * 2. Add new storage providers without changing existing code
 * 3. Test file operations by mocking this service
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalStorageProvider } from './providers/local-storage.provider';
import {
  IStorageProvider,
  UploadOptions,
  UploadResult,
  StorageReadResult,
} from './interfaces/storage-provider.interface';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  // The active storage provider (can be local, S3, Azure, etc.)
  private readonly provider: IStorageProvider;

  constructor(
    private configService: ConfigService,
    private localStorageProvider: LocalStorageProvider,
    // Inject other providers here when added:
    // private s3StorageProvider: S3StorageProvider,
    // private azureStorageProvider: AzureStorageProvider,
  ) {
    // Determine which storage provider to use based on environment variable
    const storageProvider = this.configService.get<string>('STORAGE_PROVIDER', 'local');

    // Select the appropriate provider
    switch (storageProvider.toLowerCase()) {
      case 'local':
        this.provider = this.localStorageProvider;
        this.logger.log('Using Local Storage Provider');
        break;

      // Add more cases for other providers:
      // case 's3':
      //   this.provider = this.s3StorageProvider;
      //   this.logger.log('Using AWS S3 Storage Provider');
      //   break;

      // case 'azure':
      //   this.provider = this.azureStorageProvider;
      //   this.logger.log('Using Azure Blob Storage Provider');
      //   break;

      default:
        // Default to local storage if unknown provider
        this.provider = this.localStorageProvider;
        this.logger.warn(
          `Unknown storage provider: ${storageProvider}. Falling back to local storage.`,
        );
    }
  }

  /**
   * Upload a file using the configured storage provider
   * @param file - The file to upload (from multer)
   * @param options - Upload configuration options
   * @returns Upload result with file details
   */
  async upload(file: Express.Multer.File, options: UploadOptions): Promise<UploadResult> {
    this.logger.log(`Uploading file: ${file.originalname} to ${options.folder}`);
    return await this.provider.upload(file, options);
  }

  /**
   * Delete a file from storage
   * @param filePath - Path to the file to delete
   * @returns True if deletion was successful
   */
  async delete(filePath: string): Promise<boolean> {
    this.logger.log(`Deleting file: ${filePath}`);
    return await this.provider.delete(filePath);
  }

  async read(filePath: string): Promise<StorageReadResult> {
    return await this.provider.read(filePath);
  }

  /**
   * Get a signed URL for accessing a private file
   * @param filePath - Path to the file
   * @param expiresIn - How long the URL should be valid (in seconds)
   * @returns Temporary URL to access the file
   */
  async getSignedUrl(filePath: string, expiresIn: number = 3600): Promise<string> {
    return await this.provider.getSignedUrl(filePath, expiresIn);
  }

  /**
   * Check if a file exists in storage
   * @param filePath - Path to the file
   * @returns True if file exists
   */
  async fileExists(filePath: string): Promise<boolean> {
    return await this.provider.fileExists(filePath);
  }

  /**
   * Get the name of the currently active storage provider
   * Useful for debugging and logging
   */
  getProviderName(): string {
    return this.configService.get<string>('STORAGE_PROVIDER', 'local');
  }
}
