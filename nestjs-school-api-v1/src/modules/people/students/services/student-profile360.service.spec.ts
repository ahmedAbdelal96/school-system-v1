import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StudentProfile360Service } from './student-profile360.service';
import { canViewStudentHealth, canViewStudentProfileFinance } from '../utils/student-data-access';

describe('student profile access rules', () => {
  it('allows finance for administration/accounting but never for teachers', () => {
    expect(canViewStudentProfileFinance({ roles: ['Admin'] })).toBe(true);
    expect(canViewStudentProfileFinance({ roles: ['Manager'] })).toBe(true);
    expect(canViewStudentProfileFinance({ roles: ['Accountant'] })).toBe(true);
    expect(canViewStudentProfileFinance({ roles: ['Teacher'] })).toBe(false);
    expect(canViewStudentProfileFinance({ roles: ['Nurse'] })).toBe(false);
  });

  it('honors an explicit finance denial over the role', () => {
    expect(
      canViewStudentProfileFinance({
        roles: ['Admin'],
        permissions: ['VIEW_STUDENTS'],
        permissionsAreExplicit: true,
      }),
    ).toBe(false);
    expect(
      canViewStudentProfileFinance({
        roles: ['Admin'],
        permissions: ['finance:reports:read'],
        permissionsAreExplicit: true,
      }),
    ).toBe(true);
  });

  it('allows health facts only for administration and the nurse', () => {
    expect(canViewStudentHealth(['Admin'])).toBe(true);
    expect(canViewStudentHealth(['Manager'])).toBe(true);
    expect(canViewStudentHealth(['Nurse'])).toBe(true);
    expect(canViewStudentHealth(['Teacher'])).toBe(false);
    expect(canViewStudentHealth(['Accountant'])).toBe(false);
  });
});

describe('StudentProfile360Service timeline guards', () => {
  const student = {
    id: 'student-1',
    userId: 'user-1',
    schoolId: 'school-1',
    status: 'Active',
    studentCode: 'ST-1',
    admissionNumber: null,
    createdAt: new Date('2025-08-15T00:00:00.000Z'),
    users: { fullName: 'Student One', nameAr: '', avatar: null },
    classes: null,
    gradeLevels: null,
  };

  const buildService = (queryRawImpl?: jest.Mock) => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(student) },
      academicYears: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: queryRawImpl ?? jest.fn().mockResolvedValue([]),
    };
    return { prisma, service: new StudentProfile360Service(prisma as any) };
  };

  const admin = { roles: ['Admin'], permissions: ['VIEW_STUDENTS'] };

  it('rejects a student from another school as not found', async () => {
    const { prisma, service } = buildService();
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.getTimelineV2('student-1', 'school-1', admin)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'student-1', schoolId: 'school-1', isDeleted: false },
      }),
    );
  });

  it('rejects invalid cursor and out-of-range limit with Arabic errors', async () => {
    const { service } = buildService();
    await expect(
      service.getTimelineV2('student-1', 'school-1', admin, { cursor: 'garbage' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.getTimelineV2('student-1', 'school-1', admin, { limit: '101' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.getTimelineV2('student-1', 'school-1', admin, { limit: 'abc' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns an empty page without querying when a teacher asks for finance', async () => {
    const { prisma, service } = buildService();
    const res = await service.getTimelineV2(
      'student-1',
      'school-1',
      { roles: ['Teacher'], permissions: ['VIEW_STUDENTS'] },
      { domain: 'finance' },
    );
    expect(res).toEqual({ items: [], nextCursor: null, total: 0 });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('emits a next cursor only when another page exists', async () => {
    const rows = Array.from({ length: 3 }, (_, i) => ({
      id: `notes:${i}`,
      domain: 'notes',
      type: 'teacher_note',
      at: new Date(`2026-12-${30 - i}T10:00:00.000Z`),
      title: 'ملاحظة معلم',
      detail: null,
      academicYearId: null,
    }));
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce([{ total: BigInt(3) }]);
    const { service } = buildService(queryRaw);
    const page = await service.getTimelineV2('student-1', 'school-1', admin, { limit: '2' });
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(3);
    expect(page.nextCursor).toBeTruthy();
    const decoded = JSON.parse(Buffer.from(page.nextCursor!, 'base64url').toString('utf8'));
    expect(decoded.id).toBe('notes:1');
  });
});
