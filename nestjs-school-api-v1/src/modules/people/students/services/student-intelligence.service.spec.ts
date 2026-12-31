import { StudentIntelligenceService } from './student-intelligence.service';
import { NotFoundException } from '@nestjs/common';

describe('StudentIntelligenceService', () => {
  let service: StudentIntelligenceService;

  const prismaMock = {
    students: {
      findUnique: jest.fn(),
    },
    parentStudents: {
      findMany: jest.fn(),
    },
    grades: {
      aggregate: jest.fn(),
      findMany: jest.fn(),
    },
    attendance: {
      findMany: jest.fn(),
    },
    feeInvoices: {
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
    studentFees: {
      findMany: jest.fn(),
    },
    studentWallets: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    medicalRecords: {
      findMany: jest.fn(),
    },
    teacherNotes: {
      findMany: jest.fn(),
    },
    studentPlacementHistory: {
      findMany: jest.fn(),
    },
    schools: {
      findUnique: jest.fn(),
    },
    schoolSettings: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([
        {
          total: 60, gross: 40, payments_count: 1, reversals: 0, reversals_count: 0,
          overdue_total: 35, overdue_obligations: 1, overdue_invoices: 1, overdue_students: 1,
          due_today_total: 0, obligations_total: 60,
          under_30: 35, between_30_60: 0, over_60: 0, students_over_60: 0,
          method: 'Cash', channel: 'cashier', count: 1, billed: 100, collected: 40,
          month_start: new Date(), amount: 0, dueDate: new Date(),
          invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date(),
        },
      ]),
      $queryRawUnsafe: jest.fn(),
  } as any;

  const validationServiceMock = {
    validateExists: jest.fn(),
  } as any;

  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  } as any;

  const cacheManagerMock = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.$queryRaw.mockResolvedValue([{ total: 60, gross: 40, payments_count: 1, reversals: 0, reversals_count: 0, overdue_total: 35, overdue_obligations: 1, overdue_invoices: 1, overdue_students: 1, due_today_total: 0, obligations_total: 60, under_30: 35, between_30_60: 0, over_60: 0, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 1, billed: 100, collected: 40, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]);
    prismaMock.schoolSettings.findUnique.mockResolvedValue({ currency: 'SAR' });
    service = new StudentIntelligenceService(
      prismaMock,
      validationServiceMock,
      loggerMock,
      cacheManagerMock,
    );
  });

  describe('getIntelligence', () => {
    it('does not fabricate attendance or academic scores when there are no records', async () => {
      prismaMock.$queryRawUnsafe.mockResolvedValue([]);
      prismaMock.grades.aggregate.mockResolvedValue({ _count: { _all: 0 }, _avg: { score: null } });
      const attendance = await (service as any).computeAttendanceHealth('student-1', 'school-1');
      const academic = await (service as any).computeAcademicHealth('student-1', 'school-1');
      expect(attendance.attendancePercentage).toBeNull();
      expect(academic.score).toBeNull();
      expect(prismaMock.grades.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1' }) }));
    });

    it('does not report a fully paid account when no invoices exist', async () => {
      prismaMock.$queryRaw.mockResolvedValue([{ total: 0, gross: 0, payments_count: 0, reversals: 0, reversals_count: 0, overdue_total: 0, overdue_obligations: 0, overdue_invoices: 0, overdue_students: 0, due_today_total: 0, obligations_total: 0, under_30: 0, between_30_60: 0, over_60: 0, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 0, billed: 0, collected: 0, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]);
      prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: null, paidAmount: null, balanceAmount: null }, _count: { _all: 0 } }).mockResolvedValueOnce({ _sum: { balanceAmount: null } });
      prismaMock.studentWallets.findFirst.mockResolvedValue(null);
      const result = await (service as any).computeFinancialHealth('student-1', 'school-1');
      expect(result.status).toBe('NO_INVOICES');
      expect(result.score).toBeNull();
    });
    it('throws NotFoundException if student is not found or deleted', async () => {
      cacheManagerMock.get.mockResolvedValue(null);
      prismaMock.students.findUnique.mockResolvedValue(null);

      await expect(service.getIntelligence('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rejects a student from another school before loading private facts', async () => {
      prismaMock.students.findUnique.mockResolvedValue({ id: 'student-1', schoolId: 'other-school', isDeleted: false });
      await expect(service.getIntelligence('student-1', 'school-1', ['ADMIN'])).rejects.toBeInstanceOf(NotFoundException);
      expect(prismaMock.feeInvoices.aggregate).not.toHaveBeenCalled();
      expect(prismaMock.medicalRecords.findMany).not.toHaveBeenCalled();
    });

    it('computes radar metrics, alerts, and sibling discovery successfully', async () => {
      cacheManagerMock.get.mockResolvedValue(null);

      // Student record
      prismaMock.students.findUnique.mockResolvedValue({
        id: 'student-1',
        schoolId: 'school-1',
        isDeleted: false,
        users: { fullName: 'Ali Ahmed' },
      });

      // Attendance raw summary: 18 present, 2 late, 0 absent
      prismaMock.$queryRawUnsafe.mockResolvedValue([
        { status: 'Present', count: BigInt(18) },
        { status: 'Late', count: BigInt(2) },
      ]);

      // Grades aggregate: 90 average
      prismaMock.grades.aggregate.mockResolvedValue({
        _count: { _all: 5 },
        _avg: { score: 90 },
      });

      // Fee Invoices: Total 10000, Paid 10000, Balance 0
      prismaMock.feeInvoices.findMany.mockResolvedValue([
        {
          totalAmount: 10000,
          paidAmount: 10000,
          balanceAmount: 0,
          status: 'Paid',
          dueDate: new Date(Date.now() + 86400000),
        },
      ]);
      prismaMock.$queryRaw.mockResolvedValue([{ total: 0, gross: 0, payments_count: 0, reversals: 0, reversals_count: 0, overdue_total: 0, overdue_obligations: 0, overdue_invoices: 0, overdue_students: 0, due_today_total: 0, obligations_total: 0, under_30: 0, between_30_60: 0, over_60: 0, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 0, billed: 0, collected: 0, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]);
      prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 10000, paidAmount: 10000, balanceAmount: 0 }, _count: { _all: 1 } }).mockResolvedValueOnce({ _sum: { balanceAmount: 0 } });
      prismaMock.studentFees.findMany.mockResolvedValue([]);
      prismaMock.studentWallets.findFirst.mockResolvedValue({ balance: 500 });
      prismaMock.schools.findUnique.mockResolvedValue({ currency: 'SAR' });

      // Teacher Notes: 2 positive notes
      prismaMock.teacherNotes.findMany.mockResolvedValue([
        { note: 'Excellent active student', createdAt: new Date() },
        { note: 'Great progress in science', createdAt: new Date() },
      ]);

      // Medical records: 0
      prismaMock.medicalRecords.findMany.mockResolvedValue([]);

      // Parent links & Siblings
      prismaMock.parentStudents.findMany
        .mockResolvedValueOnce([{ parentId: 'parent-1', relationship: 'Father' }])
        .mockResolvedValueOnce([
          {
            students: {
              id: 'sibling-1',
              isDeleted: false,
              users: { fullName: 'Sara Ahmed', avatarUrl: null },
              gradeLevels: { name: 'Grade 3' },
              classes: { name: 'Class 3-A' },
              status: 'Active',
            },
            relationship: 'Sister',
          },
        ]);

      const result = await service.getIntelligence('student-1', 'school-1', ['ADMIN']);

      expect(result.studentId).toBe('student-1');
      expect(result.radar.academicScore).toBeNull();
      expect(result.radar.attendanceScore).toBe(100);
      expect(result.radar.financialScore).toBeNull();
      expect(result.radar.behavioralScore).toBeNull();
      expect(result.radar.overallHealthScore).toBeNull();
      expect(result.truancyRisk).toBe('LOW');
      expect(result.siblings.length).toBe(1);
      expect(result.siblings[0].fullName).toBe('Sara Ahmed');
      expect(result.financialHealth.status).toBe('CLEAR');
      expect(result.financialHealth.isMasked).toBe(false);
    });

    it('synthesizes critical alerts when student has overdue fees and low attendance', async () => {
      cacheManagerMock.get.mockResolvedValue(null);

      prismaMock.students.findUnique.mockResolvedValue({
        id: 'student-risk',
        schoolId: 'school-1',
        isDeleted: false,
        users: { fullName: 'Tariq Nabil' },
      });

      // Attendance: 10 present, 10 absent
      prismaMock.$queryRawUnsafe.mockResolvedValue([
        { status: 'Present', count: BigInt(10) },
        { status: 'Absent', count: BigInt(10) },
      ]);

      prismaMock.grades.aggregate.mockResolvedValue({
        _count: { _all: 2 },
        _avg: { score: 60 },
      });

      // Overdue invoice of 3000 SAR
      prismaMock.feeInvoices.findMany.mockResolvedValue([
        {
          totalAmount: 5000,
          paidAmount: 2000,
          balanceAmount: 3000,
          status: 'Partially_Paid',
          dueDate: new Date(Date.now() - 86400000 * 10), // 10 days ago
        },
      ]);
      prismaMock.$queryRaw.mockResolvedValue([{ total: 3000, gross: 0, payments_count: 0, reversals: 0, reversals_count: 0, overdue_total: 3000, overdue_obligations: 0, overdue_invoices: 0, overdue_students: 0, due_today_total: 0, obligations_total: 3000, under_30: 3000, between_30_60: 0, over_60: 0, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 0, billed: 0, collected: 0, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() }]);
      prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 5000, paidAmount: 2000, balanceAmount: 3000 }, _count: { _all: 1 } }).mockResolvedValueOnce({ _sum: { balanceAmount: 3000 } });
      prismaMock.studentFees.findMany.mockResolvedValue([]);
      prismaMock.studentWallets.findFirst.mockResolvedValue({ balance: 0 });
      prismaMock.schools.findUnique.mockResolvedValue({ currency: 'SAR' });

      // Teacher note: 1 disciplinary note
      prismaMock.teacherNotes.findMany.mockResolvedValue([
        { note: 'Warning: misbehavior during class', createdAt: new Date() },
      ]);

      // Medical Record: Asthmatic
      prismaMock.medicalRecords.findMany.mockResolvedValue([
        { id: 'med-1', diagnosis: 'Asthma', treatment: 'Inhaler', date: new Date() },
      ]);

      // No siblings
      prismaMock.parentStudents.findMany.mockResolvedValue([]);

      const result = await service.getIntelligence('student-risk', 'school-1', ['ADMIN']);

      expect(result.truancyRisk).toBe('HIGH');
      expect(result.financialHealth.status).toBe('OVERDUE');
      expect(result.financialHealth.overdueFees).toBe(3000);

      const alertTypes = result.alerts.map((a) => a.type);
      expect(alertTypes).toContain('FINANCIAL');
      expect(alertTypes).toContain('ATTENDANCE');
      expect(alertTypes).toContain('MEDICAL');
      expect(alertTypes).not.toContain('BEHAVIORAL');
    });

    it('masks financial details for non-financial roles', async () => {
      cacheManagerMock.get.mockResolvedValue(null);

      prismaMock.students.findUnique.mockResolvedValue({
        id: 'student-mask',
        schoolId: 'school-1',
        isDeleted: false,
        users: { fullName: 'Hiba Omar' },
      });

      prismaMock.$queryRawUnsafe.mockResolvedValue([]);
      prismaMock.grades.aggregate.mockResolvedValue({ _count: { _all: 0 }, _avg: { score: null } });
      prismaMock.feeInvoices.findMany.mockResolvedValue([
        { totalAmount: 12000, paidAmount: 6000, balanceAmount: 6000, status: 'Open', dueDate: new Date() },
      ]);
      prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 12000, paidAmount: 6000, balanceAmount: 6000 }, _count: { _all: 1 } }).mockResolvedValueOnce({ _sum: { balanceAmount: 0 } });
      prismaMock.studentFees.findMany.mockResolvedValue([]);
      prismaMock.studentWallets.findFirst.mockResolvedValue(null);
      prismaMock.schools.findUnique.mockResolvedValue({ currency: 'SAR' });
      prismaMock.teacherNotes.findMany.mockResolvedValue([]);
      prismaMock.medicalRecords.findMany.mockResolvedValue([]);
      prismaMock.parentStudents.findMany.mockResolvedValue([]);

      // User with 'TEACHER' role only
      const result = await service.getIntelligence('student-mask', 'school-1', ['TEACHER']);

      expect(result.financialHealth.isMasked).toBe(true);
      expect(result.financialHealth.totalFees).toBeNull();
      expect(result.financialHealth.paidFees).toBeNull();
      expect(result.financialHealth.status).toBeNull();
      expect(result.radar.financialScore).toBeNull();
      expect(result.alerts.some((alert) => alert.type === 'FINANCIAL')).toBe(false);
    });
  });

  describe('getTimeline', () => {
    it('does not load financial events for a teacher', async () => {
      prismaMock.students.findUnique.mockResolvedValue({ id: 'student-tl', schoolId: 'school-1', isDeleted: false, createdAt: new Date('2024-01-01') });
      prismaMock.studentPlacementHistory.findMany.mockResolvedValue([]);
      prismaMock.grades.findMany.mockResolvedValue([]);
      prismaMock.attendance.findMany.mockResolvedValue([]);
      prismaMock.medicalRecords.findMany.mockResolvedValue([]);
      prismaMock.teacherNotes.findMany.mockResolvedValue([]);
      const result = await service.getTimeline('student-tl', { category: 'FINANCE' }, 'school-1', ['TEACHER']);
      expect(result.total).toBe(0);
      expect(prismaMock.feeInvoices.findMany).not.toHaveBeenCalled();
    });

    it('aggregates events from admissions, grades, attendance, fees, medical, and notes', async () => {
      prismaMock.students.findUnique.mockResolvedValue({
        id: 'student-tl',
        schoolId: 'school-1',
        isDeleted: false,
        createdAt: new Date('2024-01-01T08:00:00Z'),
      });

      prismaMock.studentPlacementHistory.findMany.mockResolvedValue([
        {
          id: 'place-1',
          createdAt: new Date('2024-02-01T10:00:00Z'),
          action: 'assigned',
          reason: 'Initial section assignment',
          gradeLevels: { name: 'Grade 1' },
          newClasses: { name: 'Class 1-A' },
        },
      ]);

      prismaMock.grades.findMany.mockResolvedValue([
        {
          id: 'g-1',
          createdAt: new Date('2024-03-01T12:00:00Z'),
          score: 95,
          maxScore: 100,
          subjects: { name: 'Mathematics' },
        },
      ]);

      prismaMock.attendance.findMany.mockResolvedValue([
        {
          id: 'att-1',
          timestamp: new Date('2024-04-01T07:30:00Z'),
          status: 'Present',
          locationName: 'Main Gate',
        },
      ]);

      prismaMock.feeInvoices.findMany.mockResolvedValue([
        {
          id: 'inv-1',
          createdAt: new Date('2024-01-15T09:00:00Z'),
          invoiceNumber: 'INV-2024-001',
          title: 'Term 1 Tuition',
          totalAmount: 5000,
          status: 'Paid',
        },
      ]);

      prismaMock.medicalRecords.findMany.mockResolvedValue([]);
      prismaMock.teacherNotes.findMany.mockResolvedValue([]);

      const result = await service.getTimeline('student-tl', { category: 'ALL' }, 'school-1', ['ADMIN']);

      expect(result.total).toBe(5); // 1 admission + 1 placement + 1 grade + 1 attendance + 1 invoice
      expect(result.items.length).toBe(5);
      // Verify descending chronological order
      const timestamps = result.items.map((i) => new Date(i.timestamp).getTime());
      for (let i = 0; i < timestamps.length - 1; i++) {
        expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i + 1]);
      }
    });

    it('filters timeline by category correctly', async () => {
      prismaMock.students.findUnique.mockResolvedValue({
        id: 'student-tl',
        schoolId: 'school-1',
        isDeleted: false,
        createdAt: new Date('2024-01-01T08:00:00Z'),
      });

      prismaMock.studentPlacementHistory.findMany.mockResolvedValue([]);
      prismaMock.grades.findMany.mockResolvedValue([
        {
          id: 'g-1',
          createdAt: new Date('2024-03-01T12:00:00Z'),
          score: 95,
          maxScore: 100,
          subjects: { name: 'Mathematics' },
        },
      ]);
      prismaMock.attendance.findMany.mockResolvedValue([]);
      prismaMock.feeInvoices.findMany.mockResolvedValue([]);
      prismaMock.medicalRecords.findMany.mockResolvedValue([]);
      prismaMock.teacherNotes.findMany.mockResolvedValue([]);

      const result = await service.getTimeline(
        'student-tl',
        { category: 'ACADEMIC' },
        'school-1',
      );

      expect(result.total).toBe(1);
      expect(result.items[0].category).toBe('ACADEMIC');
    });
  });
});
