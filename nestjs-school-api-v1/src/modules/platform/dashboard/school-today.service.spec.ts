import { ForbiddenException } from '@nestjs/common';
import { SchoolTodayService, schoolDayWindow, schoolTodayVisibility } from './school-today.service';

describe('schoolTodayVisibility', () => {
  it('gives admin/manager every section except finance without the finance permission', () => {
    for (const role of ['Admin', 'Manager']) {
      const visible = schoolTodayVisibility({ roles: [role], permissions: [] });
      expect(visible.finance).toBe(false);
      expect(visible.attendance).toBe(true);
      expect(visible.clinic).toBe(true);
      expect(visible.library).toBe(true);
      expect(visible.complaints).toBe(true);
      expect(visible.messaging).toBe(true);
      expect(visible.admission).toBe(true);
    }
    expect(
      schoolTodayVisibility({ roles: ['Admin'], permissions: ['finance:reports:read'] }).finance,
    ).toBe(true);
  });

  it('gives each specialist only their own section', () => {
    const nurse = schoolTodayVisibility({ roles: ['Nurse'], permissions: [] });
    expect(nurse).toEqual({
      attendance: false,
      finance: false,
      timetable: false,
      results: false,
      upcoming: false,
      clinic: true,
      library: false,
      complaints: false,
      admission: false,
      messaging: false,
    });
    expect(schoolTodayVisibility({ roles: ['Librarian'], permissions: [] }).library).toBe(true);
    expect(schoolTodayVisibility({ roles: ['Counselor'], permissions: [] }).complaints).toBe(true);
    const accountant = schoolTodayVisibility({
      roles: ['Accountant'],
      permissions: ['finance:reports:read'],
    });
    expect(accountant.finance).toBe(true);
    expect(accountant.messaging).toBe(true);
    expect(accountant.attendance).toBe(false);
    expect(accountant.clinic).toBe(false);
  });

  it('gives Receptionist attendance+admission, Counselor attendance, HR no section', () => {
    const receptionist = schoolTodayVisibility({
      roles: ['Receptionist'],
      permissions: ['finance:reports:read'],
    });
    expect(receptionist.attendance).toBe(true);
    expect(receptionist.admission).toBe(true);
    expect(receptionist.finance).toBe(false);
    expect(receptionist.clinic).toBe(false);
    const counselor = schoolTodayVisibility({ roles: ['Counselor'], permissions: [] });
    expect(counselor.attendance).toBe(true);
    expect(counselor.complaints).toBe(true);
    expect(counselor.finance).toBe(false);
    const hr = schoolTodayVisibility({ roles: ['HR'], permissions: ['finance:reports:read'] });
    expect(Object.values(hr).every((value) => value === false)).toBe(true);
  });

  it('lets a non-explicit company operator see everything, but not an explicit one', () => {
    const company = schoolTodayVisibility({ roles: ['Superadmin'], permissions: [] });
    expect(Object.values(company).every(Boolean)).toBe(true);
    const explicit = schoolTodayVisibility({
      roles: ['Superadmin'],
      permissions: [],
      permissionsAreExplicit: true,
    });
    expect(explicit.finance).toBe(false);
    expect(explicit.attendance).toBe(false);
  });
});

describe('schoolDayWindow', () => {
  it('derives the school-local date and UTC bounds from the timezone', () => {
    // 2026-12-30T22:30Z is already 2026-12-31 01:30 in Riyadh (UTC+3).
    const win = schoolDayWindow(new Date('2026-12-30T22:30:00.000Z'), 'Asia/Riyadh');
    expect(win.date).toBe('2026-12-31');
    expect(win.startUtc.toISOString()).toBe('2026-12-30T21:00:00.000Z');
    expect(win.endUtc.toISOString()).toBe('2026-12-31T21:00:00.000Z');
    expect(win.year).toBe(2026);
    expect(win.month).toBe(12);
  });

  it('handles a negative-offset timezone', () => {
    const win = schoolDayWindow(new Date('2026-12-30T02:00:00.000Z'), 'America/New_York');
    expect(win.date).toBe('2026-12-29');
    expect(win.startUtc.toISOString()).toBe('2026-12-29T05:00:00.000Z');
  });
});

describe('SchoolTodayService.getToday', () => {
  const buildPrisma = () => ({
    schools: { findUnique: jest.fn().mockResolvedValue({ currency: 'SAR' }) },
    schoolSettings: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ currency: 'SAR', timezone: 'UTC', maxTeacherWeeklyPeriods: 24 }),
    },
    academicYears: { findFirst: jest.fn().mockResolvedValue(null) },
    classes: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
    gradeLevels: { findMany: jest.fn().mockResolvedValue([]) },
    studentAcademicYears: {
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    medicalRecords: { count: jest.fn().mockResolvedValue(4) },
    medicalFollowUps: { findMany: jest.fn().mockResolvedValue([{ studentId: 's1', reason: 'مراجعة', dueDate: new Date('2026-12-30T00:00:00Z') }]) },
    complaints: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    outboxEvents: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    users: { findMany: jest.fn().mockResolvedValue([]) },
    students: { findMany: jest.fn().mockResolvedValue([{ id: 's1', users: { fullName: 'Student One', nameAr: 'طالب واحد' } }]) },
    activities: { findMany: jest.fn().mockResolvedValue([]) },
    events: { findMany: jest.fn().mockResolvedValue([]) },
    exams: { findMany: jest.fn().mockResolvedValue([]) },
    activityRegistrations: { groupBy: jest.fn().mockResolvedValue([]) },
    eventAttendees: { groupBy: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([]),
  });

  it('requires a school scope', async () => {
    const service = new SchoolTodayService(buildPrisma() as any);
    await expect(
      service.getToday({ schoolId: null, roles: ['Admin'] } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not even query sections the role may not see', async () => {
    const prisma = buildPrisma();
    const service = new SchoolTodayService(prisma as any);
    const res = await service.getToday(
      { schoolId: 'school-1', roles: ['Nurse'], permissions: [] } as any,
      new Date('2026-12-30T12:00:00.000Z'),
    );
    expect(res.clinic?.todayVisits).toBe(4); expect(res.clinic?.openFollowUps).toHaveLength(1);
    expect(res.attendance).toBeNull();
    expect(res.finance).toBeNull();
    expect(res.library).toBeNull();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.classes.count).not.toHaveBeenCalled();
    expect(prisma.complaints.count).not.toHaveBeenCalled();
  });

  it('returns honest zeros/nulls when there is no current academic year', async () => {
    const prisma = buildPrisma();
    const service = new SchoolTodayService(prisma as any);
    const res = await service.getToday(
      { schoolId: 'school-1', roles: ['Manager'], permissions: [] } as any,
      new Date('2026-12-30T12:00:00.000Z'),
    );
    expect(res.attendance).toEqual({
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      ratePercent: null,
      unrecordedSections: [],
      unexcusedAbsent: [],
    });
    expect(res.results).toEqual({
      weakestSubjects: [],
      weakestSections: [],
      missingGrades: 0,
      belowPassStudents: 0,
    });
    expect(res.timetable!.completenessPercent).toBeNull();
    expect(res.admission!.pendingPlacement).toBeNull();
    expect(res.admission!.seatsAvailable).toBeNull();
    expect(res.finance).toBeNull();
  });
});
