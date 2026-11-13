import { ConflictException, ForbiddenException } from '@nestjs/common';
import { RequestStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuditLogsService } from '../../platform/audit-logs';
import { OutboxService } from '../../engagement/notifications/services/outbox.service';
import { OperationalRequestsService } from './operational-requests.service';

const user = {
  sub: 'parent-user',
  schoolId: 'school-1',
  roles: ['Parent'],
  permissions: [],
  activePersona: 'Parent',
} as never;

describe('OperationalRequestsService', () => {
  const buildService = (overrides: Record<string, unknown> = {}) => {
    const prisma = {
      parents: { findFirst: jest.fn() },
      parentStudents: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
      academicYears: { findFirst: jest.fn() },
      studentAcademicYears: { findFirst: jest.fn() },
      staff: { findFirst: jest.fn() },
      teachers: { findFirst: jest.fn() },
      uploads: { findMany: jest.fn() },
      absenceRequests: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      leaves: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      absenceRequestAttachments: { createMany: jest.fn() },
      staffRequestAttachments: { createMany: jest.fn() },
      $transaction: jest.fn(),
      ...overrides,
    } as unknown as PrismaService;
    const audit = {
      logUserAction: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditLogsService;
    const outbox = {
      createEvent: jest.fn().mockResolvedValue({ id: 'event-1' }),
    } as unknown as OutboxService;
    return { service: new OperationalRequestsService(prisma, audit, outbox), prisma };
  };

  it('rejects a parent request for a student outside the parent link', async () => {
    const { service, prisma } = buildService();
    jest.mocked(prisma.parents.findFirst).mockResolvedValue({ id: 'parent-1' } as never);
    jest.mocked(prisma.parentStudents.findFirst).mockResolvedValue(null);

    await expect(
      service.createParentAbsence(
        { fromDate: '2026-09-22', reason: 'Medical appointment' },
        'student-2',
        user,
        'school-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a parent request when the student has no active academic enrollment', async () => {
    const { service, prisma } = buildService();
    jest.mocked(prisma.parents.findFirst).mockResolvedValue({ id: 'parent-1' } as never);
    jest.mocked(prisma.parentStudents.findFirst).mockResolvedValue({ id: 'link-1' } as never);
    jest.mocked(prisma.students.findFirst).mockResolvedValue({ id: 'student-1' } as never);
    jest.mocked(prisma.academicYears.findFirst).mockResolvedValue({
      id: 'year-1',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
    } as never);
    jest.mocked(prisma.studentAcademicYears.findFirst).mockResolvedValue(null);

    await expect(
      service.createParentAbsence(
        { fromDate: '2026-09-22', reason: 'Medical appointment' },
        'student-1',
        user,
        'school-1',
      ),
    ).rejects.toThrow('no enrollment');
  });

  it('uses an optimistic pending-state guard for parent cancellation', async () => {
    const { service, prisma } = buildService();
    jest.mocked(prisma.parents.findFirst).mockResolvedValue({ id: 'parent-1' } as never);
    jest
      .mocked(prisma.absenceRequests.findFirst)
      .mockResolvedValueOnce({
        id: 'request-1',
        schoolId: 'school-1',
        type: 'Absence',
        status: RequestStatus.Pending,
        fromDate: new Date('2026-09-22'),
        toDate: new Date('2026-09-22'),
        requestedLeaveTime: null,
        reason: 'Medical',
        note: null,
        pickupDetails: null,
        academicYearId: null,
        gradeLevelId: null,
        classId: null,
        reviewedBy: null,
        reviewedAt: null,
        reviewNotes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        parent: {
          id: 'parent-1',
          userId: 'parent-user',
          users: { id: 'parent-user', fullName: 'Parent', nameAr: null },
        },
        student: { id: 'student-1', users: { fullName: 'Student', nameAr: null } },
        attachments: [],
      } as never)
      .mockResolvedValueOnce({ id: 'request-1', status: RequestStatus.Pending } as never);
    jest.mocked(prisma.absenceRequests.updateMany).mockResolvedValue({ count: 0 } as never);

    await expect(
      service.cancelParentRequest('request-1', {}, user, 'school-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.absenceRequests.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: RequestStatus.Pending }),
      }),
    );
  });
});
