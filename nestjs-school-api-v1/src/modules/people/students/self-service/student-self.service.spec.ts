import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { StudentSelfService } from './student-self.service';

describe('StudentSelfService', () => {
  const prisma = {
    students: { findMany: jest.fn() },
    academicYears: { findFirst: jest.fn() },
    academicTerms: { findFirst: jest.fn() },
    studentAcademicYears: { findMany: jest.fn(), findFirst: jest.fn() },
    attendance: { count: jest.fn(), findMany: jest.fn() },
    grades: { count: jest.fn(), findMany: jest.fn() },
    userNotifications: { updateMany: jest.fn() },
  };
  const feesFinance = {
    listAudienceInvoices: jest.fn(),
    getAudienceInvoiceDetails: jest.fn(),
  };
  const complaints = {};
  const notificationQuery = {
    findUserNotifications: jest.fn(),
    invalidateUnreadCountCache: jest.fn(),
  };

  let service: StudentSelfService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StudentSelfService(
      prisma as never,
      feesFinance as never,
      complaints as never,
      notificationQuery as never,
    );
  });

  it('resolves exactly one active student by authenticated user and school', async () => {
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-a',
        userId: 'user-a',
        schoolId: 'school-a',
        admissionNumber: 'A-1',
        status: 'Active',
        admissionStatus: 'enrolled',
        birthDate: null,
        gender: null,
        nationality: null,
        address: null,
        users: { fullName: 'Student A', nameAr: null, email: null, phone: null, avatar: null },
      },
    ]);

    const result = await service.resolveStudent('user-a', 'school-a');

    expect(result.id).toBe('student-a');
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-a', schoolId: 'school-a', isDeleted: false },
      }),
    );
  });

  it('rejects an account without exactly one linked student', async () => {
    prisma.students.findMany.mockResolvedValue([]);

    await expect(service.resolveStudent('user-a', 'school-a')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('blocks the student persona for an inactive profile without revoking other user personas', async () => {
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-a',
        userId: 'user-a',
        schoolId: 'school-a',
        admissionNumber: 'A-1',
        status: 'Inactive',
        admissionStatus: 'enrolled',
        birthDate: null,
        gender: null,
        nationality: null,
        address: null,
        users: { fullName: 'Student A', nameAr: null, email: null, phone: null, avatar: null },
      },
    ]);

    await expect(service.resolveStudent('user-a', 'school-a')).rejects.toThrow(
      'only while the student profile is Active',
    );
  });

  it('rejects a selected academic year without a school-scoped enrollment', async () => {
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-b', schoolId: 'school-a' });
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);

    await expect(
      service['assertAcademicFilter']('student-a', 'school-a', {
        page: 1,
        limit: 20,
        academicYearId: 'year-b',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects attendance ranges beyond the mobile history limit', async () => {
    await expect(
      service.getAttendance('student-a', 'school-a', {
        page: 1,
        limit: 20,
        dateFrom: '2020-01-01',
        dateTo: '2022-01-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.attendance.count).not.toHaveBeenCalled();
  });

  it('keeps finance HTTP adaptation in the self-service layer while delegating finance rules', async () => {
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-a',
        userId: 'user-a',
        schoolId: 'school-a',
        admissionNumber: 'A-1',
        status: 'Active',
        admissionStatus: 'enrolled',
        birthDate: null,
        gender: null,
        nationality: null,
        address: null,
        users: { fullName: 'Student A', nameAr: null, email: null, phone: null, avatar: null },
      },
    ]);
    feesFinance.listAudienceInvoices.mockResolvedValue({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
      data: [{ id: 'invoice-a' }],
    });

    await expect(
      service.getFinanceInvoicesForUser('user-a', 'school-a', { page: 1, limit: 20 }),
    ).resolves.toEqual({
      data: [{ id: 'invoice-a' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    expect(feesFinance.listAudienceInvoices).toHaveBeenCalledWith(
      'student-a',
      { page: 1, limit: 20 },
      'school-a',
    );
  });
});
