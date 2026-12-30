import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { StorageService } from '../storage/storage.service';
import { UploadFileDto, FileCategory, FileAccessLevel } from './dto/upload-file.dto';
import { QueryUploadsDto } from './dto/query-uploads.dto';
import { CountersService } from '../../platform/counters/counters.service';
import { UploadActor, UploadsAccessPolicyService } from './uploads-access-policy.service';
import * as path from 'path';
import { Prisma } from '@prisma/client';
import { StorageReadResult } from '../storage/interfaces/storage-provider.interface';
import sharp from 'sharp';

type UploadRecord = Prisma.UploadsGetPayload<Record<string, never>>;

export interface UploadDeliveryPolicy {
  disposition: 'inline' | 'attachment';
  responseMimeType: string;
  cacheControl: string;
  contentSecurityPolicy: string;
}

const SAFE_INLINE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const SAFE_ATTACHMENT_MIME_TYPES = new Set([
  'application/octet-stream',
  'application/json',
  'application/zip',
  'text/plain',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'video/mp4',
  'video/ogg',
  'video/webm',
]);
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
]);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/ogg', 'video/webm']);
const ALLOWED_OTHER_TYPES = new Set([
  'application/json',
  'application/octet-stream',
  'application/zip',
  'text/plain',
]);

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private readonly maxFileSize: number;
  private readonly maxAvatarSize: number;
  private readonly maxDocumentSize: number;
  private readonly allowedImageTypes: string[];
  private readonly allowedDocumentTypes: string[];
  private readonly fileBaseUrl: string;
  private readonly apiPrefix: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly configService: ConfigService,
    private readonly countersService: CountersService,
    private readonly accessPolicy: UploadsAccessPolicyService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.maxFileSize = this.configService.get<number>('MAX_FILE_SIZE', 5242880);
    this.maxAvatarSize = this.configService.get<number>('MAX_AVATAR_SIZE', 2097152);
    this.maxDocumentSize = this.configService.get<number>('MAX_DOCUMENT_SIZE', 10485760);
    this.allowedImageTypes = this.configService
      .get<string>('ALLOWED_IMAGE_TYPES', 'image/jpeg,image/png,image/jpg,image/webp')
      .split(',')
      .map((type) => type.trim().toLowerCase());
    this.allowedDocumentTypes = this.configService
      .get<string>(
        'ALLOWED_DOCUMENT_TYPES',
        'application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      )
      .split(',')
      .map((type) => type.trim().toLowerCase());
    this.fileBaseUrl = this.configService.get<string>('FILE_BASE_URL', '').replace(/\/$/, '');
    this.apiPrefix = this.configService
      .get<string>('API_PREFIX', 'api/v1')
      .replace(/^\/+|\/+$/g, '');
  }

  async uploadFile(
    file: Express.Multer.File,
    uploadDto: UploadFileDto,
    userId: string,
    schoolId: string | undefined,
    actor?: UploadActor,
  ) {
    if (!schoolId) throw new ForbiddenException('A valid school context is required');
    if (actor) this.accessPolicy.assertCanUpload(actor, schoolId);

    await this.validateFile(file, uploadDto.category);
    await this.assertRelatedEntity(uploadDto, schoolId);
    if (actor) await this.accessPolicy.assertCanAssociate(actor, uploadDto, schoolId);

    if (
      uploadDto.accessLevel === FileAccessLevel.Public &&
      !this.accessPolicy.isPublicBranding(uploadDto.category, uploadDto.relatedEntity ?? null)
    ) {
      throw new BadRequestException('Only explicitly linked school branding can be public');
    }

    const uploadResult = await this.storageService.upload(file, {
      folder: this.getFolderPath(uploadDto.category, uploadDto.relatedEntity),
      originalName: file.originalname,
      generateThumbnail: uploadDto.generateThumbnail,
      compress: uploadDto.compress,
      isPublic: uploadDto.accessLevel === FileAccessLevel.Public,
    });

    try {
      const upload = await this.prisma.$transaction(async (tx) => {
        const created = await tx.uploads.create({
          data: {
            schoolId,
            fileName: uploadResult.fileName,
            originalName: file.originalname,
            mimeType: uploadResult.mimeType,
            size: uploadResult.size,
            extension: path.extname(uploadResult.fileName).substring(1).toLowerCase(),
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
        await this.countersService.incrementCounters(
          schoolId,
          'uploads',
          { total: 1 },
          'list',
          tx as any,
        );
        return created;
      });

      this.logger.log(`File uploaded and saved to database: ${upload.id}`);
      return this.toSafeResponse(upload);
    } catch (error) {
      await this.storageService.delete(uploadResult.path).catch((cleanupError) => {
        this.logger.error(`Failed to clean up upload ${uploadResult.fileName}`, cleanupError.stack);
      });
      throw error;
    }
  }

  async findAll(query: QueryUploadsDto, actor: UploadActor, schoolId?: string | null) {
    const includeDeleted = query.includeDeleted === true;
    this.accessPolicy.assertCanList(actor, schoolId, includeDeleted);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.UploadsWhereInput = {
      schoolId: schoolId as string,
      isDeleted: includeDeleted ? undefined : false,
      ...(query.category ? { category: query.category } : {}),
      ...(query.accessLevel ? { accessLevel: query.accessLevel } : {}),
      ...(query.relatedEntity ? { relatedEntity: query.relatedEntity } : {}),
      ...(query.relatedEntityId ? { relatedEntityId: query.relatedEntityId } : {}),
      ...(query.uploadedBy ? { uploadedBy: query.uploadedBy } : {}),
    };

    const skip = (page - 1) * limit;
    const [uploads, total] = await Promise.all([
      this.prisma.uploads.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.uploads.count({ where }),
    ]);

    return {
      data: uploads.map((upload) => this.toSafeResponse(upload)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getStats(actor: UploadActor, schoolId?: string | null) {
    this.accessPolicy.assertCanList(actor, schoolId, false);
    const baseWhere: Prisma.UploadsWhereInput = { schoolId: schoolId as string };
    const [total, active, deleted, totalSize, byCategory] = await Promise.all([
      this.prisma.uploads.count({ where: baseWhere }),
      this.prisma.uploads.count({ where: { ...baseWhere, isDeleted: false } }),
      this.prisma.uploads.count({ where: { ...baseWhere, isDeleted: true } }),
      this.prisma.uploads.aggregate({
        where: { ...baseWhere, isDeleted: false },
        _sum: { size: true },
      }),
      this.prisma.uploads.groupBy({
        by: ['category'],
        where: { ...baseWhere, isDeleted: false },
        _count: { id: true },
      }),
    ]);

    return {
      total,
      active,
      deleted,
      totalSize: totalSize._sum.size || 0,
      provider: this.storageService.getProviderName(),
      byCategory: byCategory.map((item) => ({ category: item.category, count: item._count.id })),
    };
  }

  async findOne(id: string, actor: UploadActor, schoolId?: string | null) {
    const upload = await this.prisma.uploads.findFirst({
      where: { id, schoolId: schoolId as string, isDeleted: false },
    });
    if (!upload) throw new NotFoundException('Upload not found');
    await this.accessPolicy.assertCanRead(upload, actor, schoolId);
    return this.toSafeResponse(upload);
  }

  async getContent(
    id: string,
    actor: UploadActor,
    schoolId: string | null | undefined,
    thumbnail = false,
  ): Promise<StorageReadResult & UploadDeliveryPolicy & { mimeType: string; fileName: string }> {
    const upload = await this.prisma.uploads.findFirst({
      where: { id, schoolId: schoolId as string, isDeleted: false },
    });
    if (!upload) throw new NotFoundException('Upload not found');
    await this.accessPolicy.assertCanRead(upload, actor, schoolId);
    const filePath = thumbnail ? upload.thumbnailPath : upload.path;
    if (!filePath) throw new NotFoundException('Upload content not found');
    const stored = await this.storageService.read(filePath);
    const delivery = this.getDeliveryPolicy(
      upload.category as FileCategory,
      thumbnail ? 'image/jpeg' : upload.mimeType,
      false,
      thumbnail,
    );
    return {
      ...stored,
      ...delivery,
      mimeType: delivery.responseMimeType,
      fileName: upload.originalName,
    };
  }

  async getPublicContent(
    id: string,
    thumbnail = false,
  ): Promise<StorageReadResult & UploadDeliveryPolicy & { mimeType: string; fileName: string }> {
    // Public branding delivery: narrowed by id + Public access level +
    // assertPublicDelivery policy check, under a narrow system scope
    // (system uploads may have no school).
    const loadPublic = async () => {
      const found = await this.prisma.uploads.findFirst({
        where: { id, isDeleted: false, accessLevel: FileAccessLevel.Public },
      });
      if (!found) throw new NotFoundException('Upload not found');
      await this.accessPolicy.assertPublicDelivery(found);
      return found;
    };
    const upload = this.tenantContext
      ? await this.tenantContext.runAsSystem(
          loadPublic,
          'public upload delivery by id with Public access level',
        )
      : await loadPublic();
    const filePath = thumbnail ? upload.thumbnailPath : upload.path;
    if (!filePath) throw new NotFoundException('Upload content not found');
    const stored = await this.storageService.read(filePath);
    const delivery = this.getDeliveryPolicy(
      upload.category as FileCategory,
      thumbnail ? 'image/jpeg' : upload.mimeType,
      true,
      thumbnail,
    );
    return {
      ...stored,
      ...delivery,
      mimeType: delivery.responseMimeType,
      fileName: upload.originalName,
    };
  }

  async remove(id: string, actor: UploadActor, schoolId?: string | null) {
    const upload = await this.getRawActiveUpload(id, schoolId);
    await this.accessPolicy.assertCanMutate(upload, actor, 'soft-delete', schoolId);
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.uploads.updateMany({
        where: { id, schoolId: schoolId as string, isDeleted: false },
        data: { isDeleted: true, deletedAt: new Date(), deletedBy: actor.sub },
      });
      if (result.count !== 1) throw new NotFoundException('Upload not found');
      await this.countersService.incrementCounters(
        schoolId as string,
        'uploads',
        { total: -1 },
        'list',
        tx as any,
      );
    });
    this.logger.log(`Upload soft deleted: ${id}`);
    return { message: 'Upload deleted successfully' };
  }

  async restore(id: string, actor: UploadActor, schoolId?: string | null) {
    const upload = await this.prisma.uploads.findFirst({
      where: { id, schoolId: schoolId as string, isDeleted: true },
    });
    if (!upload) throw new NotFoundException('Upload not found');
    await this.accessPolicy.assertCanMutate(upload, actor, 'restore', schoolId);
    if (!(await this.storageService.fileExists(upload.path))) {
      throw new NotFoundException('Stored file is no longer available');
    }

    await this.prisma.$transaction(async (tx) => {
      const result = await tx.uploads.updateMany({
        where: { id, schoolId: schoolId as string, isDeleted: true },
        data: { isDeleted: false, deletedAt: null, deletedBy: null },
      });
      if (result.count !== 1) throw new NotFoundException('Upload not found');
      await this.countersService.incrementCounters(
        schoolId as string,
        'uploads',
        { total: 1 },
        'list',
        tx as any,
      );
    });
    this.logger.log(`Upload restored: ${id} by user: ${actor.sub}`);
    return { message: 'Upload restored successfully' };
  }

  async hardDelete(id: string, actor: UploadActor, schoolId?: string | null) {
    const upload = await this.prisma.uploads.findFirst({
      where: { id, schoolId: schoolId as string },
    });
    if (!upload) throw new NotFoundException('Upload not found');
    await this.accessPolicy.assertCanMutate(upload, actor, 'hard-delete', schoolId);

    await this.markStorageCleanupPending(upload, actor, schoolId);
    await this.deletePhysicalFiles(upload);
    await this.prisma.$transaction(async (tx) => {
      await tx.uploads.delete({ where: { id } });
    });
    this.logger.log(`Upload permanently deleted: ${id}`);
    return { message: 'Upload permanently deleted' };
  }

  async deleteFileByUrl(
    fileUrl: string,
    actor?: UploadActor,
    schoolId?: string | null,
  ): Promise<void> {
    if (!fileUrl) return;
    const uploadId = this.extractUploadId(fileUrl);
    const upload = uploadId
      ? await this.prisma.uploads.findFirst({
          where: { id: uploadId, ...(schoolId ? { schoolId } : {}) },
        })
      : await this.prisma.uploads.findFirst({
          where: { url: fileUrl, ...(schoolId ? { schoolId } : {}) },
        });
    if (!upload) return;
    if (!actor) throw new ForbiddenException('An authenticated actor is required for file cleanup');
    await this.accessPolicy.assertCanMutate(
      upload,
      actor,
      'soft-delete',
      schoolId ?? upload.schoolId,
    );

    await this.markStorageCleanupPending(upload, actor, schoolId ?? upload.schoolId);
    await this.deletePhysicalFiles(upload);
  }

  private async markStorageCleanupPending(
    upload: UploadRecord,
    actor: UploadActor,
    schoolId?: string | null,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.uploads.updateMany({
        where: {
          id: upload.id,
          schoolId: schoolId ?? upload.schoolId,
          ...(upload.isDeleted ? {} : { isDeleted: false }),
        },
        data: {
          isDeleted: true,
          deletedAt: upload.deletedAt ?? new Date(),
          deletedBy: upload.deletedBy ?? actor.sub,
          storageCleanupPending: true,
          storageCleanupAttempts: { increment: 1 },
          storageCleanupLastError: null,
          storageCleanupCompletedAt: null,
        },
      });
      if (result.count !== 1) throw new NotFoundException('Upload not found');
      if (!upload.isDeleted) {
        await this.countersService.incrementCounters(
          upload.schoolId as string,
          'uploads',
          { total: -1 },
          'list',
          tx as any,
        );
      }
    });
  }

  private async deletePhysicalFiles(upload: UploadRecord): Promise<void> {
    try {
      await this.storageService.delete(upload.path);
      if (upload.thumbnailPath && upload.thumbnailPath !== upload.path) {
        await this.storageService.delete(upload.thumbnailPath);
      }
    } catch (error) {
      await this.prisma.uploads
        .update({
          where: { id: upload.id },
          data: {
            storageCleanupPending: true,
            storageCleanupLastError:
              error instanceof Error ? error.message : 'Storage cleanup failed',
          },
        })
        .catch(() => undefined);
      throw error;
    }

    await this.prisma.uploads.update({
      where: { id: upload.id },
      data: {
        storageCleanupPending: false,
        storageCleanupLastError: null,
        storageCleanupCompletedAt: new Date(),
      },
    });
  }

  /**
   * Convert a legacy stored avatar/logo URL into the protected public delivery
   * route without returning the physical storage path.
   */
  async resolveLegacyPublicUrl(
    fileUrl: string | null | undefined,
    schoolId: string | null | undefined,
    relatedEntity: 'users' | 'schools',
    relatedEntityId: string,
  ): Promise<string | null> {
    if (!fileUrl || !schoolId) return null;

    const uploadId = this.extractUploadId(fileUrl);
    const upload = await this.prisma.uploads.findFirst({
      where: {
        schoolId,
        isDeleted: false,
        accessLevel: FileAccessLevel.Public,
        relatedEntity,
        relatedEntityId,
        ...(uploadId ? { id: uploadId } : { url: fileUrl }),
      },
    });
    if (!upload) return null;

    await this.accessPolicy.assertPublicDelivery(upload);
    const thumbnail = upload.thumbnailUrl === fileUrl;
    return this.getDeliveryUrl(upload.id, true, thumbnail);
  }

  private async getRawActiveUpload(id: string, schoolId?: string | null): Promise<UploadRecord> {
    const upload = await this.prisma.uploads.findFirst({
      where: { id, schoolId: schoolId as string, isDeleted: false },
    });
    if (!upload) throw new NotFoundException('Upload not found');
    return upload;
  }

  private toSafeResponse(upload: UploadRecord) {
    const isPublic =
      upload.accessLevel === 'Public' &&
      this.accessPolicy.isPublicBranding(upload.category, upload.relatedEntity);
    return {
      id: upload.id,
      schoolId: upload.schoolId,
      fileName: upload.fileName,
      originalName: upload.originalName,
      mimeType: upload.mimeType,
      size: upload.size,
      extension: upload.extension,
      url: this.getDeliveryUrl(upload.id, isPublic, false),
      storageProvider: upload.storageProvider,
      category: upload.category,
      accessLevel: upload.accessLevel,
      relatedEntity: upload.relatedEntity,
      relatedEntityId: upload.relatedEntityId,
      width: upload.width,
      height: upload.height,
      thumbnailUrl: upload.thumbnailPath ? this.getDeliveryUrl(upload.id, isPublic, true) : null,
      uploadedAt: upload.uploadedAt,
      isDeleted: upload.isDeleted,
      createdAt: upload.createdAt,
      updatedAt: upload.updatedAt,
    };
  }

  private getDeliveryUrl(id: string, isPublic: boolean, thumbnail: boolean): string {
    const route = isPublic ? 'public' : 'content';
    const base = this.fileBaseUrl;
    const prefix = this.apiPrefix ? `/${this.apiPrefix}` : '';
    let deliveryPrefix: string;

    if (/^[a-z][a-z\d+.-]*:\/\//i.test(base)) {
      deliveryPrefix = `${base}${prefix}`;
    } else {
      const relativeBase = base ? `/${base.replace(/^\/+|\/+$/g, '')}` : '';
      deliveryPrefix = `${relativeBase}${prefix}`;
    }

    const query = thumbnail ? '?thumbnail=true' : '';
    return `${deliveryPrefix}/uploads/${id}/${route}${query}`;
  }

  private extractUploadId(fileUrl: string): string | null {
    try {
      const parsed = new URL(fileUrl, 'http://uploads.internal');
      const match = parsed.pathname.match(
        /\/uploads\/([0-9a-f-]{36})\/(?:public|content|thumbnail)$/i,
      );
      return match?.[1] ?? null;
    } catch {
      return null;
    }
  }

  private async assertRelatedEntity(uploadDto: UploadFileDto, schoolId: string): Promise<void> {
    if (!uploadDto.relatedEntity && !uploadDto.relatedEntityId) return;
    if (!uploadDto.relatedEntity || !uploadDto.relatedEntityId) {
      throw new BadRequestException('Both related entity and related entity id are required');
    }
    const modelName = uploadDto.relatedEntity === 'homeworkAttachment' ? 'homework' : uploadDto.relatedEntity;
    const model = (this.prisma as any)[modelName];
    if (!model?.findFirst) throw new BadRequestException('Related entity is not supported');
    const related = await model.findFirst({
      where:
        uploadDto.relatedEntity === 'schools'
          ? { id: uploadDto.relatedEntityId }
          : { id: uploadDto.relatedEntityId, schoolId },
      select: { id: true },
    });
    if (
      !related ||
      (uploadDto.relatedEntity === 'schools' && uploadDto.relatedEntityId !== schoolId)
    ) {
      throw new BadRequestException('Related entity does not belong to the active school');
    }
  }

  private async validateFile(file: Express.Multer.File, category: FileCategory): Promise<void> {
    if (!file) throw new BadRequestException('No file provided');
    let maxSize = this.maxFileSize;
    if (category === FileCategory.Avatar || category === FileCategory.Logo)
      maxSize = this.maxAvatarSize;
    if (category === FileCategory.Document) maxSize = this.maxDocumentSize;
    if (file.size > maxSize) {
      throw new BadRequestException(
        `File size exceeds maximum allowed size of ${this.formatBytes(maxSize)}`,
      );
    }

    const mimeType = file.mimetype.toLowerCase();
    if (this.containsActiveContent(file.buffer, mimeType)) {
      throw new BadRequestException('Active content is not allowed');
    }
    if (
      [FileCategory.Avatar, FileCategory.Logo, FileCategory.Image].includes(category) &&
      !this.allowedImageTypes.includes(mimeType)
    ) {
      throw new BadRequestException(
        `Invalid file type. Allowed types: ${this.allowedImageTypes.join(', ')}`,
      );
    }
    if (category === FileCategory.Document && !this.allowedDocumentTypes.includes(mimeType)) {
      throw new BadRequestException(
        `Invalid file type. Allowed types: ${this.allowedDocumentTypes.join(', ')}`,
      );
    }
    if (category === FileCategory.Audio && !ALLOWED_AUDIO_TYPES.has(mimeType)) {
      throw new BadRequestException('Invalid file type for audio uploads');
    }
    if (category === FileCategory.Video && !ALLOWED_VIDEO_TYPES.has(mimeType)) {
      throw new BadRequestException('Invalid file type for video uploads');
    }
    if (category === FileCategory.Other && !ALLOWED_OTHER_TYPES.has(mimeType)) {
      throw new BadRequestException('Invalid file type for other uploads');
    }
    if (
      mimeType === 'application/pdf' &&
      !file.buffer.subarray(0, 5).toString('ascii').startsWith('%PDF-')
    ) {
      throw new BadRequestException('File content does not match the declared PDF type');
    }
    if (
      mimeType === 'image/png' &&
      file.buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'
    ) {
      throw new BadRequestException('File content does not match the declared PNG type');
    }
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      if (file.buffer.subarray(0, 3).toString('hex') !== 'ffd8ff') {
        throw new BadRequestException('File content does not match the declared JPEG type');
      }
    }

    if (
      [FileCategory.Avatar, FileCategory.Logo, FileCategory.Image].includes(category) &&
      this.allowedImageTypes.includes(mimeType)
    ) {
      let metadata: sharp.Metadata;
      try {
        metadata = await sharp(file.buffer).metadata();
      } catch {
        throw new BadRequestException('File content is not a valid image');
      }

      const expectedFormat = mimeType === 'image/jpg' ? 'jpeg' : mimeType.slice('image/'.length);
      if (metadata.format !== expectedFormat) {
        throw new BadRequestException('File content does not match the declared image type');
      }
    }

    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const isZip = file.buffer.subarray(0, 4).toString('hex') === '504b0304';
      const containsContentTypes = file.buffer.includes(Buffer.from('[Content_Types].xml'));
      if (!isZip || !containsContentTypes) {
        throw new BadRequestException('File content does not match the declared DOCX type');
      }
    }

    if (mimeType === 'application/msword') {
      const oleHeader = file.buffer.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1';
      if (!oleHeader) {
        throw new BadRequestException('File content does not match the declared DOC type');
      }
    }

    if (
      (category === FileCategory.Audio || category === FileCategory.Video) &&
      !this.matchesMediaSignature(file.buffer, mimeType)
    ) {
      throw new BadRequestException('File content does not match the declared media type');
    }
  }

  getDeliveryPolicy(
    category: FileCategory,
    mimeType: string,
    isPublic = false,
    thumbnail = false,
  ): UploadDeliveryPolicy {
    const normalizedMimeType = mimeType.toLowerCase().split(';', 1)[0].trim();
    const inline =
      thumbnail ||
      ([FileCategory.Avatar, FileCategory.Logo, FileCategory.Image, FileCategory.Document].includes(
        category,
      ) &&
        SAFE_INLINE_MIME_TYPES.has(normalizedMimeType));
    const responseMimeType = inline
      ? thumbnail
        ? 'image/jpeg'
        : normalizedMimeType
      : SAFE_ATTACHMENT_MIME_TYPES.has(normalizedMimeType)
        ? normalizedMimeType
        : 'application/octet-stream';

    return {
      disposition: inline ? 'inline' : 'attachment',
      responseMimeType,
      cacheControl: isPublic
        ? 'public, max-age=60, must-revalidate'
        : 'private, no-store, max-age=0',
      contentSecurityPolicy: "default-src 'none'; sandbox",
    };
  }

  private containsActiveContent(buffer: Buffer, mimeType: string): boolean {
    const normalizedMimeType = mimeType.toLowerCase().split(';', 1)[0].trim();
    if (
      [
        'text/html',
        'application/xhtml+xml',
        'image/svg+xml',
        'text/xml',
        'application/xml',
      ].includes(normalizedMimeType)
    ) {
      return true;
    }

    const sample = buffer
      .subarray(0, 16 * 1024)
      .toString('utf8')
      .replace(/^\uFEFF/, '');
    return /<(?:!doctype\s+html|html\b|svg\b|script\b|iframe\b|object\b|embed\b|base\b)/i.test(
      sample,
    );
  }

  private matchesMediaSignature(buffer: Buffer, mimeType: string): boolean {
    if (mimeType === 'audio/wav') {
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    }
    if (mimeType === 'audio/mpeg') {
      return (
        buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
      );
    }
    if (mimeType === 'audio/ogg' || mimeType === 'video/ogg') {
      return buffer.subarray(0, 4).toString('ascii') === 'OggS';
    }
    if (mimeType === 'audio/webm' || mimeType === 'video/webm') {
      return buffer.subarray(0, 4).toString('hex') === '1a45dfa3';
    }
    if (mimeType === 'audio/mp4' || mimeType === 'video/mp4') {
      return buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    }
    return false;
  }

  private getFolderPath(category: FileCategory, relatedEntity?: string): string {
    const baseFolder = category.toLowerCase();
    return relatedEntity ? `${relatedEntity}/${baseFolder}` : baseFolder;
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
  }
}
