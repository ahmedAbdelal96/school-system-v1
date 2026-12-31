import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { FinanceOperationsService } from '../../src/modules/operations/finance-operations/finance-operations.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';
import { CafeteriaService } from '../../src/modules/operations/cafeteria/cafeteria.service';
import { TaxService } from '../../src/modules/platform/printing/services/tax.service';
import { schoolWindowFor } from '../../src/common/finance/finance-definitions';
import { isSchoolFinanciallyActivated } from '../../src/common/finance/school-currency';

/**
 * Finance phase-2 consistency scenario on a disposable local PostgreSQL.
 * RUN_FINANCE_PHASE2_TEST=true DATABASE_URL=postgresql://postgres@127.0.0.1:55432/school_phase2
 *
 * Hand-calculated (school A, SAR):
 *  manual journals: +1000 cash/equity, then 0.10+0.20=0.30 balanced
 *  expense 200 posted then reversed; expense 50 stays (cash out 50)
 *  purchase 1000 received, pay 400 partial, return 100 (payable part)
 *    -> payable 500, cash out 400, accrual expense 900
 *  payroll gross 3000, deductions 3500 -> excess 500, net 0
 *    (second employee gross 2000 net 2000 paid) totals below use both
 *  cafeteria: top-up 100 cash, sell 3 x 0.10 = 0.30, refund it
 *    -> wallet back to 100, cafeteria revenue net 0, stock restored
 *  VAT: non-Saudi invoice 1150 -> revenue 1000 + VAT payable 150
 *       Saudi invoice 1150 exempt -> revenue 1150, VAT 0
 *  voided invoice 9999 never enters revenue (backfill/reconciliation)
 */
const run = process.env.RUN_FINANCE_PHASE2_TEST === 'true' ? describe : describe.skip;

