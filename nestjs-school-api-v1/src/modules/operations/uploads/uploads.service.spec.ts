import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import { StorageService } from '../storage/storage.service';
import { UploadsService } from './uploads.service';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';
import { FileCategory } from './dto/upload-file.dto';
import sharp from 'sharp';

describe('UploadsService', () => {
  const prisma = {
    uploads: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const storageService = {} as StorageService;
  const countersService = {} as CountersService;
  const accessPolicy = {
    assertCanRead: jest.fn(),
    assertCanMutate: jest.fn(),
    assertCanList: jest.fn(),
    assertCanUpload: jest.fn(),
    isPublicBranding: jest.fn().mockReturnValue(false),
  };
  const configService = {
    get: jest.fn((_: string, fallback: unknown) => fallback),
  } as unknown as ConfigService;

  let service: UploadsService;

  beforeEach(() => {
    jest.clearAllMocks();
    configService.get.mockImplementation((_: string, fallback: unknown) => fallback);
    service = new UploadsService(
      prisma as unknown as PrismaService,
      storageService,
      configService,
      countersService,
      accessPolicy as unknown as UploadsAccessPolicyService,
    );
  });

  it('scopes upload lookup to the authenticated school and active records', async () => {
    const upload = {
      id: 'upload-1',
      schoolId: 'school-1',
      uploadedBy: 'user-1',
    };
    prisma.uploads.findFirst.mockResolvedValue(upload);

    await expect(
      service.findOne(
        'upload-1',
        { sub: 'owner-1', schoolId: 'school-1', roles: ['Admin'], permissions: [] },
        'school-1',
      ),
    ).resolves.toEqual(expect.objectContaining({ id: 'upload-1', schoolId: 'school-1' }));

    expect(prisma.uploads.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'upload-1',
        isDeleted: false,
        schoolId: 'school-1',
      },
    });
  });

  it("rejects deleting another user's upload before opening a transaction", async () => {
    prisma.uploads.findFirst.mockResolvedValue({
      id: 'upload-1',
      schoolId: 'school-1',
      uploadedBy: 'owner-1',
      isDeleted: false,
    });

    accessPolicy.assertCanMutate = jest.fn().mockRejectedValue(new ForbiddenException());

    await expect(
      service.remove(
        'upload-1',
        { sub: 'other-user', schoolId: 'school-1', roles: ['Teacher'], permissions: [] },
        'school-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('builds a valid private delivery URL for an absolute base URL and custom prefix', () => {
    configService.get.mockImplementation((key: string, fallback: unknown) => {
      if (key === 'FILE_BASE_URL') return 'https://files.example.test/gateway/';
      if (key === 'API_PREFIX') return '/api/custom/';
      return fallback;
    });
    service = new UploadsService(
      prisma as unknown as PrismaService,
      storageService,
      configService,
      countersService,
      accessPolicy as unknown as UploadsAccessPolicyService,
    );

    const response = (service as any).toSafeResponse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      schoolId: 'school-1',
      fileName: 'private.pdf',
      originalName: 'private.pdf',
      mimeType: 'application/pdf',
      size: 10,
      extension: 'pdf',
      path: 'documents/private.pdf',
      url: 'https://storage.invalid/private.pdf',
      storageProvider: 'local',
      category: 'Document',
      accessLevel: 'Private',
      relatedEntity: null,
      relatedEntityId: null,
      width: null,
      height: null,
      thumbnailPath: 'documents/thumb_private.pdf',
      thumbnailUrl: 'https://storage.invalid/thumb_private.pdf',
      uploadedBy: 'user-1',
      uploadedAt: new Date(),
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(response.url).toBe(
      'https://files.example.test/gateway/api/custom/uploads/550e8400-e29b-41d4-a716-446655440000/content',
    );
    expect(response.thumbnailUrl).toBe(
      'https://files.example.test/gateway/api/custom/uploads/550e8400-e29b-41d4-a716-446655440000/content?thumbnail=true',
    );
  });

  it('builds a public thumbnail URL on the public route with the thumbnail query', () => {
    accessPolicy.isPublicBranding.mockReturnValue(true);
    const response = (service as any).toSafeResponse({
      id: '550e8400-e29b-41d4-a716-446655440001',
      schoolId: 'school-1',
      fileName: 'logo.jpg',
      originalName: 'logo.png',
      mimeType: 'image/jpeg',
      size: 10,
      extension: 'jpg',
      path: 'schools/logo.jpg',
      url: 'https://storage.invalid/logo.jpg',
      storageProvider: 'local',
      category: 'Logo',
      accessLevel: 'Public',
      relatedEntity: 'schools',
      relatedEntityId: 'school-1',
      width: 100,
      height: 100,
      thumbnailPath: 'schools/thumb_logo.jpg',
      thumbnailUrl: 'https://storage.invalid/thumb_logo.jpg',
      uploadedBy: 'user-1',
      uploadedAt: new Date(),
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(response.url).toBe('/api/v1/uploads/550e8400-e29b-41d4-a716-446655440001/public');
    expect(response.thumbnailUrl).toBe(
      '/api/v1/uploads/550e8400-e29b-41d4-a716-446655440001/public?thumbnail=true',
    );
  });

  it('rejects corrupt image bytes even when the multipart MIME claims JPEG', async () => {
    await expect(
      (service as any).validateFile(
        {
          mimetype: 'image/jpeg',
          size: 12,
          buffer: Buffer.from('not-an-image'),
        },
        FileCategory.Avatar,
      ),
    ).rejects.toThrow('File content does not match the declared JPEG type');
  });

  it('accepts a real PNG and rejects a MIME-mismatched PNG payload', async () => {
    const png = await sharp({
      create: { width: 2, height: 2, channels: 4, background: { r: 30, g: 60, b: 90, alpha: 1 } },
    })
      .png()
      .toBuffer();

    await expect(
      (service as any).validateFile(
        { mimetype: 'image/png', size: png.length, buffer: png },
        FileCategory.Image,
      ),
    ).resolves.toBeUndefined();

    await expect(
      (service as any).validateFile(
        { mimetype: 'image/jpeg', size: png.length, buffer: png },
        FileCategory.Image,
      ),
    ).rejects.toThrow('File content does not match the declared JPEG type');
  });

  it('rejects active HTML and SVG payloads regardless of the client MIME value', async () => {
    const html = Buffer.from('<!doctype html><script>window.pwned=true</script>');
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );

    await expect(
      (service as any).validateFile(
        { mimetype: 'application/octet-stream', size: html.length, buffer: html },
        FileCategory.Other,
      ),
    ).rejects.toThrow('Active content is not allowed');

    await expect(
      (service as any).validateFile(
        { mimetype: 'image/svg+xml', size: svg.length, buffer: svg },
        FileCategory.Other,
      ),
    ).rejects.toThrow('Active content is not allowed');
  });

  it('accepts supported media signatures but rejects arbitrary category MIME values', async () => {
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt ')]);

    await expect(
      (service as any).validateFile(
        { mimetype: 'audio/wav', size: wav.length, buffer: wav },
        FileCategory.Audio,
      ),
    ).resolves.toBeUndefined();

    await expect(
      (service as any).validateFile(
        { mimetype: 'text/html', size: 12, buffer: Buffer.from('plain bytes') },
        FileCategory.Video,
      ),
    ).rejects.toThrow('Active content is not allowed');
  });

  it('classifies active and safe content delivery without trusting stored MIME alone', () => {
    expect((service as any).getDeliveryPolicy(FileCategory.Document, 'application/pdf')).toEqual(
      expect.objectContaining({ disposition: 'inline', responseMimeType: 'application/pdf' }),
    );
    expect((service as any).getDeliveryPolicy(FileCategory.Other, 'text/html')).toEqual(
      expect.objectContaining({
        disposition: 'attachment',
        responseMimeType: 'application/octet-stream',
      }),
    );
  });
});
