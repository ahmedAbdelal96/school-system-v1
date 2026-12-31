import { FeesFinanceService } from './fees-finance.service';

/**
 * Invoice-generation preview + fee types + day-close expected cash.
 * The preview must count exactly what generateInvoices would create
 * (same school scope), split new vs already-generated, and write nothing.
 */
describe('FeesFinanceService generation preview', () => {
  const user = { id: 'user-1', schoolId: 'school-1', roles: ['Accountant'] };
  const structure = {
    id: 'structure-1',
    schoolId: 'school-1',
    academicYearId: 'year-1',
    gradeLevelId: null,
    classId: null,
    scope: 'School',
    feeType: 'Tuition',
    title: 'Tuition',
    titleAr: 'المصروفات الدراسية',
    amount: 1000,
    isActive: true,
  };

  function buildService(overrides: Record<string, any> = {}) {
    const prisma: any = {
      feeStructures: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.schoolId === 'school-1' ? structure : null,
        ),
        groupBy: jest.fn(async () => [
          { feeType: 'Tuition', _count: { _all: 2 } },
          { feeType: 'Transport', _count: { _all: 1 } },
        ]),
      },
      academicYears: { findFirst: jest.fn(async () => ({ id: 'year-1' })) },
      academicTerms: {
        findMany: jest.fn(async () => [
          { id: 'term-1', academicYearId: 'year-1' },
          { id: 'term-2', academicYearId: 'year-1' },
        ]),
      },
      students: {
        findMany: jest.fn(async () => [
          { id: 'student-1' },
          { id: 'student-2' },
          { id: 'student-3' },
        ]),
      },
      feeInvoices: { findMany: jest.fn(async () => []) },
      schoolSettings: { findUnique: jest.fn(async () => ({ currency: 'EGP' })) },
      schools: { findFirst: jest.fn(async () => ({ currency: 'EGP' })) },
      ...overrides,
    };
    const siblingPolicyService: any = {
      evaluateStudentSiblingDiscount: jest.fn(async ({ studentId }: any) =>
        studentId === 'student-2'
          ? { isEligible: true, discountAmount: 100 }
          : { isEligible: false, discountAmount: 0 },
      ),
    };
    const placementService: any = {
      getForStudentsInAcademicYear: jest.fn(
        async (ids: string[]) =>
          new Map(ids.map((id) => [id, { classId: 'class-1', gradeLevelId: 'grade-1' }])),
      ),
    };
    const service = new FeesFinanceService(
      prisma,
      { setContext: jest.fn() } as any,
      {} as any,
      siblingPolicyService,
      {} as any,
      placementService,
    );
    return { service, prisma, siblingPolicyService };
  }

  it('previews new invoices per term with sibling discount and writes nothing', async () => {
    const { service, prisma } = buildService();
    const preview = await service.previewGenerateInvoices(
      { structureId: 'structure-1' },
      user,
      'school-1',
    );
    expect(preview.studentCount).toBe(3);
    expect(preview.termCount).toBe(2);
    expect(preview.invoiceCount).toBe(6);
    expect(preview.existingCount).toBe(0);
    expect(preview.newCount).toBe(6);
    expect(preview.amountPerInvoice).toBe(1000);
    expect(preview.grossTotal).toBe(6000);
    // student-2 gets 100 off each of the 2 term invoices
    expect(preview.siblingDiscountTotal).toBe(200);
    expect(preview.netTotal).toBe(5800);
    expect(preview.canGenerate).toBe(true);
    expect(prisma.feeInvoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ schoolId: 'school-1' }),
      }),
    );
  });

  it('counts already-generated invoices and blocks when nothing is new', async () => {
    const { service } = buildService({
      feeInvoices: {
        findMany: jest.fn(async ({ where }: any) =>
          (where.generationKey.in as string[]).map((generationKey) => ({ generationKey })),
        ),
      },
    });
    const preview = await service.previewGenerateInvoices(
      { structureId: 'structure-1', applySiblingDiscounts: false },
      user,
      'school-1',
    );
    expect(preview.existingCount).toBe(6);
    expect(preview.newCount).toBe(0);
    expect(preview.netTotal).toBe(0);
    expect(preview.canGenerate).toBe(false);
    expect(preview.blockedReason).toContain('مولّدة بالفعل');
  });

  it('fails closed for a structure outside the school', async () => {
    const { service } = buildService();
    await expect(
      service.previewGenerateInvoices({ structureId: 'structure-1' }, user, 'school-2'),
    ).rejects.toThrow('لا يوجد هيكل رسوم نشط');
  });

  it('lists distinct existing fee types for the school only', async () => {
    const { service, prisma } = buildService();
    const rows = await service.listFeeTypes(user, 'school-1');
    expect(rows).toEqual([
      { feeType: 'Tuition', structuresCount: 2 },
      { feeType: 'Transport', structuresCount: 1 },
    ]);
    expect(prisma.feeStructures.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { schoolId: 'school-1', isActive: true },
      }),
    );
  });

  it('day-close expected cash is cash received minus reversed cash', async () => {
    const { service } = buildService({
      feePayments: {
        findMany: jest.fn(async () => [{ amount: 500 }, { amount: 300 }]),
        groupBy: jest.fn(async () => [
          { method: 'Cash', _sum: { amount: 500, reversedAmount: 50 }, _count: { _all: 1 } },
          { method: 'Card', _sum: { amount: 300, reversedAmount: 0 }, _count: { _all: 1 } },
        ]),
      },
      feeAdjustments: { findMany: jest.fn(async () => []) },
      feePaymentReversals: {
        findMany: jest.fn(async () => [
          { amount: 50, reversedBy: 'user-1', payment: { receivedByUserId: 'user-1' } },
        ]),
      },
      financeExpense: { findMany: jest.fn(async () => []) },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          { gross: 800, payments_count: 2, reversals: 50, reversals_count: 1 },
        ])
        .mockResolvedValueOnce([
          { method: 'Cash', channel: 'cashier', count: 1, gross: 500, reversals: 50 },
          { method: 'Card', channel: 'cashier', count: 1, gross: 300, reversals: 0 },
        ]),
    });
    const summary = await service.buildDayCloseSummary('school-1', new Date(), 'user-1');
    expect(summary.expectedCashTotal).toBe(450);
    expect(summary.paymentsTotal).toBe(800);
    expect(summary.netMovement).toBe(750);
  });
});