run('Finance phase 2 consistency (local PostgreSQL)', () => {
  jest.setTimeout(180000);
  const raw = new PrismaClient();
  const tenant = new TenantContextService();
  const prisma = new PrismaService(tenant);
  const ledger = new LedgerService(prisma as any);
  const finance = new FinanceOperationsService(prisma as any, ledger);
  const wallet = new WalletService(prisma as any, ledger);
  const cafeteria = new CafeteriaService(prisma as any, wallet, {} as any, {} as any);
  const tax = new TaxService(prisma as any);
  const suffix = randomUUID().slice(0, 8);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenant.run(schoolId, fn);
  const num = (v: any) => Number(v ?? 0);

  let A = '';
  let B = '';
  let adminA = '';
  let accountantA = '';
  let employee1 = '';
  let employee2 = '';
  let saudiStudent = '';
  let nonSaudiStudent = '';
  let studentB = '';
  let todayIso = '';
  let monthFrom = '';
  let monthTo = '';
  let year = 0;
  let month = 0;

  const mkUser = (schoolId: string, name: string) =>
    raw.users.create({
      data: {
        schoolId,
        fullName: name,
        nameAr: name,
        email: `${suffix}.${randomUUID().slice(0, 8)}@test.local`,
        passwordHash: 'test-only',
      },
    });

  const accountId = async (schoolId: string, code: string) => {
    const account = await raw.ledgerAccount.findFirst({ where: { schoolId, code } });
    if (!account) throw new Error(`account ${code} missing`);
    return account.id;
  };

  const accountBalance = async (schoolId: string, code: string) => {
    const rows = await raw.$queryRaw<Array<{ balance: string }>>`
      SELECT COALESCE(SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END), 0) AS balance
      FROM "ledger_postings" p
      JOIN "ledger_accounts" a ON a."_id" = p."accountId"
      WHERE p."schoolId" = ${schoolId}::uuid AND a."code" = ${code}`;
    return num(rows[0]?.balance);
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new Error('requires local database');
    }
    const a = await raw.schools.create({ data: { name: `Fin2 A ${suffix}`, nameAr: 'مدرسة أ', currency: 'SAR' } });
    const b = await raw.schools.create({ data: { name: `Fin2 B ${suffix}`, currency: 'EGP' } });
    A = a.id;
    B = b.id;
    await raw.schoolSettings.create({ data: { schoolId: A, currency: 'SAR', timezone: 'Asia/Riyadh', financeMode: 'FullAccounting' as any } });
    await raw.schoolSettings.create({ data: { schoolId: B, currency: 'EGP', timezone: 'Africa/Cairo' } });
    await raw.schoolTaxSettings.create({
      data: {
        schoolId: A,
        country: 'SA',
        vatNumber: '300000000000003',
        vatRate: 15,
        saudiTreatment: 'exempt',
        nonSaudiTreatment: 'standard',
      },
    });
    const win = await schoolWindowFor(raw, A);
    todayIso = win.date;
    year = win.dateOnly.getUTCFullYear();
    month = win.dateOnly.getUTCMonth() + 1;
    monthFrom = `${year}-${String(month).padStart(2, '0')}-01`;
    monthTo = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

    adminA = (await mkUser(A, 'Admin A')).id;
    accountantA = (await mkUser(A, 'Accountant A')).id;
    employee1 = (await mkUser(A, 'Employee One')).id;
    employee2 = (await mkUser(A, 'Employee Two')).id;
    const teacherRole = await raw.roles.upsert({
      where: { name: 'Teacher' as any },
      create: { name: 'Teacher' as any },
      update: {},
    });
    await raw.users.updateMany({
      where: { id: { in: [employee1, employee2] } },
      data: { roleId: teacherRole.id },
    });
    const mkStudent = async (schoolId: string, name: string, nationality?: string) => {
      const u = await mkUser(schoolId, name);
      const st = await raw.students.create({
        data: {
          schoolId,
          userId: u.id,
          nationality: nationality ?? null,
          studentCode: `ST-${suffix}-${randomUUID().slice(0, 6)}`,
        },
      });
      return st.id;
    };
    saudiStudent = await mkStudent(A, 'Saudi Student', 'سعودي');
    nonSaudiStudent = await mkStudent(A, 'Non Saudi Student', 'غير سعودي');
    studentB = await mkStudent(B, 'Student B');

    await as(A, () => ledger.seedDefaultAccountsForSchool(A, adminA));
    await as(A, async () =>
      ledger.upsertAccountMapping(A, 'STUDENT_RECEIVABLE', await accountId(A, '1400'), adminA),
    );
    await as(A, async () =>
      ledger.upsertAccountMapping(A, 'TUITION_REVENUE', await accountId(A, '3100'), adminA),
    );
    await as(A, () =>
      ledger.createFinancialPeriod(
        A,
        { name: `شهر ${suffix}`, startDate: monthFrom, endDate: monthTo },
        adminA,
      ),
    );
    const adminB = (await mkUser(B, 'Admin B')).id;
    await as(B, () => ledger.seedDefaultAccountsForSchool(B, adminB));
  });

  afterAll(async () => {
    await raw.$disconnect();
  });

  it('two manual journals both post; same key with different amount conflicts; 0.10+0.20=0.30 balances', async () => {
    const cash = await accountId(A, '1100');
    const equity = await accountId(A, '6100');
    const first = await as(A, () =>
      ledger.postManualJournal(
        A,
        {
          journalDate: todayIso,
          description: 'رأس مال افتتاحي',
          idempotencyKey: `manual-1-${suffix}`,
          lines: [
            { accountId: cash, direction: 'DEBIT', amount: 1000 },
            { accountId: equity, direction: 'CREDIT', amount: 1000 },
          ],
        } as any,
        adminA,
      ),
    );
    const second = await as(A, () =>
      ledger.postManualJournal(
        A,
        {
          journalDate: todayIso,
          description: 'قيد يدوي ثانٍ بكسور',
          idempotencyKey: `manual-2-${suffix}`,
          lines: [
            { accountId: cash, direction: 'DEBIT', amount: 0.1 },
            { accountId: cash, direction: 'DEBIT', amount: 0.2 },
            { accountId: equity, direction: 'CREDIT', amount: 0.3 },
          ],
        } as any,
        adminA,
      ),
    );
    expect(second.id).not.toBe(first.id);
    // Exact retry returns the same journal; different amount conflicts.
    const retry = await as(A, () =>
      ledger.postManualJournal(
        A,
        {
          journalDate: todayIso,
          description: 'رأس مال افتتاحي',
          idempotencyKey: `manual-1-${suffix}`,
          lines: [
            { accountId: cash, direction: 'DEBIT', amount: 1000 },
            { accountId: equity, direction: 'CREDIT', amount: 1000 },
          ],
        } as any,
        adminA,
      ),
    );
    expect(retry.id).toBe(first.id);
    await expect(
      as(A, () =>
        ledger.postManualJournal(
          A,
          {
            journalDate: todayIso,
            description: 'رأس مال افتتاحي',
            idempotencyKey: `manual-1-${suffix}`,
            lines: [
              { accountId: cash, direction: 'DEBIT', amount: 999 },
              { accountId: equity, direction: 'CREDIT', amount: 999 },
            ],
          } as any,
          adminA,
        ),
      ),
    ).rejects.toThrow(/مختلف|تعارض|already|different/i);
    expect(await accountBalance(A, '1100')).toBeCloseTo(1000.3, 2);
  });

  it('expense double-click is idempotent, self-approval is blocked, reversal corrects cash and ledger', async () => {
    const payload = {
      category: 'utilities',
      amount: 200,
      date: todayIso,
      paymentMethod: 'CASH',
      description: 'كهرباء بالخطأ',
      idempotencyKey: `exp-1-${suffix}`,
    };
    const created: any = await as(A, () => finance.createExpense(A, accountantA, payload as any));
    const duplicate: any = await as(A, () => finance.createExpense(A, accountantA, payload as any));
    expect(duplicate.id).toBe(created.id);
    await expect(
      as(A, () => finance.createExpense(A, accountantA, { ...payload, amount: 201 } as any)),
    ).rejects.toThrow(/مختلف|تعارض/i);

    const pending: any = await as(A, () =>
      finance.createExpense(A, accountantA, {
        category: 'rent',
        amount: 50,
        date: todayIso,
        paymentMethod: 'CASH',
        requiresApproval: true,
        idempotencyKey: `exp-2-${suffix}`,
      } as any),
    );
    await expect(as(A, () => finance.approveExpense(A, accountantA, pending.id))).rejects.toThrow(
      /نفسه|فصل/i,
    );
    await as(A, () => finance.approveExpense(A, adminA, pending.id));

    const reversed: any = await as(A, () =>
      finance.reverseExpense(A, adminA, created.id, { reason: 'مبلغ خاطئ' } as any),
    );
    expect(reversed.status).toBe('REVERSED');
    const list: any = await as(A, () =>
      finance.listExpenses(A, { from: monthFrom, to: monthTo } as any),
    );
    expect(num(list.totals.postedTotal)).toBe(50);
    expect(num(list.totals.reversedTotal)).toBe(200);
    expect(num(list.totals.pendingTotal)).toBe(0);
  });

  it('purchase accrual, partial payment, return and supplier payable', async () => {
    const purchase: any = await as(A, () =>
      finance.createPurchase(A, accountantA, {
        supplierName: `مورد ${suffix}`,
        items: [{ name: 'ورق', quantity: 1000, unitPrice: 1 }],
        date: todayIso,
        status: 'ORDERED',
        paymentMethod: 'CASH',
        idempotencyKey: `pur-1-${suffix}`,
      } as any),
    );
    expect(num(purchase.amount)).toBe(1000);
    // Paying an unreceived order must not fake receipt.
    await expect(
      as(A, () => finance.payPurchase(A, accountantA, purchase.id, { amount: 400 } as any)),
    ).rejects.toThrow(/استلم/);

    const suppliersBefore: any = await as(A, () => finance.listSuppliers(A, {} as any));
    const supplierRow = suppliersBefore.items.find((s: any) => s.name.includes(suffix));
    expect(num(supplierRow.unpaidTotal)).toBe(0);
    expect(num(supplierRow.orderedTotal)).toBe(1000);

    await as(A, () => finance.receivePurchase(A, purchase.id, accountantA));
    expect(await accountBalance(A, '2250')).toBeCloseTo(-1000, 2); // credit payable

    const partial: any = await as(A, () =>
      finance.payPurchase(A, accountantA, purchase.id, {
        amount: 400,
        paymentMethod: 'CASH',
        date: todayIso,
        idempotencyKey: `pay-1-${suffix}`,
      } as any),
    );
    expect(partial.status).toBe('PARTIALLY_PAID');
    expect(num(partial.outstandingAmount)).toBe(600);
    const partialRetry: any = await as(A, () =>
      finance.payPurchase(A, accountantA, purchase.id, {
        amount: 400,
        paymentMethod: 'CASH',
        date: todayIso,
        idempotencyKey: `pay-1-${suffix}`,
      } as any),
    );
    expect(num(partialRetry.paidAmount)).toBe(400);

    const returned: any = await as(A, () =>
      finance.returnPurchase(A, accountantA, purchase.id, {
        amount: 100,
        reason: 'تالف',
        paymentMethod: 'CASH',
        date: todayIso,
        idempotencyKey: `ret-1-${suffix}`,
      } as any),
    );
    expect(num(returned.outstandingAmount)).toBe(500);
    expect(await accountBalance(A, '2250')).toBeCloseTo(-500, 2);
    expect(await accountBalance(A, '4600')).toBeCloseTo(900, 2);
  });

  it('payroll excess deduction is visible; approval accrues, payment settles payable', async () => {
    await as(A, () =>
      finance.upsertSalaryStructure(A, adminA, employee1, {
        baseSalary: 3000,
        allowances: [],
        deductions: [{ label: 'سلفة', amount: 3500 }],
      } as any),
    );
    await as(A, () =>
      finance.upsertSalaryStructure(A, adminA, employee2, {
        baseSalary: 2000,
        allowances: [],
        deductions: [],
      } as any),
    );
    const run: any = await as(A, () =>
      finance.generatePayrollRun(A, adminA, { year, month } as any),
    );
    expect(num(run.grossTotal)).toBe(5000);
    expect(num(run.totalNet)).toBe(2000);
    expect(num(run.excessDeductionTotal)).toBe(500);
    const item1 = run.items.find((i: any) => i.employeeUserId === employee1);
    expect(num(item1.excessDeduction)).toBe(500);
    expect(num(item1.netPay)).toBe(0);

    // Manual edit survives regeneration only after explicit confirmation.
    await as(A, () =>
      finance.patchPayrollItem(A, run.id, item1.id, { deductions: [{ label: 'سلفة', amount: 3400 }] } as any),
    );
    await expect(
      as(A, () => finance.generatePayrollRun(A, adminA, { year, month } as any)),
    ).rejects.toThrow(/تعديل يدوي/);
    const regenerated: any = await as(A, () =>
      finance.generatePayrollRun(A, adminA, { year, month, confirmRegenerate: true } as any),
    );
    const edited = regenerated.items.find((i: any) => i.employeeUserId === employee1);
    expect(edited.manuallyEdited).toBe(true);
    expect(num(edited.excessDeduction)).toBe(400);

    await as(A, () => finance.approvePayrollRun(A, adminA, run.id));
    // Gross 5000 expense; net payable 2000; withheld 3000 (not the 400 excess).
    expect(await accountBalance(A, '4500')).toBeCloseTo(5000, 2);
    expect(await accountBalance(A, '2260')).toBeCloseTo(-2000, 2);
    expect(await accountBalance(A, '2270')).toBeCloseTo(-3000, 2);
    await expect(
      as(A, () => finance.patchPayrollItem(A, run.id, item1.id, { deductions: [{ label: 'x', amount: 1 }] } as any)),
    ).rejects.toThrow();

    await as(A, () =>
      finance.payPayrollRun(A, adminA, run.id, { paymentMethod: 'Cash', date: todayIso } as any),
    );
    expect(await accountBalance(A, '2260')).toBeCloseTo(0, 2);
  });

  it('cafeteria sale is atomic with stock, revenue journal and refund restore', async () => {
    const item = await raw.cafeteriaItems.create({
      data: { schoolId: A, name: 'Juice', nameAr: 'عصير', price: 0.1, currency: 'SAR', stock: 10 },
    });
    const walletEntity = await as(A, () => wallet.getWalletByStudent(A, saudiStudent));
    await as(A, () =>
      wallet.topUp(A, walletEntity.id, { amount: 100, paymentMethod: 'Cash' as any }, accountantA),
    );
    const order: any = await as(A, () =>
      cafeteria.createOrder(A, accountantA, {
        studentId: saudiStudent,
        items: [{ itemId: item.id, quantity: 3 }],
        idempotencyKey: `cafe-1-${suffix}`,
      } as any),
    );
    expect(order.status).toBe('Completed');
    expect(num(order.totalPrice)).toBeCloseTo(0.3, 2);
    const afterSale = await raw.cafeteriaItems.findFirst({ where: { id: item.id } });
    expect(afterSale?.stock).toBe(7);
    expect(await accountBalance(A, '3200')).toBeCloseTo(-0.3, 2); // revenue credit

    const refunded: any = await as(A, () =>
      cafeteria.refundOrder(A, order.id, accountantA, { reason: 'خطأ' } as any),
    );
    expect(refunded.status).toBe('Refunded');
    const afterRefund = await raw.cafeteriaItems.findFirst({ where: { id: item.id } });
    expect(afterRefund?.stock).toBe(10);
    expect(await accountBalance(A, '3200')).toBeCloseTo(0, 2);
    const walletAfter = await as(A, () => wallet.getWalletByStudent(A, saudiStudent));
    expect(num(walletAfter.balance)).toBeCloseTo(100, 2);

    // Insufficient stock rejects before any wallet deduction.
    await expect(
      as(A, () =>
        cafeteria.createOrder(A, accountantA, {
          studentId: saudiStudent,
          items: [{ itemId: item.id, quantity: 11 }],
        } as any),
      ),
    ).rejects.toThrow(/المخزون غير كافٍ/);
  });

  it('VAT split by nationality, immutable tax snapshot, voided invoice excluded', async () => {
    const mkInvoice = (studentId: string, amount: number, isVoided = false) =>
      raw.feeInvoices.create({
        data: {
          schoolId: A,
          studentId,
          invoiceNumber: `INV-${suffix}-${randomUUID().slice(0, 6)}`,
          title: 'رسوم',
          currency: 'SAR',
          totalAmount: amount,
          balanceAmount: amount,
          issueDate: new Date(`${todayIso}T00:00:00.000Z`),
          dueDate: new Date(`${todayIso}T00:00:00.000Z`),
          isVoided,
        },
      });
    const nonSaudiInvoice = await mkInvoice(nonSaudiStudent, 1150);
    const saudiInvoice = await mkInvoice(saudiStudent, 1150);
    await mkInvoice(saudiStudent, 9999, true);

    await as(A, () => ledger.applyBackfill(A, adminA, { dryRunFirst: false, dateFrom: monthFrom, dateTo: monthTo } as any));
    // Revenue: 1000 (non-Saudi net) + 1150 (Saudi exempt); VAT payable 150.
    expect(await accountBalance(A, '3100')).toBeCloseTo(-2150, 2);
    expect(await accountBalance(A, '2200')).toBeCloseTo(-150, 2);

    const actor: any = { userId: adminA, schoolId: A, roles: ['Admin'], permissions: ['*'] };
    const printed: any = await as(A, () => tax.taxInvoice(A, actor, nonSaudiInvoice.id));
    expect(num(printed.vatTotal ?? printed.taxTotal ?? printed.vatAmount)).toBeCloseTo(150, 2);
    expect(String(printed.issuedAt).slice(0, 10)).toBe(todayIso);

    // Later nationality/rate changes never change the reprint.
    await raw.students.update({ where: { id: nonSaudiStudent }, data: { nationality: 'سعودي' } });
    await raw.schoolTaxSettings.update({ where: { schoolId: A }, data: { vatRate: 5 } });
    const reprinted: any = await as(A, () => tax.taxInvoice(A, actor, nonSaudiInvoice.id));
    expect(num(reprinted.vatTotal ?? reprinted.taxTotal ?? reprinted.vatAmount)).toBeCloseTo(150, 2);
    expect(num(reprinted.total)).toBeCloseTo(1150, 2);
    await raw.schoolTaxSettings.update({ where: { schoolId: A }, data: { vatRate: 15 } });

    const saudiPrinted: any = await as(A, () => tax.taxInvoice(A, actor, saudiInvoice.id));
    expect(num(saudiPrinted.vatTotal ?? saudiPrinted.taxTotal ?? saudiPrinted.vatAmount)).toBeCloseTo(0, 2);

    const reconciliation: any = await as(A, () => ledger.getReconciliationSummary(A, {} as any));
    expect(reconciliation.matched).toBe(true);
  });

  it('income statement bases, balance sheet and school isolation agree', async () => {
    const statement: any = await as(A, () =>
      finance.incomeStatement(A, { from: monthFrom, to: monthTo } as any),
    );
    // Cash: collections 0 + cafeteria 0 - expenses 50 - payroll paid 2000
    //       - supplier payments 400 = -2450
    expect(statement.cashBasis.labelAr).toContain('نقدي');
    expect(num(statement.cashBasis.net)).toBeCloseTo(-2450, 2);
    // Accrual: revenue 2150 - (expenses 50 + purchases 900 + payroll 5000)
    //          = -3800
    expect(statement.accrualBasis.labelAr).toContain('استحقاقي');
    expect(num(statement.accrualBasis.net)).toBeCloseTo(-3800, 2);

    const pnl: any = await as(A, () =>
      ledger.getProfitAndLoss(A, { dateFrom: monthFrom, dateTo: monthTo } as any),
    );
    expect(num(pnl.netProfitLoss)).toBeCloseTo(-3800, 2);

    const sheet: any = await as(A, () => ledger.getBalanceSheet(A, {} as any));
    expect(sheet.balanced).toBe(true);
    expect(Math.abs(num(sheet.difference))).toBeLessThan(0.01);

    // School B untouched by school A activity; pending intent locks currency.
    const sheetB: any = await as(B, () => ledger.getBalanceSheet(B, {} as any));
    expect(num(sheetB.assets)).toBe(0);
    expect(await isSchoolFinanciallyActivated(raw as any, B)).toBe(false);
    const parentB = await mkUser(B, 'Parent B');
    await raw.walletTopUpIntents.create({
      data: {
        schoolId: B,
        studentId: studentB,
        parentUserId: parentB.id,
        amount: 10,
        currency: 'EGP',
        status: 'Pending',
        idempotencyKey: `pending-${suffix}`,
      },
    });
    expect(await isSchoolFinanciallyActivated(raw as any, B)).toBe(true);
  });
});
