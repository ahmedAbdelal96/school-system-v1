import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { StudentStatisticsService } from './student-statistics.service';

describe('StudentStatisticsService', () => {
  const prismaMock = {
    grades: {
      aggregate: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    teacherNotes: { count: jest.fn() },
    parentStudents: { count: jest.fn() },
    schoolSettings: { findUnique: jest.fn() },
    feeInvoices: { aggregate: jest.fn() },
    studentWallets: { findFirst: jest.fn() },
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

  const repositoryMock = {} as any;
  const validationServiceMock = {
    validateExists: jest.fn(),
  } as any;

  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  } as any;

  const cacheManagerMock = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  } as any;

  const createService = () =>
    new StudentStatisticsService(
      prismaMock,
      repositoryMock,
      validationServiceMock,
      loggerMock,
      cacheManagerMock,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.$queryRaw.mockImplementation((sql: any) => Promise.resolve([
      String(sql?.strings?.join(' ') ?? sql).includes('fee_student_credits')
        ? { total: 0 }
        : { total: 60, gross: 40, payments_count: 1, reversals: 0, reversals_count: 0, overdue_total: 35, overdue_obligations: 1, overdue_invoices: 1, overdue_students: 1, due_today_total: 0, obligations_total: 60, under_30: 35, between_30_60: 0, over_60: 0, students_over_60: 0, method: 'Cash', channel: 'cashier', count: 1, billed: 100, collected: 40, month_start: new Date(), amount: 0, dueDate: new Date(), invoiceId: 'inv-1', studentId: 'student-1', overdue_amount: 0, earliest_due: new Date() },
    ]));
  });

  it('converts academic rank BigInt values into JSON-safe numbers', async () => {
    const service = createService();

    prismaMock.grades.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _avg: { score: 82, gpaValue: 3.4 },
      _max: { score: 95 },
      _min: { score: 70 },
    });
    prismaMock.$queryRawUnsafe.mockResolvedValue([{ rank: BigInt(2) }]);
    prismaMock.students.count.mockResolvedValue(12);

    const result = await (service as any).computeStudentAcademicStats(
      'student-1',
      'school-1',
      'grade-1',
    );

    expect(result.rank).toBe(2);
    expect(typeof result.rank).toBe('number');
    expect(result.totalStudentsInGrade).toBe(12);
  });

  it('does not turn free-text notes into disciplinary facts', async () => {
    const service = createService();
    prismaMock.teacherNotes.count.mockResolvedValue(3);
    const result = await (service as any).computeStudentBehaviorStats('student-1', 'school-1');
    expect(result).toEqual({ totalNotes: 3, positiveNotes: null, negativeNotes: null, warnings: null, suspensions: null, achievements: null });
    expect(prismaMock.teacherNotes.count).toHaveBeenCalledWith({ where: { studentId: 'student-1', schoolId: 'school-1' } });
  });

  it('does not call an absence request a parent meeting', async () => {
    const service = createService();
    prismaMock.parentStudents.count.mockResolvedValue(2);
    const result = await (service as any).computeStudentParentEngagementStats('student-1', 'school-1');
    expect(result).toEqual({ linkedParents: 2, parentMeetings: null, lastParentContact: null });
    expect(prismaMock.parentStudents.count).toHaveBeenCalledWith({ where: { studentId: 'student-1', schoolId: 'school-1' } });
  });

  it('uses invoice balances, including partial payments, and the school currency', async () => {
    const service = createService();
    prismaMock.schoolSettings.findUnique.mockResolvedValue({ currency: 'SAR' });
    prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 100, paidAmount: 40, balanceAmount: 60 } }).mockResolvedValueOnce({ _sum: { balanceAmount: 35 } });
    prismaMock.studentWallets.findFirst.mockResolvedValue({ balance: 5, _count: { walletTransactions: 2 } });
    const result = await (service as any).computeStudentFinancialStats('student-1', 'school-1');
    expect(result).toEqual({ totalFees: 100, paidFees: 40, pendingFees: 60, pendingFeesLabelAr: 'إجمالي المستحق على الطالب (كل السنوات)', overdueFees: 35, overdueLabelAr: 'المتأخرات المستحقة قبل اليوم', dueTodayFees: 0, studentCredit: 0, studentCreditLabelAr: 'رصيد الطالب الدائن لدى المدرسة', walletBalance: 5, totalTransactions: 2, currency: 'SAR' });
    expect(prismaMock.feeInvoices.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', studentId: 'student-1', isVoided: false }) }));
    expect(prismaMock.studentWallets.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { studentId: 'student-1', schoolId: 'school-1' } }));
  });

  it('refreshes financial facts even when student statistics are cached', async () => {
    const service = createService();
    cacheManagerMock.get.mockResolvedValue({ studentId: 'student-1', financial: { pendingFees: 100 } });
    validationServiceMock.validateExists.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    jest.spyOn(service as any, 'computeStudentFinancialStats').mockResolvedValue({ pendingFees: 60 });
    const result = await service.getStudentStatistics('student-1');
    expect(result.financial?.pendingFees).toBe(60);
  });

  it('aggregates dashboard finance within one school and does not mix school currencies', async () => {
    const service = createService();
    prismaMock.feeInvoices.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 100, paidAmount: 40, balanceAmount: 60 } }).mockResolvedValueOnce({ _sum: { balanceAmount: 35 } });
    expect(await (service as any).computeDashboardFinancialStats('school-1')).toEqual({ totalFeesCollected: 40, totalFeesPending: 60, totalFeesOverdue: 35, collectionRate: 40 });
    expect(await (service as any).computeDashboardFinancialStats(undefined)).toBeNull();
    expect(await (service as any).computePendingFeesStudentsCount(undefined)).toBeNull();
  });
});
