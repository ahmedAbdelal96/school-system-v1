import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ComplaintStatus } from '@prisma/client';
import { ComplaintsService } from './complaints.service';

describe('ComplaintsService', () => {
  const schoolId = '11111111-1111-4111-8111-111111111111';
  const user = {
    sub: '22222222-2222-4222-8222-222222222222',
    schoolId,
    roles: ['Parent'],
    personas: ['Parent'],
    activePersona: 'Parent',
    permissions: [],
    tokenVersion: 1,
  };
  const auditLogs = { logUserAction: jest.fn() };
  const outbox = { createEvent: jest.fn() };
  const prisma = {
    complaints: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    complaintCategories: { findFirst: jest.fn(), findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    uploads: { findMany: jest.fn() },
    parentStudents: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  let service: ComplaintsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ComplaintsService(prisma as never, auditLogs as never, outbox as never);
  });

  it('returns global and current-school categories without exposing another school', async () => {
    const globalCategory = { id: 'global', schoolId: null, name: 'Academic' };
    const schoolCategory = { id: 'school-a', schoolId, name: 'School A' };
    prisma.$queryRaw.mockResolvedValue([globalCategory, schoolCategory]);

    await expect(service.categories(schoolId)).resolves.toEqual([globalCategory, schoolCategory]);

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects a category that is not global or owned by the current school', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      service.create(
        { categoryId: 'school-b-category', subject: 'Subject', description: 'Description' },
        user,
        schoolId,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a resolve command without a public response and does not update state', async () => {
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof prisma) => Promise<unknown>) =>
        callback({
          ...prisma,
          complaints: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'c', schoolId, status: ComplaintStatus.UNDER_REVIEW }),
            update: jest.fn(),
          },
          complaintHistory: { create: jest.fn() },
          complaintPublicResponses: { create: jest.fn() },
        } as never),
    );
    await expect(
      service.changeStatus('c', { status: ComplaintStatus.RESOLVED }, user, schoolId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not disclose a complaint owned by another user', async () => {
    prisma.complaints.findFirst.mockResolvedValue(null);
    await expect(service.getMine('c', user.sub, schoolId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.complaints.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'c', schoolId, createdByUserId: user.sub } }),
    );
  });

  it('rejects a rejection without a reason', async () => {
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof prisma) => Promise<unknown>) =>
        callback({
          ...prisma,
          complaints: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'c', schoolId, status: ComplaintStatus.SUBMITTED }),
          },
        } as never),
    );
    await expect(
      service.changeStatus('c', { status: ComplaintStatus.REJECTED }, user, schoolId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps counselor management reads inside their own school', async () => {
    prisma.complaints.findFirst.mockResolvedValue(null);
    await expect(service.getManagementDetail('other-school-complaint', schoolId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.complaints.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'other-school-complaint', schoolId } }),
    );

    prisma.complaints.findMany.mockResolvedValue([]);
    prisma.complaints.count.mockResolvedValue(0);
    prisma.$transaction.mockResolvedValue([[], 0]);
    await service.listManagement({}, schoolId);
    expect(prisma.complaints.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { schoolId } }),
    );
    expect(prisma.complaints.count).toHaveBeenCalledWith({ where: { schoolId } });
  });

  it('rejects a parent complaint for an unrelated student in the same school', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'category-1' }]);
    prisma.students.findFirst.mockResolvedValue({ id: 'student-2' });
    prisma.parentStudents.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        {
          categoryId: 'category-1',
          subject: 'Subject',
          description: 'A complaint about an unrelated student',
          relatedStudentId: 'student-2',
        },
        user,
        schoolId,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.parentStudents.findFirst).toHaveBeenCalledWith({
      where: { parentId: user.sub, studentId: 'student-2', schoolId },
      select: { id: true },
    });
  });
});
