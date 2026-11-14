import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import { StorageService } from '../storage/storage.service';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';
import { UploadsService } from './uploads.service';

describe('UploadsService durable deletion', () => {
  const tx = {
    uploads: { updateMany: jest.fn(), delete: jest.fn() },
  };
  const prisma = {
    uploads: { findFirst: jest.fn(), update: jest.fn() },
    $transaction: jest.fn(),
  };
  const storage = { delete: jest.fn() };
  const counters = { incrementCounters: jest.fn() };
  const policy = { assertCanMutate: jest.fn() };
  const config = { get: jest.fn((_: string, fallback: unknown) => fallback) };
  let service: UploadsService;

  const upload = {
    id: '550e8400-e29b-41d4-a716-446655440010',
    schoolId: '550e8400-e29b-41d4-a716-446655440011',
    uploadedBy: '550e8400-e29b-41d4-a716-446655440012',
    path: 'documents/file.pdf',
    thumbnailPath: 'documents/thumb_file.jpg',
    url: '/api/v1/uploads/550e8400-e29b-41d4-a716-446655440010/content',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    accessLevel: 'Private',
    category: 'Document',
    relatedEntity: null,
    relatedEntityId: null,
  };
  const actor = {
    sub: '550e8400-e29b-41d4-a716-446655440013',
    schoolId: upload.schoolId,
    roles: ['Admin'],
    permissions: ['uploads:manage'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    config.get.mockImplementation((_: string, fallback: unknown) => fallback);
    prisma.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.uploads.updateMany.mockResolvedValue({ count: 1 });
    tx.uploads.delete.mockResolvedValue(upload);
    prisma.uploads.update.mockResolvedValue(upload);
    storage.delete.mockResolvedValue(true);
    policy.assertCanMutate.mockResolvedValue(undefined);
    service = new UploadsService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
      config as unknown as ConfigService,
      counters as unknown as CountersService,
      policy as unknown as UploadsAccessPolicyService,
    );
  });

  it('records pending cleanup and preserves the soft-deleted record when storage fails', async () => {
    prisma.uploads.findFirst.mockResolvedValue(upload);
    storage.delete.mockRejectedValue(new Error('provider unavailable'));

    await expect(service.deleteFileByUrl(upload.url, actor, upload.schoolId)).rejects.toThrow(
      'provider unavailable',
    );
    expect(tx.uploads.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: upload.id, isDeleted: false }),
        data: expect.objectContaining({ storageCleanupPending: true }),
      }),
    );
    expect(prisma.uploads.update).toHaveBeenCalledWith({
      where: { id: upload.id },
      data: expect.objectContaining({
        storageCleanupPending: true,
        storageCleanupLastError: 'provider unavailable',
      }),
    });
  });

  it('clears cleanup state only after the main file and thumbnail deletion succeeds', async () => {
    prisma.uploads.findFirst.mockResolvedValue(upload);

    await expect(
      service.deleteFileByUrl(upload.url, actor, upload.schoolId),
    ).resolves.toBeUndefined();

    expect(storage.delete).toHaveBeenNthCalledWith(1, upload.path);
    expect(storage.delete).toHaveBeenNthCalledWith(2, upload.thumbnailPath);
    expect(prisma.uploads.update).toHaveBeenCalledWith({
      where: { id: upload.id },
      data: expect.objectContaining({
        storageCleanupPending: false,
        storageCleanupCompletedAt: expect.any(Date),
      }),
    });
  });

  it('leaves a recoverable deleted row when final metadata removal fails', async () => {
    prisma.uploads.findFirst.mockResolvedValue(upload);
    tx.uploads.delete.mockRejectedValue(new Error('database unavailable'));

    await expect(service.hardDelete(upload.id, actor, upload.schoolId)).rejects.toThrow(
      'database unavailable',
    );
    expect(storage.delete).toHaveBeenCalledWith(upload.path);
    expect(prisma.uploads.update).toHaveBeenCalledWith({
      where: { id: upload.id },
      data: expect.objectContaining({ storageCleanupPending: false }),
    });
  });
});
