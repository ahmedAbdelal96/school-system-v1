import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { FileAccessLevel, FileCategory } from './dto/upload-file.dto';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';

describe('UploadsAccessPolicyService', () => {
  const prisma = {
    users: { findFirst: jest.fn() },
    schools: { findFirst: jest.fn() },
    parentStudents: { findFirst: jest.fn() },
    uploads: { findFirst: jest.fn() },
    complaintAttachments: { findFirst: jest.fn() },
    absenceRequestAttachments: { findFirst: jest.fn() },
    staffRequestAttachments: { findFirst: jest.fn() },
    partnerDocuments: { findFirst: jest.fn() },
  };

  const upload = {
    id: 'upload-1',
    schoolId: 'school-a',
    uploadedBy: 'owner-a',
    accessLevel: FileAccessLevel.Private,
    category: FileCategory.Document,
    relatedEntity: 'students',
    relatedEntityId: 'student-a',
    isDeleted: false,
  };

  let policy: UploadsAccessPolicyService;

  beforeEach(() => {
    jest.clearAllMocks();
    policy = new UploadsAccessPolicyService(prisma as never);
  });

  it('rejects a private file when the requester only knows its id', async () => {
    await expect(
      policy.assertCanRead(
        upload as never,
        {
          sub: 'stranger-a',
          schoolId: 'school-a',
          roles: ['Teacher'],
          permissions: [],
        } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a cross-school file without revealing the record', async () => {
    await expect(
      policy.assertCanRead(
        upload as never,
        {
          sub: 'owner-a',
          schoolId: 'school-b',
          roles: ['Admin'],
          permissions: ['uploads:read'],
        } as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows an explicit parent-child relationship for an authorized student document', async () => {
    prisma.parentStudents.findFirst.mockResolvedValue({ parentId: 'parent-a' });

    await expect(
      policy.assertCanRead(
        { ...upload, accessLevel: FileAccessLevel.Authorized } as never,
        {
          sub: 'parent-a',
          schoolId: 'school-a',
          roles: ['Parent'],
          permissions: [],
        } as never,
      ),
    ).resolves.toBeUndefined();

    expect(prisma.parentStudents.findFirst).toHaveBeenCalledWith({
      where: {
        parentId: 'parent-a',
        studentId: 'student-a',
        schoolId: 'school-a',
      },
      select: { parentId: true },
    });
  });

  it('does not expose a soft-deleted file through content delivery', async () => {
    await expect(
      policy.assertCanRead(
        { ...upload, isDeleted: true } as never,
        {
          sub: 'owner-a',
          schoolId: 'school-a',
          roles: ['Admin'],
          permissions: ['uploads:read'],
        } as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows public delivery only for explicitly linked school branding', async () => {
    prisma.schools.findFirst.mockResolvedValue({ id: 'school-a' });

    await expect(
      policy.assertPublicDelivery({
        ...upload,
        accessLevel: FileAccessLevel.Public,
        category: FileCategory.Logo,
        relatedEntity: 'schools',
        relatedEntityId: 'school-a',
      } as never),
    ).resolves.toBeUndefined();

    await expect(
      policy.assertPublicDelivery({
        ...upload,
        accessLevel: FileAccessLevel.Public,
        category: FileCategory.Document,
        relatedEntity: 'students',
        relatedEntityId: 'student-a',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
