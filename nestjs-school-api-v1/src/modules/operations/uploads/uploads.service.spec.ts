import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import { StorageService } from '../storage/storage.service';
import { UploadsService } from './uploads.service';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';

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
});
