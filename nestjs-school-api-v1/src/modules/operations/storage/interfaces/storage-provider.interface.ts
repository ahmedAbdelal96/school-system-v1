import { Readable } from 'stream';

/**
 * Storage Provider Interface
 *
 * This is an abstract interface that defines the contract for any storage provider.
 * By using this interface, we can easily switch between different storage providers
 * (Local, S3, Azure, Google Cloud) without changing the business logic.
 *
 * This follows the Dependency Inversion Principle - we depend on abstractions, not concrete implementations.
 */

export interface UploadOptions {
  // The folder path where file should be stored (e.g., "users/avatars")
  folder: string;

  // Original filename from the user (e.g., "profile-photo.jpg")
  originalName: string;

  // Whether to generate a thumbnail for images
  generateThumbnail?: boolean;

  // Whether to compress the image
  compress?: boolean;

  // Whether the file should be publicly accessible
  isPublic?: boolean;
}

export interface UploadResult {
  // Generated unique filename (e.g., "avatar-uuid-1234567890.jpg")
  fileName: string;

  // Full path where file is stored on disk/cloud
  path: string;

  // Public URL to access the file
  url: string;

  // File size in bytes
  size: number;

  // File MIME type (e.g., "image/jpeg")
  mimeType: string;

  // Storage provider used (e.g., "local", "s3")
  provider: string;

  // Thumbnail path (if generated)
  thumbnailPath?: string;

  // Thumbnail URL (if generated)
  thumbnailUrl?: string;

  // Image dimensions (for images only)
  width?: number;
  height?: number;
}

export interface StorageReadResult {
  stream: Readable;
  size: number;
}

/**
 * Abstract interface that all storage providers must implement
 */
export interface IStorageProvider {
  /**
   * Upload a single file to storage
   * @param file - The file buffer to upload
   * @param options - Upload configuration options
   * @returns Upload result with file details
   */
  upload(file: Express.Multer.File, options: UploadOptions): Promise<UploadResult>;

  /**
   * Delete a file from storage
   * @param filePath - Path to the file to delete
   * @returns True if deletion was successful
   */
  delete(filePath: string): Promise<boolean>;

  /** Open a contained file for authenticated application delivery. */
  read(filePath: string): Promise<StorageReadResult>;

  /**
   * Get a signed URL for private file access (useful for S3/Azure)
   * @param filePath - Path to the file
   * @param expiresIn - How long the URL should be valid (in seconds)
   * @returns Temporary signed URL
   */
  getSignedUrl(filePath: string, expiresIn: number): Promise<string>;

  /**
   * Check if a file exists in storage
   * @param filePath - Path to the file
   * @returns True if file exists
   */
  fileExists(filePath: string): Promise<boolean>;
}
