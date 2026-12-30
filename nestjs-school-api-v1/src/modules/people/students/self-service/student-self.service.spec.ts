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
    timetables: { findMany: jest.fn() },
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

  it('returns only the timetable of the student current class, school, year and term', async () => {
    prisma.academicYears.findFirst.mockResolvedValue({
      id: 'year-1',
      name: '2026/2027',
      nameAr: '٢٠٢٦/٢٠٢٧',
    });
    prisma.academicTerms.findFirst.mockResolvedValue({
      id: 'term-1',
      name: 'Term 1',
      nameAr: 'الفصل الأول',
      startDate: new Date(),
      endDate: new Date(),
      status: 'active',
    });
    prisma.studentAcademicYears.findFirst.mockResolvedValue({
      classId: 'class-own',
      classes: { id: 'class-own', name: '1A', nameAr: '١-أ' },
    });
    prisma.timetables.findMany.mockResolvedValue([
      {
        id: 'entry-2',
        dayOfWeek: 'Sunday',
        periodNumber: 2,
        startTime: new Date('1970-01-01T09:00:00.000Z'),
        endTime: new Date('1970-01-01T09:45:00.000Z'),
        location: 'Room 12',
        subjects: { id: 'subject-math', name: 'Math', nameAr: 'رياضيات' },
        users: { fullName: 'Teacher One', nameAr: null },
      },
      {
        id: 'entry-1',
        dayOfWeek: 'Sunday',
        periodNumber: 1,
        startTime: new Date('1970-01-01T08:00:00.000Z'),
        endTime: new Date('1970-01-01T08:45:00.000Z'),
        location: null,
        subjects: null,
        users: null,
      },
      {
        id: 'entry-3',
        dayOfWeek: 'Monday',
        periodNumber: 1,
        startTime: new Date('1970-01-01T08:00:00.000Z'),
        endTime: new Date('1970-01-01T08:45:00.000Z'),
        location: 'Lab',
        subjects: { id: 'subject-sci', name: 'Science', nameAr: 'علوم' },
        users: { fullName: 'Teacher Two', nameAr: null },
      },
    ]);

    const result = await service.getTimetable('student-a', 'school-a');

    expect(prisma.studentAcademicYears.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          studentId: 'student-a',
          schoolId: 'school-a',
          academicYearId: 'year-1',
          placementStatus: 'assigned',
          classId: { not: null },
        },
      }),
    );
    expect(prisma.timetables.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schoolId: 'school-a',
          classId: 'class-own',
          academicYearId: 'year-1',
          status: 'active',
          OR: [{ termId: 'term-1' }, { termId: null }],
        },
      }),
    );
    expect(result.class).toEqual({ id: 'class-own', name: '1A', nameAr: '١-أ' });
    expect(result.academicYear).toEqual({ id: 'year-1', name: '2026/2027', nameAr: '٢٠٢٦/٢٠٢٧' });
    expect(result.term).toEqual({ id: 'term-1', name: 'Term 1', nameAr: 'الفصل الأول' });
    expect(result.days.map((day) => day.dayOfWeek)).toEqual([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
    expect(result.days[0].entries).toEqual([
      {
        id: 'entry-1',
        periodNumber: 1,
        startTime: '08:00',
        endTime: '08:45',
        subject: null,
        teacherName: null,
        location: null,
      },
      {
        id: 'entry-2',
        periodNumber: 2,
        startTime: '09:00',
        endTime: '09:45',
        subject: { id: 'subject-math', name: 'Math', nameAr: 'رياضيات' },
        teacherName: 'Teacher One',
        location: 'Room 12',
      },
    ]);
    expect(result.days[1].entries[0].subject?.name).toBe('Science');
    expect(result.days[2].entries).toEqual([]);
  });

  it('returns an empty timetable without querying entries when the student has no class', async () => {
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', name: 'Y', nameAr: null });
    prisma.academicTerms.findFirst.mockResolvedValue(null);
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);

    const result = await service.getTimetable('student-a', 'school-a');

    expect(result.class).toBeNull();
    expect(result.term).toBeNull();
    expect(result.days).toHaveLength(7);
    expect(result.days.every((day) => day.entries.length === 0)).toBe(true);
    expect(prisma.timetables.findMany).not.toHaveBeenCalled();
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
