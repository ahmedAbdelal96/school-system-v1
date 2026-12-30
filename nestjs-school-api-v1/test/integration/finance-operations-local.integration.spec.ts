import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { FinanceOperationsService } from '../../src/modules/operations/finance-operations/finance-operations.service';
import { FinanceOperationsController } from '../../src/modules/operations/finance-operations/finance-operations.controller';

/**
 * Expenses / payroll / purchases / income statement against a local
 * PostgreSQL test database with two schools.
 *
 *   RUN_FINANCE_OPS_INTEGRATION=true DATABASE_URL=postgresql://.../school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/finance-operations-local.integration.spec.ts
 *
 * Setup/teardown use a raw PrismaClient; assertions run through
 * PrismaService + TenantContextService (the production enforcement path).
 */
const run = process.env.RUN_FINANCE_OPS_INTEGRATION === 'true' ? describe : describe.skip;

run('Finance operations (expenses, payroll, purchases, income statement)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const finance = new FinanceOperationsService(prisma, new LedgerService(prisma));
  const suffix = randomUUID().slice(0, 8);

  let schoolA: string;
  let schoolB: string;
  let adminA: string;
  let teacherA1: string;
  let teacherA2: string;
  let teacherB: string;
  let feePaymentId: string;

  const asA = <T>(fn: () => Promise<T>) => tenantContext.run(schoolA, fn);
  const asB = <T>(fn: () => Promise<T>) => tenantContext.run(schoolB, fn);

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Finance operations integration test requires a local test database');
    }

    const roleIds: Record<string, string> = {};
    for (const name of ['Admin', 'HR', 'Accountant', 'Teacher', 'Student'] as const) {
      const role = await raw.roles.upsert({
        where: { name },
        update: {},
        create: { name },
      });
      roleIds[name] = role.id;
    }

    const a = await raw.schools.create({
      data: { name: `Finance Ops A ${suffix}`, currency: 'EGP' },
    });
    const b = await raw.schools.create({
      data: { name: `Finance Ops B ${suffix}`, currency: 'EGP' },
    });
    schoolA = a.id;
    schoolB = b.id;
    await raw.schoolSettings.createMany({
      data: [
        { schoolId: schoolA, currency: 'EGP' },
        { schoolId: schoolB, currency: 'EGP' },
      ],
    });

    const makeUser = async (schoolId: string, role: string, label: string) => {
      const user = await raw.users.create({
        data: {
          schoolId,
          fullName: `${label} ${suffix}`,
          email: `${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
          roleId: roleIds[role],
        },
      });
      return user.id;
    };
    adminA = await makeUser(schoolA, 'Admin', 'admin-a');
    teacherA1 = await makeUser(schoolA, 'Teacher', 'teacher-a1');
    teacherA2 = await makeUser(schoolA, 'Teacher', 'teacher-a2');
    teacherB = await makeUser(schoolB, 'Teacher', 'teacher-b');
    const studentUser = await makeUser(schoolA, 'Student', 'student-a');
    const student = await raw.students.create({
      data: { schoolId: schoolA, userId: studentUser },
    });

    // One fee payment with NO ledger journal (the legacy BillingOnly
    // silent skip): revenue must still count it and the income
    // statement must list it under skippedPostings.
    const invoice = await raw.feeInvoices.create({
      data: {
        schoolId: schoolA,
        studentId: student.id,
        invoiceNumber: `INV-${suffix}`,
        title: 'رسوم',
        totalAmount: 10000,
        balanceAmount: 0,
        issueDate: new Date('2026-12-01'),
        dueDate: new Date('2026-12-15'),
      },
    });
    const payment = await raw.feePayments.create({
      data: {
        schoolId: schoolA,
        invoiceId: invoice.id,
        studentId: student.id,
        paymentDate: new Date('2026-12-10T10:00:00Z'),
        receiptNumber: `RCPT-${suffix}`,
        amount: 10000,
        reversedAmount: 500,
        currency: 'EGP',
        method: 'Cash',
        idempotencyKey: `pay-${suffix}`,
      },
    });
    feePaymentId = payment.id;
  });

  afterAll(async () => {
    for (const schoolId of [schoolA, schoolB]) {
      if (!schoolId) continue;
      await raw.payrollRunItem.deleteMany({ where: { schoolId } });
      await raw.payrollRun.deleteMany({ where: { schoolId } });
      await raw.salaryStructure.deleteMany({ where: { schoolId } });
      await raw.financeExpense.deleteMany({ where: { schoolId } });
      await raw.financePurchase.deleteMany({ where: { schoolId } });
      await raw.ledgerJournal.deleteMany({ where: { schoolId } });
      await raw.ledgerAccount.deleteMany({ where: { schoolId } });
      await raw.feePayments.deleteMany({ where: { schoolId } });
      await raw.feeInvoices.deleteMany({ where: { schoolId } });
      await raw.students.deleteMany({ where: { schoolId } });
      await raw.schoolSettings.deleteMany({ where: { schoolId } });
      await raw.users.deleteMany({ where: { schoolId } });
      await raw.schools.deleteMany({ where: { id: schoolId } });
    }
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('role policy: accountant for expenses/income, HR for payroll, payslips own-only route', () => {
    const rolesOf = (method: string) =>
      Reflect.getMetadata(
        'auth:roles',
        (FinanceOperationsController.prototype as never)[method],
      ) as string[];
    expect(rolesOf('listExpenses')).toEqual(
      expect.arrayContaining(['Admin', 'Manager', 'Accountant']),
    );
    expect(rolesOf('listExpenses')).not.toContain('HR');
    expect(rolesOf('incomeStatement')).toContain('Accountant');
    expect(rolesOf('listSalaryStructures')).toEqual(
      expect.arrayContaining(['Admin', 'Manager', 'HR']),
    );
    expect(rolesOf('listSalaryStructures')).not.toContain('Accountant');
    expect(rolesOf('generatePayrollRun')).toContain('HR');
    expect(rolesOf('myPayslips')).toEqual([]);
  });

  it('expense without approval posts immediately with a balanced journal and auto-created accounts', async () => {
    const expense = await asA(() =>
      finance.createExpense(schoolA, adminA, {
        category: 'utilities',
        amount: 1000,
        date: '2026-12-05',
        paymentMethod: 'cash',
        description: 'كهرباء ديسمبر',
      }),
    );
    expect(expense.status).toBe('POSTED');
    expect(expense.paymentMethod).toBe('Cash');
    expect(expense.journalId).toBeTruthy();
    expect(expense.createdByName).toContain('admin-a');

    const journal = await raw.ledgerJournal.findUniqueOrThrow({
      where: { id: expense.journalId as string },
      include: { postings: { include: { account: true }, orderBy: { lineNo: 'asc' } } },
    });
    expect(journal.schoolId).toBe(schoolA);
    expect(Number(journal.totalDebit)).toBe(1000);
    expect(Number(journal.totalCredit)).toBe(1000);
    expect(journal.postings.map((p) => [p.account.code, p.direction])).toEqual([
      ['4400', 'DEBIT'],
      ['1100', 'CREDIT'],
    ]);

    // A posted expense cannot be deleted.
    await expect(asA(() => finance.deleteExpense(schoolA, expense.id))).rejects.toThrow();
  });

  it('pending expense approves into a journal; rejected and deleted drafts never post', async () => {
    const pending = await asA(() =>
      finance.createExpense(schoolA, adminA, {
        category: 'maintenance',
        amount: 400,
        date: '2026-12-06',
        paymentMethod: 'BankTransfer',
        requiresApproval: true,
      }),
    );
    expect(pending.status).toBe('PENDING');
    expect(pending.journalId).toBeNull();

    const approved = await asA(() => finance.approveExpense(schoolA, adminA, pending.id));
    expect(approved.status).toBe('POSTED');
    expect(approved.journalId).toBeTruthy();
    // Safe retry returns the same posted expense.
    const retry = await asA(() => finance.approveExpense(schoolA, adminA, pending.id));
    expect(retry.journalId).toBe(approved.journalId);

    const rejected = await asA(() =>
      finance.createExpense(schoolA, adminA, {
        category: 'marketing',
        amount: 999,
        date: '2026-12-07',
        paymentMethod: 'Cash',
        requiresApproval: true,
      }),
    );
    await asA(() => finance.rejectExpense(schoolA, adminA, rejected.id));

    const draft = await asA(() =>
      finance.createExpense(schoolA, adminA, {
        category: 'رحلات',
        amount: 123,
        date: '2026-12-08',
        paymentMethod: 'Cash',
        requiresApproval: true,
      }),
    );
    const categories = await asA(() => finance.listExpenseCategories(schoolA));
    expect(categories.items).toEqual(
      expect.arrayContaining([
        { key: 'utilities', labelAr: expect.any(String) },
        { key: 'رحلات', labelAr: 'رحلات' },
      ]),
    );
    await asA(() => finance.deleteExpense(schoolA, draft.id));

    const list = await asA(() =>
      finance.listExpenses(schoolA, { from: '2026-12-01', to: '2026-12-31' }),
    );
    // 1000 + 400 counted; the rejected 999 is listed but not in totals.
    expect(list.totals).toEqual({ count: 2, total: 1400 });
    expect(list.items).toHaveLength(3);
  });

  it('salary structures, payroll generate/regenerate/patch/approve/pay and payslips', async () => {
    const employees = await asA(() => finance.listEmployees(schoolA));
    expect(employees.items.map((e) => e.userId)).toEqual(
      expect.arrayContaining([adminA, teacherA1, teacherA2]),
    );
    expect(employees.items.map((e) => e.userId)).not.toContain(teacherB);

    const s1 = await asA(() =>
      finance.upsertSalaryStructure(schoolA, adminA, teacherA1, {
        baseSalary: 5000,
        allowances: [{ label: 'بدل سكن', amount: 1000 }],
        deductions: [{ label: 'تأمينات', amount: 300 }],
      }),
    );
    expect(s1.netMonthly).toBe(5700);
    expect(s1.employeeName).toContain('teacher-a1');
    await asA(() =>
      finance.upsertSalaryStructure(schoolA, adminA, teacherA2, {
        baseSalary: 3000,
        allowances: [],
        deductions: [],
      }),
    );

    // An employee of another school cannot be linked.
    await expect(
      asA(() => finance.upsertSalaryStructure(schoolA, adminA, teacherB, { baseSalary: 1000 })),
    ).rejects.toThrow('الموظف غير موجود');

    const generated = await asA(() =>
      finance.generatePayrollRun(schoolA, adminA, { year: 2026, month: 12 }),
    );
    expect(generated.status).toBe('DRAFT');
    expect(generated.totalNet).toBe(8700);
    expect(generated.items).toHaveLength(2);
    expect(generated.items.every((item) => item.absenceDeduction === 0)).toBe(true);

    // Regenerating the same draft replaces it in place.
    const regenerated = await asA(() =>
      finance.generatePayrollRun(schoolA, adminA, { year: 2026, month: 12 }),
    );
    expect(regenerated.id).toBe(generated.id);
    expect(regenerated.totalNet).toBe(8700);
    expect(regenerated.items).toHaveLength(2);

    // Monthly adjustment for one employee; the structure stays untouched.
    const item2 = regenerated.items.find((item) => item.employeeUserId === teacherA2);
    const patched = await asA(() =>
      finance.patchPayrollItem(schoolA, regenerated.id, item2!.id, {
        deductions: [{ label: 'خصم شهر واحد', amount: 200 }],
        note: 'غياب بدون إذن',
      }),
    );
    expect(patched.totalNet).toBe(8500);
    const structures = await asA(() => finance.listSalaryStructures(schoolA));
    expect(structures.items.find((s) => s.employeeUserId === teacherA2)?.netMonthly).toBe(3000);

    // Payslips are not visible before approval.
    expect((await asA(() => finance.myPayslips(schoolA, teacherA1))).items).toHaveLength(0);

    await asA(() => finance.approvePayrollRun(schoolA, adminA, regenerated.id));
    await expect(
      asA(() => finance.generatePayrollRun(schoolA, adminA, { year: 2026, month: 12 })),
    ).rejects.toThrow('معتمد بالفعل');
    await expect(
      asA(() => finance.patchPayrollItem(schoolA, regenerated.id, item2!.id, { note: 'x' })),
    ).rejects.toThrow();

    const paid = await asA(() =>
      finance.payPayrollRun(schoolA, adminA, regenerated.id, {
        paymentMethod: 'bank',
        date: '2026-12-28',
      }),
    );
    expect(paid.status).toBe('PAID');
    expect(paid.journalId).toBeTruthy();
    const journal = await raw.ledgerJournal.findUniqueOrThrow({
      where: { id: paid.journalId as string },
      include: { postings: { include: { account: true }, orderBy: { lineNo: 'asc' } } },
    });
    expect(Number(journal.totalDebit)).toBe(8500);
    expect(journal.postings.map((p) => [p.account.code, p.direction])).toEqual([
      ['4500', 'DEBIT'],
      ['1200', 'CREDIT'],
    ]);

    // Each employee sees only their own payslip.
    const slips1 = await asA(() => finance.myPayslips(schoolA, teacherA1));
    expect(slips1.items).toHaveLength(1);
    expect(slips1.items[0].netPay).toBe(5700);
    const slips2 = await asA(() => finance.myPayslips(schoolA, teacherA2));
    expect(slips2.items).toHaveLength(1);
    expect(slips2.items[0].netPay).toBe(2800);
  });

  it('purchases: ordered -> received -> paid posts once, paid-on-create posts immediately', async () => {
    const ordered = await asA(() =>
      finance.createPurchase(schoolA, adminA, {
        supplierName: 'مكتبة النور',
        amount: 2000,
        date: '2026-12-09',
        description: 'كتب',
      }),
    );
    expect(ordered.status).toBe('ORDERED');
    expect(ordered.journalId).toBeNull();

    const received = await asA(() => finance.receivePurchase(schoolA, ordered.id));
    expect(received.status).toBe('RECEIVED');

    const paid = await asA(() =>
      finance.payPurchase(schoolA, adminA, ordered.id, {
        paymentMethod: 'BankTransfer',
        date: '2026-12-11',
      }),
    );
    expect(paid.status).toBe('PAID');
    expect(paid.journalId).toBeTruthy();
    const journal = await raw.ledgerJournal.findUniqueOrThrow({
      where: { id: paid.journalId as string },
      include: { postings: { include: { account: true }, orderBy: { lineNo: 'asc' } } },
    });
    expect(journal.postings.map((p) => [p.account.code, p.direction])).toEqual([
      ['4600', 'DEBIT'],
      ['1200', 'CREDIT'],
    ]);

    const paidDirect = await asA(() =>
      finance.createPurchase(schoolA, adminA, {
        supplierName: 'شركة الأدوات',
        amount: 500,
        date: '2026-12-12',
        status: 'PAID',
        paymentMethod: 'Cash',
      }),
    );
    expect(paidDirect.status).toBe('PAID');
    expect(paidDirect.journalId).toBeTruthy();

    // No duplicate expense rows were created for purchases.
    const expenses = await asA(() =>
      finance.listExpenses(schoolA, { from: '2026-12-01', to: '2026-12-31' }),
    );
    expect(expenses.totals.total).toBe(1400);
  });

  it('income statement numbers are exact and unposted fee payment is explicit', async () => {
    const statement = await asA(() =>
      finance.incomeStatement(schoolA, { from: '2026-12-01', to: '2026-12-31' }),
    );
    expect(statement.currency).toBe('EGP');
    expect(statement.revenue.total).toBe(9500); // 10000 - 500 reversed
    expect(statement.revenue.byCategory.fees).toBe(9500);
    expect(statement.expenses.total).toBe(1400);
    expect(statement.expenses.byCategory).toEqual({ utilities: 1000, maintenance: 400 });
    expect(statement.payroll.total).toBe(8500);
    expect(statement.purchases.total).toBe(2500);
    expect(statement.netProfit).toBe(-2900);
    expect(statement.ledger.postedJournals).toBe(5);
    const skipped = statement.ledger.skippedPostings;
    expect(skipped).toEqual([
      expect.objectContaining({ sourceType: 'FeePayment', sourceId: feePaymentId }),
    ]);
  });

  it('suppliers: quick-add dedupes by name, items compute the total, schools stay isolated', async () => {
    const supplier = await asA(() =>
      finance.createSupplier(schoolA, adminA, { name: '  مكتبة   النور ', phone: '0100' }),
    );
    const again = await asA(() =>
      finance.createSupplier(schoolA, adminA, { name: 'مكتبة النور' }),
    );
    expect(again.id).toBe(supplier.id);

    const found = await asA(() => finance.listSuppliers(schoolA, { search: 'النور' }));
    expect(found.items.map((row) => row.id)).toContain(supplier.id);
    const foundB = await asB(() => finance.listSuppliers(schoolB, { search: 'النور' }));
    expect(foundB.items).toHaveLength(0);

    const purchase = await asA(() =>
      finance.createPurchase(schoolA, adminA, {
        supplierId: supplier.id,
        // A wrong client total must be ignored in favour of the lines.
        amount: 1,
        items: [
          { name: 'ورق A4', quantity: 10, unitPrice: 120.5 },
          { name: 'حبر', quantity: 2, unitPrice: 100 },
        ],
        date: '2027-01-05',
      }),
    );
    expect(purchase.amount).toBe(1405);
    expect(purchase.supplierId).toBe(supplier.id);
    expect(purchase.items).toHaveLength(2);
    expect(purchase.items?.[0].lineTotal).toBe(1205);

    // Another school cannot spend against this supplier.
    await expect(
      asB(() =>
        finance.createPurchase(schoolB, adminA, {
          supplierId: supplier.id,
          items: [{ name: 'ورق', quantity: 1, unitPrice: 10 }],
          date: '2027-01-05',
        }),
      ),
    ).rejects.toThrow('غير موجود');
  });

  it('school B sees nothing of school A and cannot act on its records', async () => {
    const expensesB = await asB(() =>
      finance.listExpenses(schoolB, { from: '2026-12-01', to: '2026-12-31' }),
    );
    expect(expensesB.items).toHaveLength(0);
    expect((await asB(() => finance.listSalaryStructures(schoolB))).items).toHaveLength(0);
    expect((await asB(() => finance.listPayrollRuns(schoolB))).items).toHaveLength(0);
    expect((await asB(() => finance.listPurchases(schoolB, {}))).items).toHaveLength(0);
    expect((await asB(() => finance.myPayslips(schoolB, teacherB))).items).toHaveLength(0);

    const runsA = await asA(() => finance.listPayrollRuns(schoolA));
    const runId = runsA.items[0].id;
    await expect(asB(() => finance.getPayrollRun(schoolB, runId))).rejects.toThrow('غير موجود');
    const expensesA = await asA(() =>
      finance.listExpenses(schoolA, { from: '2026-12-01', to: '2026-12-31' }),
    );
    await expect(
      asB(() => finance.approveExpense(schoolB, teacherB, expensesA.items[0].id)),
    ).rejects.toThrow('غير موجود');
    await expect(asB(() => finance.payPayrollRun(schoolB, teacherB, runId, {}))).rejects.toThrow(
      'غير موجود',
    );

    const statementB = await asB(() =>
      finance.incomeStatement(schoolB, { from: '2026-12-01', to: '2026-12-31' }),
    );
    expect(statementB.revenue.total).toBe(0);
    expect(statementB.netProfit).toBe(0);
    expect(statementB.ledger.skippedPostings).toHaveLength(0);
  });
});
