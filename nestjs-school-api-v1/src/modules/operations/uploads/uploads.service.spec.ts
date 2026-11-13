import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import { StorageService } from '../storage/storage.service';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  const prisma = {
    uploads: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const storageService = {} as StorageService;
  const countersService = {} as CountersService;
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
    );
  });

  it('scopes upload lookup to the authenticated school and active records', async () => {
    const upload = {
      id: 'upload-1',
      schoolId: 'school-1',
      uploadedBy: 'user-1',
    };
    prisma.uploads.findFirst.mockResolvedValue(upload);

    await expect(service.findOne('upload-1', 'school-1')).resolves.toBe(upload);

    expect(prisma.uploads.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'upload-1',
        isDeleted: false,
        schoolId: 'school-1',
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
  });

  it("rejects deleting another user's upload before opening a transaction", async () => {
    prisma.uploads.findFirst.mockResolvedValue({
      id: 'upload-1',
      schoolId: 'school-1',
      uploadedBy: 'owner-1',
      isDeleted: false,
    });

    await expect(service.remove('upload-1', 'other-user', 'school-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
