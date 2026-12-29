import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { FileAccessLevel, FileCategory } from './dto/upload-file.dto';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';

describe('UploadsAccessPolicyService', () => {
  const prisma = {
    users: { findFirst: jest.fn() },
    schools: { findFirst: jest.fn() },
    parentStudents: { findFirst: jest.fn() },
    uploads: { findFirst: jest.fn() },
    homeworkSubmissions: { findFirst: jest.fn() },
    homework: { findFirst: jest.fn() },
    studentAcademicYears: { findFirst: jest.fn() },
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

  it('limits answer files to the submitting student, assigned teacher and linked parent', async () => {
    const answer = { ...upload, accessLevel: FileAccessLevel.Authorized, relatedEntity: 'homework', relatedEntityId: 'hw' };
    prisma.homeworkSubmissions.findFirst.mockResolvedValue({ student: { userId: 'owner-a', parentStudents: [] }, homework: { teacher: { userId: 'teacher-a', schoolId: 'school-a', isDeleted: false } } });
    await expect(policy.assertCanRead(answer, { sub: 'teacher-a', schoolId: 'school-a', roles: ['Teacher'], permissions: [] })).resolves.toBeUndefined();
    await expect(policy.assertCanRead(answer, { sub: 'stranger', schoolId: 'school-a', roles: ['Teacher'], permissions: ['uploads:read'] })).rejects.toBeInstanceOf(ForbiddenException);
    prisma.homeworkSubmissions.findFirst.mockResolvedValue({ student: { userId: 'owner-a', parentStudents: [{ parentId: 'parent-a' }] }, homework: { teacher: { userId: 'teacher-a', schoolId: 'school-a', isDeleted: false } } });
    await expect(policy.assertCanRead(answer, { sub: 'parent-a', schoolId: 'school-a', roles: ['Parent'], permissions: [] })).resolves.toBeUndefined();
    await expect(policy.assertCanRead(answer, { sub: 'parent-a', schoolId: 'school-b', roles: ['Parent'], permissions: [] })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('restricts teacher attachments to enrolled students and their linked parents', async () => {
    const policyWithYear = new UploadsAccessPolicyService(prisma as never, { getCurrentYear: jest.fn().mockResolvedValue({ id: 'year' }) } as never);
    const attachment = { ...upload, uploadedBy: 'teacher', accessLevel: FileAccessLevel.Authorized, relatedEntity: 'homeworkAttachment', relatedEntityId: 'hw' };
    prisma.homework.findFirst.mockResolvedValue({ classId: 'class' });
    prisma.studentAcademicYears.findFirst.mockResolvedValue({ id: 'enrollment' });
    await expect(policyWithYear.assertCanRead(attachment, { sub: 'parent', schoolId: 'school-a', roles: ['Parent'], permissions: [] })).resolves.toBeUndefined();
    expect(prisma.studentAcademicYears.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-a', academicYearId: 'year', classId: 'class', placementStatus: 'assigned' }) }));
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);
    await expect(policyWithYear.assertCanRead(attachment, { sub: 'other', schoolId: 'school-a', roles: ['Student'], permissions: ['uploads:read'] })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(policyWithYear.assertCanRead(attachment, { sub: 'parent', schoolId: 'school-b', roles: ['Parent'], permissions: [] })).rejects.toBeInstanceOf(NotFoundException);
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
    prisma.schools.findFirst.mockResolvedValue({
      id: 'school-a',
      logo: 'legacy-logo-url',
      status: 'Active',
    });

    await expect(
      policy.assertPublicDelivery({
        ...upload,
        accessLevel: FileAccessLevel.Public,
        category: FileCategory.Logo,
        relatedEntity: 'schools',
        relatedEntityId: 'school-a',
        url: 'legacy-logo-url',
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

  it('rejects a generic uploader from publishing an unrelated user avatar', async () => {
    prisma.users.findFirst.mockResolvedValue({ id: 'user-b' });
    await expect(
      policy.assertCanAssociate(
        {
          sub: 'parent-a',
          schoolId: 'school-a',
          roles: ['Parent'],
          permissions: ['uploads:upload'],
        } as never,
        {
          category: FileCategory.Avatar,
          accessLevel: FileAccessLevel.Public,
          relatedEntity: 'users',
          relatedEntityId: 'user-b',
        },
        'school-a',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows self avatar publication but requires management authority for another user', async () => {
    prisma.users.findFirst.mockResolvedValue({ id: 'user-a' });
    await expect(
      policy.assertCanAssociate(
        {
          sub: 'user-a',
          schoolId: 'school-a',
          roles: ['Teacher'],
          permissions: ['uploads:upload'],
        } as never,
        {
          category: FileCategory.Avatar,
          accessLevel: FileAccessLevel.Public,
          relatedEntity: 'users',
          relatedEntityId: 'user-a',
        },
        'school-a',
      ),
    ).resolves.toBeUndefined();

    await expect(
      policy.assertCanAssociate(
        {
          sub: 'admin-a',
          schoolId: 'school-a',
          roles: ['Admin'],
          permissions: ['uploads:upload', 'uploads:manage'],
        } as never,
        {
          category: FileCategory.Avatar,
          accessLevel: FileAccessLevel.Public,
          relatedEntity: 'users',
          relatedEntityId: 'user-b',
        },
        'school-a',
      ),
    ).resolves.toBeUndefined();
  });

  it('requires school management authority to publish a school logo', async () => {
    prisma.schools.findFirst.mockResolvedValue({ id: 'school-a', status: 'Active' });
    await expect(
      policy.assertCanAssociate(
        {
          sub: 'teacher-a',
          schoolId: 'school-a',
          roles: ['Teacher'],
          permissions: ['uploads:upload'],
        } as never,
        {
          category: FileCategory.Logo,
          accessLevel: FileAccessLevel.Public,
          relatedEntity: 'schools',
          relatedEntityId: 'school-a',
        },
        'school-a',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      policy.assertCanAssociate(
        {
          sub: 'admin-a',
          schoolId: 'school-a',
          roles: ['Admin'],
          permissions: ['uploads:upload', 'uploads:manage'],
        } as never,
        {
          category: FileCategory.Logo,
          accessLevel: FileAccessLevel.Public,
          relatedEntity: 'schools',
          relatedEntityId: 'school-a',
        },
        'school-a',
      ),
    ).resolves.toBeUndefined();
  });

  it('revokes public delivery after the official logo is replaced or unlinked', async () => {
    prisma.schools.findFirst.mockResolvedValue({
      id: 'school-a',
      logo: 'new-logo-url',
      status: 'Active',
    });

    await expect(
      policy.assertPublicDelivery({
        ...upload,
        accessLevel: FileAccessLevel.Public,
        category: FileCategory.Logo,
        relatedEntity: 'schools',
        relatedEntityId: 'school-a',
        url: 'old-logo-url',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('revokes public delivery when the owning school is inactive', async () => {
    prisma.schools.findFirst.mockResolvedValue({
      id: 'school-a',
      logo: 'legacy-logo-url',
      status: 'Inactive',
    });

    await expect(
      policy.assertPublicDelivery({
        ...upload,
        accessLevel: FileAccessLevel.Public,
        category: FileCategory.Logo,
        relatedEntity: 'schools',
        relatedEntityId: 'school-a',
        url: 'legacy-logo-url',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
