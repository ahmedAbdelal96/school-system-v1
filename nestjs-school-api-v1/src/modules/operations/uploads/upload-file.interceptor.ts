import { FileInterceptor } from '@nestjs/platform-express';

/**
 * Multer must reject an oversized multipart stream before the request is
 * fully buffered. Category-specific limits remain enforced by UploadsService.
 */
export const MAX_UPLOAD_MULTIPART_SIZE_BYTES = 10 * 1024 * 1024;

export function UploadFileInterceptor(fieldName: string) {
  return FileInterceptor(fieldName, {
    limits: { fileSize: MAX_UPLOAD_MULTIPART_SIZE_BYTES },
  });
}
