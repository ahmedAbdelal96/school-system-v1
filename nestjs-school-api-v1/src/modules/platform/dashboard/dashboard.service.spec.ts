import { DashboardService } from './dashboard.service';
import { RoleType } from '@prisma/client';

describe('DashboardService', () => {
  let service: DashboardService;

  const userQueryServiceMock = {
    countByRole: jest.fn(),
  } as any;

  const prismaMock = {
    schools: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    schoolSettings: {
      findUnique: jest.fn(),
    },
    academicYears: {
      findFirst: jest.fn(),
    },
    students: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    studentAcademicYears: {
      count: jest.fn(),
    },
    teachers: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    parents: {
      findMany: jest.fn(),
    },
    classes: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    grades: {
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    feeInvoices: {
      findMany: jest.fn(),
      aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 1000000 } }),
    },
    feeDayCloseSnapshots: {
      findFirst: jest.fn(),
    },
    academicCalendar: {
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ total: 100000.23, gross: 900000, payments_count: 1, reversals: 0, reversals_count: 0, overdue_total: 100000.33, overdue_obligations: 1, overdue_invoices: 1, overdue_students: 1, due_today_total: 0, obligations_total: 100000.23, under_30: 0.1, between_30_60: 100000.2, over_60: 0.03, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 1, billed: 1000000, collected: 900000, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]),
    $queryRawUnsafe: jest.fn(),
  } as any;

  const cacheManagerMock = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.$queryRaw.mockResolvedValue([{ total: 100000.23, gross: 900000, payments_count: 1, reversals: 0, reversals_count: 0, overdue_total: 100000.33, overdue_obligations: 1, overdue_invoices: 1, overdue_students: 1, due_today_total: 0, obligations_total: 100000.23, under_30: 0.1, between_30_60: 100000.2, over_60: 0.03, students_over_60: 0.03, method: 'Cash', channel: 'cashier', count: 1, billed: 1000000, collected: 900000, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]);
    prismaMock.feeInvoices.aggregate.mockResolvedValue({ _sum: { totalAmount: 1000000 } });
    prismaMock.schoolSettings.findUnique.mockResolvedValue({ currency: 'SAR' });
    service = new DashboardService(userQueryServiceMock, prismaMock, cacheManagerMock);
  });

  describe('getSummary', () => {
    it('returns total student and teacher counts', async () => {
      userQueryServiceMock.countByRole
        .mockResolvedValueOnce(1250)
        .mockResolvedValueOnce(85);

      const user = { id: 'u1', schoolId: 'school-1', roles: ['Admin'] } as any;
      const res = await service.getSummary(user);

      expect(res.totalStudents).toBe(1250);
      expect(res.totalTeachers).toBe(85);
    });
  });

  describe('getExecutiveDashboard', () => {
    it('aggregates complete executive decision cockpit data accurately', async () => {
      cacheManagerMock.get.mockResolvedValue(null);

      // School info
      prismaMock.schools.findUnique.mockResolvedValue({
        id: 'school-1',
        name: 'Rowad Academy',
        nameAr: 'أكاديمية الرواد',
      });

      // Active Academic Year
      prismaMock.academicYears.findFirst.mockResolvedValue({
        id: 'year-1',
        name: '2025-2026',
        nameAr: '2025-2026',
        academicTerms: [
          {
            id: 't-1',
            name: 'Fall Term',
            nameAr: 'الفصل الأول',
            startDate: new Date('2026-09-01'),
            endDate: new Date('2026-12-31'),
          },
        ],
      });

      // Student counts: active 1200, month new 20, inactive 10
      prismaMock.students.count
        .mockResolvedValueOnce(1200)
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(10);

      // Database query raw mock
      prismaMock.$queryRawUnsafe.mockImplementation((query: string) => {
        if (query.includes('normalized_grades')) {
          return Promise.resolve([{ avg_percent: '86.4', total: 500, passing: 480, above90: 120, below60: 15, from80: 200, from65: 145, below65: 35 }]);
        }
        if (query.includes('FROM "attendance"') || query.includes('FROM attendance')) {
          return Promise.resolve([
            { status: 'Present', count: BigInt(900) },
            { status: 'Late', count: BigInt(50) },
            { status: 'Absent', count: BigInt(30) },
            { status: 'Excused', count: BigInt(20) },
          ]);
        }
        if (query.includes('FROM "gradeLevels"') || query.includes('FROM gradeLevels')) {
          return Promise.resolve([
            { grade_id: 'g-10', grade_name: 'Grade 10', avg_score: 88.5, student_count: BigInt(120) },
          ]);
        }
        if (query.includes('overdue_30_to_60')) {
          return Promise.resolve([
            {
              total_billed: 1000000,
              total_collected: 900000,
              total_outstanding: '100000.23',
              overdue_under_30: '0.10',
              overdue_30_to_60: '100000.20',
              overdue_over_60: '0.03',
            },
          ]);
        }
        if (query.includes('DATE_TRUNC(\'month\'')) {
          return Promise.resolve([
            {
              month_name: 'Sep',
              month_order: new Date('2026-09-01'),
              billed: 1000000,
              collected: 900000,
            },
          ]);
        }
        return Promise.resolve([]);
      });

      // Grades aggregate & counts
      prismaMock.grades.aggregate.mockResolvedValue({
        _avg: { score: 86.4 },
        _count: { _all: 500 },
      });
      prismaMock.grades.count
        .mockResolvedValueOnce(480) // score >= 50
        .mockResolvedValueOnce(120) // score >= 90
        .mockResolvedValueOnce(15)  // score < 60
        .mockResolvedValueOnce(200) // score 80-89
        .mockResolvedValueOnce(145) // score 65-79
        .mockResolvedValueOnce(35); // score below 65, including 60-64

      prismaMock.feeDayCloseSnapshots.findFirst.mockResolvedValue({ status: 'RECONCILED' });

      // Telematics
      prismaMock.classes.count.mockResolvedValue(40);
      prismaMock.teachers.count.mockResolvedValue(80);
      prismaMock.academicCalendar.findMany.mockResolvedValue([
        {
          id: 'cal-1',
          title: 'Midterm Exams',
          titleAr: 'اختبارات منتصف الفصل',
          eventType: 'Exam',
          startDate: new Date('2026-10-15'),
        },
      ]);

      const user = { id: 'u1', schoolId: 'school-1', roles: ['Admin', 'Principal'], permissions: ['finance:reports:read'] } as any;
      const res = await service.getExecutiveDashboard(user);

      expect(res.schoolHeader.schoolName).toBe('Rowad Academy');
      expect(res.kpis.students.totalActive).toBe(1200);
      expect(res.kpis.students.pendingPlacement).toBeNull();
      expect(res.kpis.attendance.todayAttendanceRate).toBe(95.0); // (950 / 1000) * 100
      expect(res.kpis.academic.averageGrade).toBe(86.4);
      expect(res.kpis.finance.totalBilled).toBe(1000000);
      expect(res.kpis.finance.totalCollected).toBe(900000);
      expect(res.kpis.finance.collectionRate).toBe(90);
      expect(res.financialIntelligence.billedVsCollectedMonthly[0].collectionRate).toBe(90);
      expect(res.kpis.finance.isMasked).toBe(false);
      expect(res.kpis.finance.outstandingBalance).toBe(100000.23);
      expect(res.financialIntelligence.dayCloseStatus).toBeNull();
      expect(res.kpis.finance.overdueFees).toBe(100000.33);
      expect(res.financialIntelligence.overdueAging.between30And60Days).toBe(100000.2);
      expect(res.academicIntelligence.byGradeLevel.length).toBe(1);
      expect(res.academicIntelligence.gradeDistribution.needsSupport).toBe(35);
      expect(res.operationalTelemetry.totalClasses).toBe(40);
      expect(res.riskCenterAlerts.length).toBeGreaterThan(0);
    });

    it('masks financial fields for teacher persona', async () => {
      cacheManagerMock.get.mockResolvedValue(null);

      prismaMock.schools.findUnique.mockResolvedValue({ id: 'school-1', name: 'Rowad' });
      prismaMock.academicYears.findFirst.mockResolvedValue({ name: '2025-2026', academicTerms: [] });
      prismaMock.students.count.mockResolvedValue(100);
      prismaMock.$queryRawUnsafe.mockResolvedValue([]);
      prismaMock.grades.aggregate.mockResolvedValue({ _avg: { score: null }, _count: { _all: 0 } });
      prismaMock.grades.count.mockResolvedValue(0);
      prismaMock.feeInvoices.findMany.mockResolvedValue([
        { totalAmount: 500000, paidAmount: 400000, balanceAmount: 100000, dueDate: new Date(), createdAt: new Date() },
      ]);
      prismaMock.feeDayCloseSnapshots.findFirst.mockResolvedValue(null);
      prismaMock.classes.count.mockResolvedValue(10);
      prismaMock.teachers.count.mockResolvedValue(10);
      prismaMock.academicCalendar.findMany.mockResolvedValue([]);

      const teacherUser = { id: 't1', schoolId: 'school-1', roles: ['Teacher'] } as any;
      const res = await service.getExecutiveDashboard(teacherUser);

      expect(res.kpis.finance.isMasked).toBe(true);
      expect(res.kpis.finance.totalBilled).toBe(0);
      expect(res.kpis.finance.totalCollected).toBe(0);
      expect(res.financialIntelligence.billedVsCollectedMonthly.length).toBe(0);
      expect(res.kpis.attendance.todayAttendanceRate).toBeNull();
      expect(res.kpis.academic.averageGrade).toBeNull();
      expect(res.kpis.academic.passingRate).toBeNull();
      expect(res.kpis.finance.collectionRate).toBeNull();
      expect(res.riskCenterAlerts.some((alert) => alert.category === 'ATTENDANCE')).toBe(false);

      prismaMock.classes.count.mockResolvedValue(0);
      prismaMock.teachers.count.mockResolvedValue(0);
      prismaMock.$queryRaw.mockResolvedValue([]);
      prismaMock.feeInvoices.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 } });
      const admin = await service.getExecutiveDashboard({ schoolId: 'school-1', roles: ['Admin'], permissions: ['finance:reports:read'] } as any);
      expect(admin.financialIntelligence.billedVsCollectedMonthly).toEqual([]);
      expect(admin.kpis.finance.collectionRate).toBeNull();
      expect(admin.operationalTelemetry.totalClasses).toBe(0);
      expect(admin.operationalTelemetry.totalTeachers).toBe(0);
      expect(admin.operationalTelemetry.averageClassSize).toBeNull();
      expect(admin.operationalTelemetry.studentTeacherRatio).toBeNull();

      prismaMock.$queryRawUnsafe.mockImplementation((query: string) => Promise.resolve(
        query.includes('normalized_grades')
          ? [{ avg_percent: '0', total: 1, passing: 0, above90: 0, below60: 1, from80: 0, from65: 0, below65: 1 }]
          : [],
      ));
      const zeroGrade = await service.getExecutiveDashboard({ schoolId: 'school-1', roles: ['Admin'] } as any);
      expect(zeroGrade.kpis.academic.averageGrade).toBe(0);
      expect(zeroGrade.kpis.academic.passingRate).toBe(0);

      const academicContext = {
        getCurrentYear: jest.fn().mockResolvedValue({ id: 'year-1' }),
        getOperationalContext: jest.fn().mockResolvedValue({ currentAcademicYear: { id: 'year-1', name: '2026' }, currentTerm: null }),
      };
      prismaMock.studentAcademicYears.count.mockResolvedValue(3);
      service = new DashboardService(userQueryServiceMock, prismaMock, cacheManagerMock, academicContext as any);
      const pending = await service.getExecutiveDashboard({ schoolId: 'school-1', roles: ['Admin'] } as any);
      expect(pending.kpis.students.pendingPlacement).toBe(3);
      expect(prismaMock.studentAcademicYears.count).toHaveBeenCalledWith({
        where: { schoolId: 'school-1', academicYearId: 'year-1', placementStatus: { in: ['pending', 'second_round'] }, classId: null, students: { isDeleted: false } },
      });
    });

    it('removes financial alerts and ratios from the cached response for unprivileged roles', async () => {
      cacheManagerMock.get.mockResolvedValue({
        schoolHeader: { criticalAlertsCount: 2 },
        kpis: { finance: { totalBilled: 100, totalCollected: 20, outstandingBalance: 80, overdueFees: 50, collectionRate: 20 } },
        financialIntelligence: {},
        riskCenterAlerts: [
          { category: 'FINANCIAL', message: 'private amount' },
          { category: 'ATTENDANCE', message: 'attendance' },
        ],
      });
      for (const roles of [['Teacher'], [], ['Admin'], ['Superadmin']]) {
        const result = await service.getExecutiveDashboard({ schoolId: 'school-1', roles, permissions: [], permissionsAreExplicit: true } as any);
        expect(result.kpis.finance.collectionRate).toBeNull();
        expect(result.riskCenterAlerts).toEqual([{ category: 'ATTENDANCE', message: 'attendance' }]);
        expect(result.schoolHeader.criticalAlertsCount).toBe(1);
      }
    });
  });

  describe('searchOmnibox', () => {
    it('returns empty lists for short queries', async () => {
      const user = { id: 'u1', schoolId: 'school-1' } as any;
      const res = await service.searchOmnibox('a', user);
      expect(res.students.length).toBe(0);
      expect(res.teachers.length).toBe(0);
    });

    it('searches students, teachers, parents, classes, and invoices in parallel', async () => {
      prismaMock.students.findMany.mockResolvedValue([
        { id: 's1', studentCode: 'ST-000123', users: { fullName: 'Omar Khalid' }, gradeLevels: { name: 'Grade 1' }, classes: { name: '1-A' } },
      ]);
      prismaMock.teachers.findMany.mockResolvedValue([]);
      prismaMock.parents.findMany.mockResolvedValue([]);
      prismaMock.classes.findMany.mockResolvedValue([]);
      prismaMock.feeInvoices.findMany.mockResolvedValue([]);

      const user = { id: 'u1', schoolId: 'school-1', roles: ['Admin'], permissions: ['VIEW_STUDENTS', 'VIEW_TEACHERS', 'VIEW_CLASSES', 'finance:reports:read'] } as any;
      const res = await service.searchOmnibox('Omar', user);

      expect(res.students.length).toBe(1);
      expect(res.students[0].title).toBe('Omar Khalid');
      expect(res.students[0].category).toBe('students');
      expect(res.students[0].url).toBe('/admin/students/s1');
      expect(res.students[0].subtitle).toContain('ST-000123');
      const studentQuery = prismaMock.students.findMany.mock.calls[0][0];
      expect(studentQuery.where.OR).toEqual(expect.arrayContaining([
        { studentCode: { contains: 'Omar', mode: 'insensitive' } },
      ]));
    });

    it('only queries categories permitted to the caller', async () => {
      prismaMock.students.findMany.mockResolvedValue([]);
      prismaMock.parents.findMany.mockResolvedValue([]);
      const result = await service.searchOmnibox('name', {
        schoolId: 'school-1', roles: ['Manager'], permissions: ['VIEW_STUDENTS'],
      } as any);
      expect(prismaMock.students.findMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.teachers.findMany).not.toHaveBeenCalled();
      // Managers may search parents (front-desk/finance roles too).
      expect(prismaMock.parents.findMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.classes.findMany).not.toHaveBeenCalled();
      expect(prismaMock.feeInvoices.findMany).not.toHaveBeenCalled();
      expect(result.invoices).toEqual([]);
    });

    it('honors explicit restrictions for a company operator', async () => {
      await service.searchOmnibox('name', {
        schoolId: 'school-1', roles: ['Superadmin'], permissions: [], permissionsAreExplicit: true,
      } as any);
      expect(prismaMock.students.findMany).not.toHaveBeenCalled();
      expect(prismaMock.feeInvoices.findMany).not.toHaveBeenCalled();
    });
  });
});
