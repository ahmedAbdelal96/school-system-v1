import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import { LedgerService } from '../ledger/ledger.service';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  schoolWindowFor,
  schoolWindowForDate,
  resolveSchoolTimeZone,
} from '../../../common/finance/finance-definitions';
import { computeAbsenceDeduction } from '../admin-operations/admin-operations.calc';
import {
  EXPENSE_CATEGORIES,
  expenseCategoryLabelAr,
  expenseCategoryWarningAr,
  computePayrollBreakdown,
  assertNonNegativeAmount,
  assertPositiveAmount,
  computeNetPay,
  formatDateOnly,
  normalizeMoneyLines,
  normalizePaymentMethod,
  normalizePurchaseItems,
  normalizeSupplierName,
  parseDateOnly,
  paymentAccountCode,
  toDecimal,
  todayDateOnly,
} from './finance-operations.calc';
import {
  CreateExpenseDto,
  CreatePurchaseDto,
  CreateSupplierDto,
  GeneratePayrollRunDto,
  PatchPayrollItemDto,
  PayPayrollRunDto,
  PayPurchaseDto,
  ReturnPurchaseDto,
  ReverseFinanceDto,
  QueryExpensesDto,
  QueryIncomeStatementDto,
  QueryPurchasesDto,
  QuerySuppliersDto,
  UpsertSalaryStructureDto,
} from './finance-operations.dto';

/**
 * Expenses, salary structures, payroll runs, purchases and the income
 * statement.
 *
 * Posting rule for every path in this module: an operation that moves
 * money either posts a balanced ledger journal inside the same database
 * transaction, or the whole operation fails with a clear error. There is
 * no silent skip here (unlike the legacy BillingOnly fee paths): the
 * needed ledger accounts are created automatically per school, and if an
 * existing account is inactive or of the wrong type the operation stops
 * atomically and says why.
 *
 * Payroll journals post at payment time (not approval): approval is an
 * HR/management decision, money leaves cash/bank only when paid.
 *
 * Absence deduction is computed from employeeAttendance + leavePolicies
 * (see generatePayrollRun); absent/late only, never approved leave.
 */

const NON_EMPLOYEE_ROLES = ['Student', 'Parent', 'Guest', 'Partner', 'Superadmin', 'ITSupport'];

type AccountBlueprint = {
  code: string;
  name: string;
  nameAr: string;
  type: 'ASSET' | 'EXPENSE' | 'LIABILITY' | 'CLEARING';
  parentCode?: string;
};

const ACCOUNT_BLUEPRINTS: Record<string, AccountBlueprint> = {
  '1000': { code: '1000', name: 'Assets', nameAr: 'الأصول', type: 'ASSET' },
  '1100': {
    code: '1100',
    name: 'Cash on Hand',
    nameAr: 'النقدية بالصندوق',
    type: 'ASSET',
    parentCode: '1000',
  },
  '1200': {
    code: '1200',
    name: 'Cash in Bank',
    nameAr: 'النقدية بالبنك',
    type: 'ASSET',
    parentCode: '1000',
  },
  '4000': { code: '4000', name: 'Expenses', nameAr: 'المصروفات', type: 'EXPENSE' },
  '4400': {
    code: '4400',
    name: 'Operating Expenses',
    nameAr: 'مصروفات تشغيلية',
    type: 'EXPENSE',
    parentCode: '4000',
  },
  '4500': {
    code: '4500',
    name: 'Salaries and Wages',
    nameAr: 'رواتب وأجور',
    type: 'EXPENSE',
    parentCode: '4000',
  },
  '4600': {
    code: '4600',
    name: 'Purchases',
    nameAr: 'مشتريات',
    type: 'EXPENSE',
    parentCode: '4000',
  },
  '2000': { code: '2000', name: 'Liabilities', nameAr: 'الالتزامات', type: 'LIABILITY' },
  '2250': { code: '2250', name: 'Supplier Payables', nameAr: 'مستحقات الموردين', type: 'LIABILITY', parentCode: '2000' },
  '2260': { code: '2260', name: 'Payroll Payable', nameAr: 'رواتب مستحقة للموظفين', type: 'LIABILITY', parentCode: '2000' },
  '2270': { code: '2270', name: 'Payroll Deductions Payable', nameAr: 'استقطاعات رواتب مستحقة', type: 'LIABILITY', parentCode: '2000' },
  '5000': { code: '5000', name: 'Clearing', nameAr: 'التسويات', type: 'CLEARING' },
  '5100': { code: '5100', name: 'POS Clearing', nameAr: 'تسوية نقاط البيع', type: 'CLEARING', parentCode: '5000' },
};

const EXPENSE_ACCOUNT_CODE = '4400';
const PAYROLL_ACCOUNT_CODE = '4500';
const PURCHASE_ACCOUNT_CODE = '4600';
const SUPPLIER_PAYABLE_CODE = '2250';
const PAYROLL_PAYABLE_CODE = '2260';
const PAYROLL_DEDUCTIONS_CODE = '2270';

type Tx = Prisma.TransactionClient;

@Injectable()
export class FinanceOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  // ------------------------------------------------------------------
  // Shared helpers
  // ------------------------------------------------------------------
  // Writes use updateMany({ id, schoolId }) instead of update({ id }):
  // the central tenant enforcement verifies update/delete ownership via
  // a lookup outside the transaction, which cannot see rows created in
  // the same transaction. updateMany is scoped by the extension itself
  // and stays correct for both new and existing rows.

  private async userNames(
    schoolId: string,
    userIds: Array<string | null | undefined>,
  ): Promise<Map<string, { name: string; role: string | null }>> {
    const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
    if (ids.length === 0) return new Map();
    const users = await this.prisma.users.findMany({
      where: { id: { in: ids }, schoolId },
      select: { id: true, fullName: true, roles: { select: { name: true } } },
    });
    return new Map(
      users.map((user) => [user.id, { name: user.fullName, role: user.roles?.name ?? null }]),
    );
  }

  private async assertEmployee(tx: Tx, schoolId: string, employeeUserId: string) {
    const user = await tx.users.findFirst({
      where: { id: employeeUserId, schoolId, isDeleted: false },
      select: {
        id: true,
        fullName: true,
        status: true,
        roles: { select: { name: true } },
      },
    });
    // A user from another school is reported exactly like a missing user:
    // existence across schools is never leaked.
    if (!user || !user.roles || NON_EMPLOYEE_ROLES.includes(user.roles.name)) {
      throw new NotFoundException('الموظف غير موجود في هذه المدرسة');
    }
    if (user.status && user.status !== 'Active') {
      throw new ConflictException(`حساب الموظف «${user.fullName}» غير نشط`);
    }
    return user;
  }

  /**
   * Create the needed ledger accounts for this school if missing.
   * Existing accounts must be active and of the expected type, otherwise
   * the operation stops with a clear error (never a silent skip).
   */
  private async ensureAccounts(tx: Tx, schoolId: string, codes: string[]): Promise<void> {
    const ordered: string[] = [];
    const visit = (code: string) => {
      const blueprint = ACCOUNT_BLUEPRINTS[code];
      if (!blueprint || ordered.includes(code)) return;
      if (blueprint.parentCode) visit(blueprint.parentCode);
      ordered.push(code);
    };
    codes.forEach(visit);

    const existing = await tx.ledgerAccount.findMany({
      where: { schoolId, code: { in: ordered } },
      select: { id: true, code: true, type: true, isActive: true },
    });
    const byCode = new Map(existing.map((account) => [account.code, account]));
    const idByCode = new Map(existing.map((account) => [account.code, account.id]));

    for (const code of ordered) {
      const blueprint = ACCOUNT_BLUEPRINTS[code];
      const account = byCode.get(code);
      if (account) {
        if (account.type !== blueprint.type) {
          throw new ConflictException(
            `حساب الأستاذ ${code} (${blueprint.nameAr}) موجود بنوع مختلف (${account.type})، صحّحه من شجرة الحسابات قبل المتابعة`,
          );
        }
        if (!account.isActive) {
          throw new ConflictException(
            `حساب الأستاذ ${code} (${blueprint.nameAr}) موقوف، فعّله من شجرة الحسابات قبل المتابعة`,
          );
        }
        continue;
      }
      const created = await tx.ledgerAccount.create({
        data: {
          schoolId,
          code: blueprint.code,
          name: blueprint.name,
          nameAr: blueprint.nameAr,
          type: blueprint.type,
          normalBalance: blueprint.type === 'LIABILITY' ? 'CREDIT' : 'DEBIT',
          parentAccountId: blueprint.parentCode
            ? (idByCode.get(blueprint.parentCode) ?? null)
            : null,
          isActive: true,
        },
        select: { id: true, code: true },
      });
      idByCode.set(created.code, created.id);
    }
  }

  /** Mapped account code (type-checked in LedgerService), else fallback. */
  private async mappedCode(tx: Tx, schoolId: string, key: string, fallback: string): Promise<string> {
    return this.ledger.resolveMappedCode(tx, schoolId, key, fallback);
  }

  private async paymentCreditCode(tx: Tx, schoolId: string, paymentMethod: string): Promise<string> {
    const method = normalizePaymentMethod(paymentMethod);
    const fallback = paymentAccountCode(method);
    const key = method === 'Cash' ? 'CASH' : method === 'BankTransfer' ? 'BANK' : 'CARD_CLEARING';
    return this.mappedCode(tx, schoolId, key, fallback);
  }

  /** Generic balanced journal from mapped/fallback account codes. */
  private async postJournal(
    tx: Tx,
    input: {
      schoolId: string;
      currency: string;
      date: Date;
      sourceType: string;
      sourceId: string;
      sourceEventType: string;
      description: string;
      createdBy?: string | null;
      lines: Array<{ accountCode: string; direction: 'DEBIT' | 'CREDIT'; amount: Prisma.Decimal; memo?: string }>;
    },
  ): Promise<string> {
    const lines = input.lines.filter((line) => line.amount.gt(0));
    await this.ensureAccounts(tx, input.schoolId, lines.map((l) => l.accountCode));
    const journal = await this.ledger.createJournal(
      {
        schoolId: input.schoolId,
        journalDate: input.date,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceEventType: input.sourceEventType,
        description: input.description,
        currency: input.currency,
        sourceIdempotencyKey: `ledger:${input.sourceType}:${input.sourceId}:${input.sourceEventType}`,
        createdBy: input.createdBy ?? null,
        lines: lines.map((line) => ({
          accountCode: line.accountCode,
          direction: line.direction,
          amount: line.amount.toNumber(),
          memo: line.memo ?? input.description,
        })),
      },
      tx,
    );
    return journal.id;
  }

  private fingerprint(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  /** Reasonable operation date: not future (school tz), not ancient. */
  private async assertOperationDate(tx: Tx, schoolId: string, date: Date, label: string): Promise<void> {
    const win = await schoolWindowFor(tx, schoolId);
    if (date.getTime() > win.dateOnly.getTime()) {
      throw new BadRequestException(`${label} في المستقبل بتوقيت المدرسة — سجّل العملية بتاريخ حدوثها`);
    }
    if (date.getTime() < win.dateOnly.getTime() - 10 * 366 * 86400000) {
      throw new BadRequestException(`${label} أقدم من عشر سنوات — راجع التاريخ`);
    }
  }

  private async schoolToday(tx: Tx, schoolId: string): Promise<Date> {
    return (await schoolWindowFor(tx, schoolId)).dateOnly;
  }

  /** Post a balanced debit-expense / credit-cash-or-bank journal. */
  private async postMoneyOutJournal(
    tx: Tx,
    input: {
      schoolId: string;
      currency: string;
      debitAccountCode: string;
      paymentMethod: string;
      amount: Prisma.Decimal;
      date: Date;
      sourceType: string;
      sourceId: string;
      sourceEventType: string;
      description: string;
      createdBy?: string | null;
    },
  ): Promise<string> {
    const creditCode = await this.paymentCreditCode(tx, input.schoolId, input.paymentMethod);
    const debitKey = input.debitAccountCode === EXPENSE_ACCOUNT_CODE
      ? 'OPERATING_EXPENSE'
      : input.debitAccountCode === PAYROLL_ACCOUNT_CODE
        ? 'SALARIES_EXPENSE'
        : input.debitAccountCode === PURCHASE_ACCOUNT_CODE
          ? 'PURCHASES_EXPENSE'
          : null;
    const debitCode = debitKey
      ? await this.mappedCode(tx, input.schoolId, debitKey, input.debitAccountCode)
      : input.debitAccountCode;
    await this.ensureAccounts(tx, input.schoolId, [debitCode, creditCode]);
    const journal = await this.ledger.createJournal(
      {
        schoolId: input.schoolId,
        journalDate: input.date,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceEventType: input.sourceEventType,
        description: input.description,
        currency: input.currency,
        sourceIdempotencyKey: `ledger:${input.sourceType}:${input.sourceId}:${input.sourceEventType}`,
        createdBy: input.createdBy ?? null,
        lines: [
          {
            accountCode: debitCode,
            direction: 'DEBIT',
            amount: input.amount.toNumber(),
            memo: input.description,
          },
          {
            accountCode: creditCode,
            direction: 'CREDIT',
            amount: input.amount.toNumber(),
            memo: input.description,
          },
        ],
      },
      tx,
    );
    return journal.id;
  }

  private dateRange(from?: string, to?: string): { from: Date; to: Date } {
    const today = todayDateOnly();
    const fromDate = from
      ? parseDateOnly(from, 'تاريخ البداية')
      : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const toDate = to ? parseDateOnly(to, 'تاريخ النهاية') : today;
    if (fromDate > toDate) {
      throw new BadRequestException('تاريخ البداية بعد تاريخ النهاية');
    }
    return { from: fromDate, to: toDate };
  }

  // ------------------------------------------------------------------
  // Expenses
  // ------------------------------------------------------------------

  private mapExpense(
    expense: {
      id: string;
      category: string;
      amount: Prisma.Decimal;
      currency: string;
      date: Date;
      paymentMethod: string;
      status: string;
      description: string | null;
      attachmentUrl: string | null;
      requiresApproval: boolean;
      journalId: string | null;
      reversedAt?: Date | null;
      reversalReason?: string | null;
      reversalJournalId?: string | null;
      createdBy: string | null;
      approvedBy: string | null;
      createdAt: Date;
    },
    names: Map<string, { name: string; role: string | null }>,
  ) {
    return {
      id: expense.id,
      category: expense.category,
      categoryLabelAr: expenseCategoryLabelAr(expense.category),
      amount: toDecimal(expense.amount).toNumber(),
      currency: expense.currency,
      date: formatDateOnly(expense.date),
      paymentMethod: expense.paymentMethod,
      status: expense.status,
      description: expense.description,
      attachmentUrl: expense.attachmentUrl,
      requiresApproval: expense.requiresApproval,
      journalId: expense.journalId,
      reversedAt: expense.reversedAt?.toISOString() ?? null,
      reversalReason: expense.reversalReason ?? null,
      reversalJournalId: expense.reversalJournalId ?? null,
      warningAr: expenseCategoryWarningAr(expense.category),
      createdByName: expense.createdBy ? (names.get(expense.createdBy)?.name ?? null) : null,
      approvedByName: expense.approvedBy ? (names.get(expense.approvedBy)?.name ?? null) : null,
      createdAt: expense.createdAt.toISOString(),
    };
  }

  async listExpenses(schoolId: string, query: QueryExpensesDto) {
    const { from, to } = this.dateRange(query.from, query.to);
    const status = query.status?.trim().toUpperCase();
    if (status && !['PENDING', 'POSTED', 'REJECTED', 'REVERSED'].includes(status)) {
      throw new BadRequestException('حالة المصروف غير معروفة');
    }
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const where = {
      schoolId,
      currency,
      date: { gte: from, lte: to },
      ...(query.category?.trim() ? { category: query.category.trim() } : {}),
      ...(status ? { status: status as never } : {}),
    };
    const [expenses, grouped] = await Promise.all([
      this.prisma.financeExpense.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 1000,
      }),
      // Totals from an aggregate over the WHOLE filtered set, never
      // from the capped 1000-row page.
      this.prisma.financeExpense.groupBy({
        by: ['status'],
        where,
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);
    const names = await this.userNames(
      schoolId,
      expenses.flatMap((expense) => [expense.createdBy, expense.approvedBy]),
    );
    const byStatus = new Map(grouped.map((g) => [g.status, g]));
    const sumOf = (st: string) => toDecimal(byStatus.get(st as never)?._sum.amount ?? 0);
    const countOf = (st: string) => byStatus.get(st as never)?._count._all ?? 0;
    const postedTotal = sumOf('POSTED');
    return {
      currency,
      items: expenses.map((expense) => this.mapExpense(expense, names)),
      totals: {
        // «إجمالي المصروفات المرحّلة» — pending/rejected/reversed never
        // inflate money spent. approvedTotal is the same posted number
        // under its old name for older clients (there is no APPROVED
        // expense status; approval posts the expense).
        count: countOf('POSTED'),
        total: postedTotal.toNumber(),
        totalLabelAr: 'إجمالي المصروفات المرحّلة في الفترة',
        postedTotal: postedTotal.toNumber(),
        approvedTotal: postedTotal.toNumber(),
        pendingTotal: sumOf('PENDING').toNumber(),
        pendingCount: countOf('PENDING'),
        rejectedTotal: sumOf('REJECTED').toNumber(),
        reversedTotal: sumOf('REVERSED').toNumber(),
        reversedCount: countOf('REVERSED'),
      },
    };
  }

  async createExpense(schoolId: string, userId: string, dto: CreateExpenseDto) {
    const category = dto.category.trim();
    if (!category) throw new BadRequestException('تصنيف المصروف مطلوب');
    const amount = assertPositiveAmount(dto.amount, 'مبلغ المصروف');
    const date = parseDateOnly(dto.date, 'تاريخ المصروف');
    const paymentMethod = normalizePaymentMethod(dto.paymentMethod);
    const requiresApproval = dto.requiresApproval === true;
    const idempotencyKey = dto.idempotencyKey?.trim() || null;
    const requestHash = this.fingerprint({
      category, amount: amount.toFixed(2), date: formatDateOnly(date), paymentMethod,
      requiresApproval, description: dto.description?.trim() || null,
    });

    const expense = await this.prisma.$transaction(async (tx) => {
      const currency = await resolveSchoolCurrency(tx, schoolId);
      await this.assertOperationDate(tx, schoolId, date, 'تاريخ المصروف');
      if (idempotencyKey) {
        const existing = await tx.financeExpense.findFirst({ where: { schoolId, idempotencyKey } });
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new ConflictException('مفتاح عدم التكرار استُخدم لمصروف مختلف — حدّث الصفحة وحاول مجددًا');
          }
          return existing;
        }
      }
      const created = await tx.financeExpense.create({
        data: {
          schoolId,
          category,
          amount,
          currency,
          date,
          paymentMethod,
          status: requiresApproval ? 'PENDING' : 'POSTED',
          description: dto.description?.trim() || null,
          attachmentUrl: dto.attachmentUrl?.trim() || null,
          requiresApproval,
          idempotencyKey,
          requestHash,
          createdBy: userId,
          approvedBy: requiresApproval ? null : userId,
          approvedAt: requiresApproval ? null : new Date(),
        },
      });
      if (!requiresApproval) {
        const journalId = await this.postMoneyOutJournal(tx, {
          schoolId,
          currency,
          debitAccountCode: EXPENSE_ACCOUNT_CODE,
          paymentMethod,
          amount,
          date,
          sourceType: 'FinanceExpense',
          sourceId: created.id,
          sourceEventType: 'POSTED',
          description: `مصروف ${category}${created.description ? `: ${created.description}` : ''}`,
          createdBy: userId,
        });
        await tx.financeExpense.updateMany({
          where: { id: created.id, schoolId },
          data: { journalId },
        });
        return tx.financeExpense.findFirstOrThrow({
          where: { id: created.id, schoolId },
        });
      }
      return created;
    });
    const names = await this.userNames(schoolId, [expense.createdBy, expense.approvedBy]);
    return this.mapExpense(expense, names);
  }

  async approveExpense(schoolId: string, userId: string, expenseId: string) {
    const expense = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financeExpense.findFirst({
        where: { id: expenseId, schoolId },
      });
      if (!existing) throw new NotFoundException('المصروف غير موجود');
      if (existing.status === 'POSTED') return existing; // safe retry
      if (existing.status !== 'PENDING') {
        throw new ConflictException('لا يمكن اعتماد مصروف مرفوض أو معكوس');
      }
      if (existing.createdBy && existing.createdBy === userId) {
        throw new ForbiddenException('فصل المهام: منشئ المصروف لا يعتمده بنفسه — اطلب اعتماد مستخدم آخر');
      }
      const updated = await tx.financeExpense.updateMany({
        where: { id: expenseId, schoolId, status: 'PENDING' },
        data: { status: 'POSTED', approvedBy: userId, approvedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المصروف أثناء الاعتماد، حدّث الصفحة وحاول مجددًا');
      }
      const journalId = await this.postMoneyOutJournal(tx, {
        schoolId,
        currency: existing.currency,
        debitAccountCode: EXPENSE_ACCOUNT_CODE,
        paymentMethod: existing.paymentMethod,
        amount: toDecimal(existing.amount),
        date: existing.date,
        sourceType: 'FinanceExpense',
        sourceId: existing.id,
        sourceEventType: 'POSTED',
        description: `مصروف ${existing.category}${existing.description ? `: ${existing.description}` : ''}`,
        createdBy: userId,
      });
      await tx.financeExpense.updateMany({
        where: { id: expenseId, schoolId },
        data: { journalId },
      });
      return tx.financeExpense.findFirstOrThrow({ where: { id: expenseId, schoolId } });
    });
    const names = await this.userNames(schoolId, [expense.createdBy, expense.approvedBy]);
    return this.mapExpense(expense, names);
  }

  async rejectExpense(schoolId: string, userId: string, expenseId: string) {
    const expense = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financeExpense.findFirst({
        where: { id: expenseId, schoolId },
      });
      if (!existing) throw new NotFoundException('المصروف غير موجود');
      if (existing.status === 'REJECTED') return existing; // safe retry
      if (existing.status !== 'PENDING') {
        throw new ConflictException('المصروف المرحّل لا يمكن رفضه — اعكسه بقيد عكسي بدلًا من ذلك');
      }
      const updated = await tx.financeExpense.updateMany({
        where: { id: expenseId, schoolId, status: 'PENDING' },
        data: { status: 'REJECTED', approvedBy: userId, approvedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المصروف أثناء الرفض، حدّث الصفحة وحاول مجددًا');
      }
      return tx.financeExpense.findFirstOrThrow({ where: { id: expenseId, schoolId } });
    });
    const names = await this.userNames(schoolId, [expense.createdBy, expense.approvedBy]);
    return this.mapExpense(expense, names);
  }

  async deleteExpense(schoolId: string, expenseId: string) {
    const existing = await this.prisma.financeExpense.findFirst({
      where: { id: expenseId, schoolId },
      select: { id: true, status: true },
    });
    if (!existing) throw new NotFoundException('المصروف غير موجود');
    if (existing.status !== 'PENDING') {
      throw new ConflictException('لا يمكن حذف إلا مصروفًا ما زال بانتظار الاعتماد');
    }
    const deleted = await this.prisma.financeExpense.deleteMany({
      where: { id: expenseId, schoolId, status: 'PENDING' },
    });
    if (deleted.count !== 1) {
      throw new ConflictException('تغيّرت حالة المصروف أثناء الحذف، حدّث الصفحة وحاول مجددًا');
    }
    return { id: expenseId, deleted: true };
  }

  /** Reverse a posted expense with a documented reversing journal. */
  async reverseExpense(schoolId: string, userId: string, expenseId: string, dto: ReverseFinanceDto) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 3) throw new BadRequestException('سبب عكس المصروف مطلوب');
    const expense = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financeExpense.findFirst({ where: { id: expenseId, schoolId } });
      if (!existing) throw new NotFoundException('المصروف غير موجود');
      if (existing.status === 'REVERSED') return existing; // safe retry
      if (existing.status !== 'POSTED') {
        throw new ConflictException('لا يُعكس إلا مصروف مرحّل — المعلّق يُرفض أو يُحذف');
      }
      if (!existing.journalId) {
        throw new ConflictException('المصروف المرحّل بلا قيد محاسبي — راجع المحاسبة قبل العكس');
      }
      const updated = await tx.financeExpense.updateMany({
        where: { id: expenseId, schoolId, status: 'POSTED' },
        data: { status: 'REVERSED', reversedAt: new Date(), reversedBy: userId, reversalReason: reason },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المصروف أثناء العكس، حدّث الصفحة وحاول مجددًا');
      }
      const reversal = await this.ledger.reverseJournal(existing.journalId, reason, userId, tx, {
        sourceType: 'FinanceExpense',
        sourceId: existing.id,
        sourceEventType: 'REVERSED',
        sourceIdempotencyKey: `ledger:FinanceExpense:${existing.id}:REVERSED`,
        description: `عكس مصروف ${existing.category}: ${reason}`,
      });
      await tx.financeExpense.updateMany({
        where: { id: expenseId, schoolId },
        data: { reversalJournalId: reversal.id },
      });
      return tx.financeExpense.findFirstOrThrow({ where: { id: expenseId, schoolId } });
    });
    const names = await this.userNames(schoolId, [expense.createdBy, expense.approvedBy]);
    return this.mapExpense(expense, names);
  }

  async listExpenseCategories(schoolId: string) {
    const used = await this.prisma.financeExpense.groupBy({
      by: ['category'],
      where: { schoolId },
    });
    const items = EXPENSE_CATEGORIES.map((category) => ({ ...category }));
    const known = new Set(items.map((category) => category.key));
    for (const row of used) {
      if (!known.has(row.category)) {
        items.push({ key: row.category, labelAr: row.category });
      }
    }
    return { items };
  }

  // ------------------------------------------------------------------
  // Employees & salary structures
  // ------------------------------------------------------------------

  async listEmployees(schoolId: string) {
    const users = await this.prisma.users.findMany({
      where: {
        schoolId,
        isDeleted: false,
        OR: [{ status: 'Active' }, { status: null }],
        roles: { name: { notIn: NON_EMPLOYEE_ROLES as never } },
      },
      select: { id: true, fullName: true, roles: { select: { name: true } } },
      orderBy: { fullName: 'asc' },
      take: 1000,
    });
    return {
      items: users.map((user) => ({
        userId: user.id,
        name: user.fullName,
        role: user.roles?.name ?? null,
      })),
    };
  }

  private mapSalaryStructure(
    structure: {
      id: string;
      employeeUserId: string;
      baseSalary: Prisma.Decimal;
      allowances: Prisma.JsonValue;
      deductions: Prisma.JsonValue;
      currency: string;
      isActive: boolean;
    },
    names: Map<string, { name: string; role: string | null }>,
  ) {
    const allowances = normalizeMoneyLines(structure.allowances, 'البدلات');
    const deductions = normalizeMoneyLines(structure.deductions, 'الخصومات');
    const employee = names.get(structure.employeeUserId);
    return {
      id: structure.id,
      employeeUserId: structure.employeeUserId,
      employeeName: employee?.name ?? null,
      role: employee?.role ?? null,
      baseSalary: toDecimal(structure.baseSalary).toNumber(),
      allowances,
      deductions,
      netMonthly: computeNetPay({
        baseSalary: structure.baseSalary,
        allowances,
        deductions,
      }).toNumber(),
      excessDeduction: computePayrollBreakdown({
        baseSalary: structure.baseSalary,
        allowances,
        deductions,
      }).excessDeduction.toNumber(),
      currency: structure.currency,
      isActive: structure.isActive,
    };
  }

  async listSalaryStructures(schoolId: string) {
    const structures = await this.prisma.salaryStructure.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'asc' },
      take: 1000,
    });
    const names = await this.userNames(
      schoolId,
      structures.map((structure) => structure.employeeUserId),
    );
    return {
      items: structures.map((structure) => this.mapSalaryStructure(structure, names)),
    };
  }

  async upsertSalaryStructure(
    schoolId: string,
    userId: string,
    employeeUserId: string,
    dto: UpsertSalaryStructureDto,
  ) {
    const baseSalary = assertNonNegativeAmount(dto.baseSalary, 'الراتب الأساسي');
    const allowances = normalizeMoneyLines(dto.allowances ?? [], 'البدلات');
    const deductions = normalizeMoneyLines(dto.deductions ?? [], 'الخصومات');

    const structure = await this.prisma.$transaction(async (tx) => {
      await this.assertEmployee(tx, schoolId, employeeUserId);
      const schoolCurrency = await resolveSchoolCurrency(tx, schoolId);
      const currency = assertCurrencyMatches(schoolCurrency, dto.currency);
      const existing = await tx.salaryStructure.findFirst({
        where: { schoolId, employeeUserId },
      });
      const data = {
        baseSalary,
        allowances: allowances as unknown as Prisma.InputJsonValue,
        deductions: deductions as unknown as Prisma.InputJsonValue,
        currency,
        isActive: dto.isActive ?? existing?.isActive ?? true,
        updatedBy: userId,
      };
      if (existing) {
        await tx.salaryStructure.updateMany({
          where: { id: existing.id, schoolId },
          data,
        });
        return tx.salaryStructure.findFirstOrThrow({
          where: { id: existing.id, schoolId },
        });
      }
      return tx.salaryStructure.create({
        data: { schoolId, employeeUserId, createdBy: userId, ...data },
      });
    });
    const names = await this.userNames(schoolId, [structure.employeeUserId]);
    return this.mapSalaryStructure(structure, names);
  }

  // ------------------------------------------------------------------
  // Payroll runs
  // ------------------------------------------------------------------

  private mapPayrollItem(
    item: {
      id: string;
      employeeUserId: string;
      baseSalary: Prisma.Decimal;
      allowances: Prisma.JsonValue;
      deductions: Prisma.JsonValue;
      absenceDeduction: Prisma.Decimal;
      grossPay?: Prisma.Decimal;
      totalDeductions?: Prisma.Decimal;
      excessDeduction?: Prisma.Decimal;
      netPay: Prisma.Decimal;
      manuallyEdited?: boolean;
      note: string | null;
    },
    names: Map<string, { name: string; role: string | null }>,
  ) {
    return {
      id: item.id,
      employeeUserId: item.employeeUserId,
      employeeName: names.get(item.employeeUserId)?.name ?? null,
      baseSalary: toDecimal(item.baseSalary).toNumber(),
      allowances: normalizeMoneyLines(item.allowances, 'البدلات'),
      deductions: normalizeMoneyLines(item.deductions, 'الخصومات'),
      absenceDeduction: toDecimal(item.absenceDeduction).toNumber(),
      grossPay: toDecimal(item.grossPay ?? 0).toNumber(),
      totalDeductions: toDecimal(item.totalDeductions ?? 0).toNumber(),
      excessDeduction: toDecimal(item.excessDeduction ?? 0).toNumber(),
      netPay: toDecimal(item.netPay).toNumber(),
      manuallyEdited: Boolean(item.manuallyEdited),
      note: item.note,
    };
  }

  private async mapPayrollRun(
    schoolId: string,
    run: {
      id: string;
      year: number;
      month: number;
      status: string;
      currency: string;
      totalNet: Prisma.Decimal;
      paymentMethod: string | null;
      paidDate: Date | null;
      journalId: string | null;
      accrualJournalId?: string | null;
      grossTotal?: Prisma.Decimal;
      deductionsTotal?: Prisma.Decimal;
      excessDeductionTotal?: Prisma.Decimal;
      reversedAt?: Date | null;
      reversalReason?: string | null;
      items: Array<Parameters<FinanceOperationsService['mapPayrollItem']>[0]>;
    },
  ) {
    const names = await this.userNames(
      schoolId,
      run.items.map((item) => item.employeeUserId),
    );
    return {
      id: run.id,
      year: run.year,
      month: run.month,
      status: run.status,
      currency: run.currency,
      totalNet: toDecimal(run.totalNet).toNumber(),
      paymentMethod: run.paymentMethod,
      paidDate: formatDateOnly(run.paidDate),
      paidAt: formatDateOnly(run.paidDate),
      journalId: run.journalId,
      accrualJournalId: run.accrualJournalId ?? null,
      grossTotal: toDecimal(run.grossTotal ?? 0).toNumber(),
      deductionsTotal: toDecimal(run.deductionsTotal ?? 0).toNumber(),
      excessDeductionTotal: toDecimal(run.excessDeductionTotal ?? 0).toNumber(),
      reversedAt: run.reversedAt?.toISOString() ?? null,
      reversalReason: run.reversalReason ?? null,
      items: run.items.map((item) => this.mapPayrollItem(item, names)),
    };
  }

  private async getRunOrThrow(schoolId: string, runId: string) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, schoolId },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
    if (!run) throw new NotFoundException('مسير الرواتب غير موجود');
    return run;
  }

  async generatePayrollRun(schoolId: string, userId: string, dto: GeneratePayrollRunDto) {
    const run = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`payroll:${schoolId}:${dto.year}-${dto.month}`}, 0))`;
      const structures = await tx.salaryStructure.findMany({
        where: { schoolId, isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      if (structures.length === 0) {
        throw new BadRequestException(
          'لا توجد هياكل رواتب نشطة، أضف هيكل راتب لموظف واحد على الأقل أولًا',
        );
      }
      // Every structure must still point at an active employee of THIS
      // school; a stale structure stops generation loudly instead of
      // silently paying (or silently dropping) someone.
      for (const structure of structures) {
        await this.assertEmployee(tx, schoolId, structure.employeeUserId);
      }
      const currency = await resolveSchoolCurrency(tx, schoolId);

      const existing = await tx.payrollRun.findFirst({
        where: { schoolId, year: dto.year, month: dto.month },
        include: { items: true },
      });
      if (existing && existing.status !== 'DRAFT') {
        throw new ConflictException(
          `مسير رواتب ${dto.month}/${dto.year} معتمد بالفعل ولا يمكن إعادة توليده`,
        );
      }
      const manualItems = new Map(
        (existing?.items ?? []).filter((i) => i.manuallyEdited).map((i) => [i.employeeUserId, i]),
      );
      if (manualItems.size > 0 && dto.confirmRegenerate !== true) {
        throw new ConflictException(
          `في المسودة ${manualItems.size} تعديل يدوي — إعادة التوليد ستحفظها، أكّد إعادة التوليد للمتابعة`,
        );
      }

      // Absence deduction from recorded employee attendance for this
      // month + the school leave policy (defaults: /30, full day rate).
      // Only absent/late days count; approved leave & permission never deduct.
      const policy = await tx.leavePolicies.findFirst({ where: { schoolId } });
      const monthStart = new Date(Date.UTC(dto.year, dto.month - 1, 1));
      const monthEnd = new Date(Date.UTC(dto.year, dto.month, 1));
      const attendanceRows = await tx.employeeAttendance.findMany({
        where: {
          schoolId, date: { gte: monthStart, lt: monthEnd },
          status: { in: ['absent', 'late'] },
          employeeUserId: { in: structures.map((st) => st.employeeUserId) },
        },
        select: { employeeUserId: true, status: true },
      });
      const absenceByEmployee = new Map<string, { absent: number; late: number }>();
      for (const row of attendanceRows) {
        const c = absenceByEmployee.get(row.employeeUserId) ?? { absent: 0, late: 0 };
        if (row.status === 'absent') c.absent++; else c.late++;
        absenceByEmployee.set(row.employeeUserId, c);
      }
      const itemData = structures.map((structure) => {
        const manual = manualItems.get(structure.employeeUserId);
        const allowances = manual
          ? normalizeMoneyLines(manual.allowances, 'البدلات')
          : normalizeMoneyLines(structure.allowances, 'البدلات');
        const deductions = manual
          ? normalizeMoneyLines(manual.deductions, 'الخصومات')
          : normalizeMoneyLines(structure.deductions, 'الخصومات');
        const counts = absenceByEmployee.get(structure.employeeUserId) ?? { absent: 0, late: 0 };
        const absenceDeduction = computeAbsenceDeduction({
          baseSalary: structure.baseSalary,
          absentDays: counts.absent,
          lateDays: counts.late,
          workDaysPerMonth: policy?.workDaysPerMonth ?? 30,
          absenceRate: policy?.absenceDeductionRate ?? 1,
          lateRate: policy?.lateDeductionRate ?? 0,
        });
        const breakdown = computePayrollBreakdown({
          baseSalary: structure.baseSalary,
          allowances,
          deductions,
          absenceDeduction,
        });
        return {
          schoolId,
          employeeUserId: structure.employeeUserId,
          baseSalary: toDecimal(structure.baseSalary),
          allowances: allowances as unknown as Prisma.InputJsonValue,
          deductions: deductions as unknown as Prisma.InputJsonValue,
          absenceDeduction,
          grossPay: breakdown.grossPay,
          totalDeductions: breakdown.totalDeductions,
          excessDeduction: breakdown.excessDeduction,
          netPay: breakdown.netPay,
          manuallyEdited: Boolean(manual),
          note: manual?.note ?? null,
        };
      });
      const totalNet = itemData.reduce((sum, item) => sum.plus(item.netPay), new Prisma.Decimal(0));
      const grossTotal = itemData.reduce((sum, item) => sum.plus(item.grossPay), new Prisma.Decimal(0));
      const deductionsTotal = itemData.reduce((sum, item) => sum.plus(item.totalDeductions), new Prisma.Decimal(0));
      const excessDeductionTotal = itemData.reduce((sum, item) => sum.plus(item.excessDeduction), new Prisma.Decimal(0));

      let runId: string;
      if (existing) {
        // Regenerating a draft replaces it in place (same run id).
        await tx.payrollRunItem.deleteMany({ where: { runId: existing.id, schoolId } });
        await tx.payrollRun.updateMany({
          where: { id: existing.id, schoolId, status: 'DRAFT' },
          data: { currency, totalNet, grossTotal, deductionsTotal, excessDeductionTotal },
        });
        runId = existing.id;
      } else {
        const created = await tx.payrollRun.create({
          data: {
            schoolId,
            year: dto.year,
            month: dto.month,
            status: 'DRAFT',
            currency,
            totalNet,
            grossTotal,
            deductionsTotal,
            excessDeductionTotal,
            createdBy: userId,
          },
        });
        runId = created.id;
      }
      await tx.payrollRunItem.createMany({
        data: itemData.map((item) => ({ ...item, runId })),
      });
      return tx.payrollRun.findFirstOrThrow({
        where: { id: runId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    return this.mapPayrollRun(schoolId, run);
  }

  async patchPayrollItem(
    schoolId: string,
    runId: string,
    itemId: string,
    dto: PatchPayrollItemDto,
  ) {
    const run = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "payroll_runs" WHERE "_id" = ${runId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existingRun = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId },
        select: { id: true, status: true },
      });
      if (!existingRun) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existingRun.status !== 'DRAFT') {
        throw new ConflictException('لا يمكن تعديل مسير معتمد، التعديل للمسودة فقط');
      }
      const item = await tx.payrollRunItem.findFirst({
        where: { id: itemId, runId, schoolId },
      });
      if (!item) throw new NotFoundException('بند الموظف في المسير غير موجود');

      const allowances =
        dto.allowances !== undefined
          ? normalizeMoneyLines(dto.allowances, 'البدلات')
          : normalizeMoneyLines(item.allowances, 'البدلات');
      const deductions =
        dto.deductions !== undefined
          ? normalizeMoneyLines(dto.deductions, 'الخصومات')
          : normalizeMoneyLines(item.deductions, 'الخصومات');
      const breakdown = computePayrollBreakdown({
        baseSalary: item.baseSalary,
        allowances,
        deductions,
        absenceDeduction: item.absenceDeduction,
      });
      await tx.payrollRunItem.updateMany({
        where: { id: item.id, schoolId },
        data: {
          allowances: allowances as unknown as Prisma.InputJsonValue,
          deductions: deductions as unknown as Prisma.InputJsonValue,
          grossPay: breakdown.grossPay,
          totalDeductions: breakdown.totalDeductions,
          excessDeduction: breakdown.excessDeduction,
          netPay: breakdown.netPay,
          manuallyEdited: true,
          ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
        },
      });
      const items = await tx.payrollRunItem.findMany({
        where: { runId, schoolId },
        select: { netPay: true, grossPay: true, totalDeductions: true, excessDeduction: true },
      });
      const sum = (key: 'netPay' | 'grossPay' | 'totalDeductions' | 'excessDeduction') =>
        items.reduce((acc, row) => acc.plus(toDecimal(row[key])), new Prisma.Decimal(0));
      await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: 'DRAFT' },
        data: {
          totalNet: sum('netPay'),
          grossTotal: sum('grossPay'),
          deductionsTotal: sum('totalDeductions'),
          excessDeductionTotal: sum('excessDeduction'),
        },
      });
      return tx.payrollRun.findFirstOrThrow({
        where: { id: runId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    return this.mapPayrollRun(schoolId, run);
  }

  async approvePayrollRun(schoolId: string, userId: string, runId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "payroll_runs" WHERE "_id" = ${runId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId },
        include: { items: true },
      });
      if (!existing) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existing.status === 'APPROVED' || existing.status === 'PAID') return; // safe retry
      if (existing.status !== 'DRAFT') throw new ConflictException('المسير المعكوس لا يُعتمد');
      // Recompute totals from items so legacy drafts accrue correctly.
      const breakdowns = existing.items.map((item) =>
        computePayrollBreakdown({
          baseSalary: item.baseSalary,
          allowances: normalizeMoneyLines(item.allowances, 'البدلات'),
          deductions: normalizeMoneyLines(item.deductions, 'الخصومات'),
          absenceDeduction: item.absenceDeduction,
        }),
      );
      const grossTotal = breakdowns.reduce((a, b) => a.plus(b.grossPay), new Prisma.Decimal(0));
      const totalNet = breakdowns.reduce((a, b) => a.plus(b.netPay), new Prisma.Decimal(0));
      const deductionsTotal = breakdowns.reduce((a, b) => a.plus(b.totalDeductions), new Prisma.Decimal(0));
      const excessTotal = breakdowns.reduce((a, b) => a.plus(b.excessDeduction), new Prisma.Decimal(0));
      const withheld = grossTotal.minus(totalNet); // actually withheld; excess is not owed
      const updated = await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: 'DRAFT' },
        data: {
          status: 'APPROVED', approvedBy: userId, approvedAt: new Date(),
          grossTotal, totalNet, deductionsTotal, excessDeductionTotal: excessTotal,
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المسير أثناء الاعتماد، حدّث الصفحة وحاول مجددًا');
      }
      if (grossTotal.gt(0)) {
        // Accrual at approval (month-end): salary expense is gross,
        // net is payable to employees, withheld deductions are payable.
        const monthEnd = new Date(Date.UTC(existing.year, existing.month, 0));
        const today = await this.schoolToday(tx, schoolId);
        const accrualDate = monthEnd.getTime() > today.getTime() ? today : monthEnd;
        const [salaryCode, payableCode, deductionsCode] = await Promise.all([
          this.mappedCode(tx, schoolId, 'SALARIES_EXPENSE', PAYROLL_ACCOUNT_CODE),
          this.mappedCode(tx, schoolId, 'PAYROLL_PAYABLE', PAYROLL_PAYABLE_CODE),
          this.mappedCode(tx, schoolId, 'PAYROLL_DEDUCTIONS_PAYABLE', PAYROLL_DEDUCTIONS_CODE),
        ]);
        const accrualJournalId = await this.postJournal(tx, {
          schoolId,
          currency: existing.currency,
          date: accrualDate,
          sourceType: 'PayrollRun',
          sourceId: existing.id,
          sourceEventType: 'APPROVED',
          description: `استحقاق رواتب ${existing.month}/${existing.year}`,
          createdBy: userId,
          lines: [
            { accountCode: salaryCode, direction: 'DEBIT', amount: grossTotal },
            { accountCode: payableCode, direction: 'CREDIT', amount: totalNet },
            { accountCode: deductionsCode, direction: 'CREDIT', amount: withheld },
          ],
        });
        await tx.payrollRun.updateMany({
          where: { id: runId, schoolId },
          data: { accrualJournalId },
        });
      }
    });
    return this.mapPayrollRun(schoolId, await this.getRunOrThrow(schoolId, runId));
  }

  async payPayrollRun(schoolId: string, userId: string, runId: string, dto: PayPayrollRunDto) {
    const paymentMethod = normalizePaymentMethod(dto.paymentMethod, 'BankTransfer');
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "payroll_runs" WHERE "_id" = ${runId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.payrollRun.findFirst({ where: { id: runId, schoolId } });
      if (!existing) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existing.status === 'PAID') return; // safe retry, journal already posted
      if (existing.status !== 'APPROVED') {
        throw new ConflictException('اعتمد المسير أولًا قبل الصرف');
      }
      const paidDate = dto.date ? parseDateOnly(dto.date, 'تاريخ الصرف') : await this.schoolToday(tx, schoolId);
      await this.assertOperationDate(tx, schoolId, paidDate, 'تاريخ صرف الرواتب');
      const updated = await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: 'APPROVED' },
        data: { status: 'PAID', paymentMethod, paidDate },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المسير أثناء الصرف، حدّث الصفحة وحاول مجددًا');
      }
      const totalNet = toDecimal(existing.totalNet);
      if (totalNet.gt(0)) {
        let journalId: string;
        if (existing.accrualJournalId) {
          // Settle the payable recognised at approval.
          const payableCode = await this.mappedCode(tx, schoolId, 'PAYROLL_PAYABLE', PAYROLL_PAYABLE_CODE);
          const creditCode = await this.paymentCreditCode(tx, schoolId, paymentMethod);
          journalId = await this.postJournal(tx, {
            schoolId,
            currency: existing.currency,
            date: paidDate,
            sourceType: 'PayrollRun',
            sourceId: existing.id,
            sourceEventType: 'PAID',
            description: `صرف رواتب ${existing.month}/${existing.year}`,
            createdBy: userId,
            lines: [
              { accountCode: payableCode, direction: 'DEBIT', amount: totalNet },
              { accountCode: creditCode, direction: 'CREDIT', amount: totalNet },
            ],
          });
        } else {
          // Legacy run approved before accrual existed: expense at payment.
          journalId = await this.postMoneyOutJournal(tx, {
            schoolId,
            currency: existing.currency,
            debitAccountCode: PAYROLL_ACCOUNT_CODE,
            paymentMethod,
            amount: totalNet,
            date: paidDate,
            sourceType: 'PayrollRun',
            sourceId: existing.id,
            sourceEventType: 'PAID',
            description: `صرف رواتب ${existing.month}/${existing.year}`,
            createdBy: userId,
          });
        }
        await tx.payrollRun.updateMany({
          where: { id: runId, schoolId },
          data: { journalId },
        });
      }
    });
    return this.mapPayrollRun(schoolId, await this.getRunOrThrow(schoolId, runId));
  }

  /** Reverse an approved/paid payroll run (payment + accrual journals). */
  async reversePayrollRun(schoolId: string, userId: string, runId: string, dto: ReverseFinanceDto) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 3) throw new BadRequestException('سبب عكس مسير الرواتب مطلوب');
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "payroll_runs" WHERE "_id" = ${runId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.payrollRun.findFirst({ where: { id: runId, schoolId } });
      if (!existing) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existing.status === 'REVERSED') return; // safe retry
      if (existing.status === 'DRAFT') {
        throw new ConflictException('المسودة لا تُعكس — أعد توليدها أو عدّلها');
      }
      const updated = await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: { in: ['APPROVED', 'PAID'] } },
        data: { status: 'REVERSED', reversedAt: new Date(), reversedBy: userId, reversalReason: reason },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المسير أثناء العكس، حدّث الصفحة وحاول مجددًا');
      }
      let lastReversalId: string | null = null;
      if (existing.journalId) {
        const reversal = await this.ledger.reverseJournal(existing.journalId, reason, userId, tx, {
          sourceType: 'PayrollRun', sourceId: existing.id, sourceEventType: 'PAYMENT_REVERSED',
          sourceIdempotencyKey: `ledger:PayrollRun:${existing.id}:PAYMENT_REVERSED`,
          description: `عكس صرف رواتب ${existing.month}/${existing.year}: ${reason}`,
        });
        lastReversalId = reversal.id;
      }
      if (existing.accrualJournalId) {
        const reversal = await this.ledger.reverseJournal(existing.accrualJournalId, reason, userId, tx, {
          sourceType: 'PayrollRun', sourceId: existing.id, sourceEventType: 'ACCRUAL_REVERSED',
          sourceIdempotencyKey: `ledger:PayrollRun:${existing.id}:ACCRUAL_REVERSED`,
          description: `عكس استحقاق رواتب ${existing.month}/${existing.year}: ${reason}`,
        });
        lastReversalId = reversal.id;
      }
      await tx.payrollRun.updateMany({
        where: { id: runId, schoolId },
        data: { reversalJournalId: lastReversalId },
      });
    });
    return this.mapPayrollRun(schoolId, await this.getRunOrThrow(schoolId, runId));
  }

  async listPayrollRuns(schoolId: string) {
    const runs = await this.prisma.payrollRun.findMany({
      where: { schoolId },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: { _count: { select: { items: true } } },
      take: 120,
    });
    return {
      items: runs.map((run) => ({
        id: run.id,
        year: run.year,
        month: run.month,
        status: run.status,
        currency: run.currency,
        totalNet: toDecimal(run.totalNet).toNumber(),
        paymentMethod: run.paymentMethod,
        paidDate: formatDateOnly(run.paidDate),
        paidAt: formatDateOnly(run.paidDate),
        journalId: run.journalId,
        grossTotal: toDecimal(run.grossTotal).toNumber(),
        excessDeductionTotal: toDecimal(run.excessDeductionTotal).toNumber(),
        itemCount: run._count.items,
      })),
    };
  }

  async getPayrollRun(schoolId: string, runId: string) {
    return this.mapPayrollRun(schoolId, await this.getRunOrThrow(schoolId, runId));
  }

  /** Only the current employee's own payslips, from approved/paid runs. */
  async myPayslips(schoolId: string, userId: string) {
    const runs = await this.prisma.payrollRun.findMany({
      where: { schoolId, status: { in: ['APPROVED', 'PAID'] } },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      take: 60,
    });
    if (runs.length === 0) return { items: [] };
    const runById = new Map(runs.map((run) => [run.id, run]));
    const items = await this.prisma.payrollRunItem.findMany({
      where: {
        schoolId,
        employeeUserId: userId,
        runId: { in: runs.map((run) => run.id) },
      },
    });
    const names = await this.userNames(schoolId, [userId]);
    const sorted = items.sort((a, b) => {
      const runA = runById.get(a.runId);
      const runB = runById.get(b.runId);
      return (runB?.year ?? 0) - (runA?.year ?? 0) || (runB?.month ?? 0) - (runA?.month ?? 0);
    });
    return {
      items: sorted.map((item) => {
        const run = runById.get(item.runId) as (typeof runs)[number];
        return {
          ...this.mapPayrollItem(item, names),
          runId: item.runId,
          year: run.year,
          month: run.month,
          status: run.status,
          currency: run.currency,
          paidDate: formatDateOnly(run.paidDate),
          paidAt: formatDateOnly(run.paidDate),
        };
      }),
    };
  }

  // ------------------------------------------------------------------
  // Purchases
  // ------------------------------------------------------------------

  private mapPurchase(
    purchase: {
      id: string;
      supplierId?: string | null;
      supplierName: string;
      items?: Array<{
        id: string;
        name: string;
        quantity: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        lineTotal: Prisma.Decimal;
      }>;
      amount: Prisma.Decimal;
      currency: string;
      date: Date;
      description: string | null;
      status: string;
      paymentMethod: string | null;
      paidDate: Date | null;
      journalId: string | null;
      accrualJournalId?: string | null;
      paidAmount?: Prisma.Decimal;
      returnedAmount?: Prisma.Decimal;
      receivedAt?: Date | null;
      cancelledAt?: Date | null;
      cancelReason?: string | null;
      createdBy: string | null;
      createdAt: Date;
    },
    names: Map<string, { name: string; role: string | null }>,
  ) {
    return {
      id: purchase.id,
      supplierId: purchase.supplierId ?? null,
      supplierName: purchase.supplierName,
      items: (purchase.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        quantity: Number(item.quantity),
        unitPrice: toDecimal(item.unitPrice).toNumber(),
        lineTotal: toDecimal(item.lineTotal).toNumber(),
      })),
      amount: toDecimal(purchase.amount).toNumber(),
      currency: purchase.currency,
      date: formatDateOnly(purchase.date),
      description: purchase.description,
      status: purchase.status,
      paymentMethod: purchase.paymentMethod,
      paidDate: formatDateOnly(purchase.paidDate),
      paidAt: formatDateOnly(purchase.paidDate),
      journalId: purchase.journalId,
      accrualJournalId: purchase.accrualJournalId ?? null,
      paidAmount: toDecimal(purchase.paidAmount ?? 0).toNumber(),
      returnedAmount: toDecimal(purchase.returnedAmount ?? 0).toNumber(),
      netAmount: toDecimal(purchase.amount).minus(toDecimal(purchase.returnedAmount ?? 0)).toNumber(),
      outstandingAmount: ['RECEIVED', 'PARTIALLY_PAID'].includes(purchase.status)
        ? toDecimal(purchase.amount).minus(toDecimal(purchase.returnedAmount ?? 0)).minus(toDecimal(purchase.paidAmount ?? 0)).toNumber()
        : 0,
      receivedAt: purchase.receivedAt?.toISOString() ?? null,
      cancelledAt: purchase.cancelledAt?.toISOString() ?? null,
      cancelReason: purchase.cancelReason ?? null,
      createdByName: purchase.createdBy ? (names.get(purchase.createdBy)?.name ?? null) : null,
      createdAt: purchase.createdAt.toISOString(),
    };
  }

  async listPurchases(schoolId: string, query: QueryPurchasesDto) {
    const status = query.status?.trim().toUpperCase();
    if (status && !['ORDERED', 'RECEIVED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED', 'RETURNED'].includes(status)) {
      throw new BadRequestException('حالة المشتريات غير معروفة');
    }
    const hasRange = Boolean(query.from || query.to);
    const range = hasRange ? this.dateRange(query.from, query.to) : null;
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const where = {
      schoolId,
      currency,
      ...(range ? { date: { gte: range.from, lte: range.to } } : {}),
      ...(status ? { status: status as never } : {}),
    };
    const [purchases, grouped] = await Promise.all([
      this.prisma.financePurchase.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 1000,
        include: { items: { orderBy: { createdAt: 'asc' } } },
      }),
      this.prisma.financePurchase.groupBy({
        by: ['status'],
        where,
        _sum: { amount: true, paidAmount: true, returnedAmount: true },
        _count: { _all: true },
      }),
    ]);
    const names = await this.userNames(
      schoolId,
      purchases.map((purchase) => purchase.createdBy),
    );
    const byStatus = new Map(grouped.map((g) => [g.status, g]));
    const sum = (st: string, key: 'amount' | 'paidAmount' | 'returnedAmount') =>
      toDecimal(byStatus.get(st as never)?._sum[key] ?? 0);
    const outstanding = ['RECEIVED', 'PARTIALLY_PAID'].reduce(
      (acc, st) => acc.plus(sum(st, 'amount')).minus(sum(st, 'returnedAmount')).minus(sum(st, 'paidAmount')),
      new Prisma.Decimal(0),
    );
    const orderedTotal = sum('ORDERED', 'amount');
    const totalAll = grouped
      .filter((g) => g.status !== 'CANCELLED')
      .reduce((acc, g) => acc.plus(toDecimal(g._sum.amount ?? 0)).minus(toDecimal(g._sum.returnedAmount ?? 0)), new Prisma.Decimal(0));
    return {
      currency,
      items: purchases.map((purchase) => this.mapPurchase(purchase, names)),
      totals: {
        count: grouped.reduce((acc, g) => acc + g._count._all, 0),
        total: totalAll.toNumber(),
        totalLabelAr: 'إجمالي المشتريات صافي المرتجع (دون الملغاة)',
        outstandingTotal: outstanding.toNumber(),
        outstandingLabelAr: FINANCE_DEFINITIONS.supplierPayable.labelAr,
        orderedTotal: orderedTotal.toNumber(),
        orderedLabelAr: FINANCE_DEFINITIONS.outstandingPurchaseOrders.labelAr,
      },
    };
  }

  /** Server-side supplier search for the combobox (school-scoped). */
  async listSuppliers(schoolId: string, query: QuerySuppliersDto) {
    const search = query.search?.trim();
    const suppliers = await this.prisma.financeSupplier.findMany({
      where: {
        schoolId,
        isActive: true,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 30,
      select: { id: true, name: true, phone: true },
    });
    if (suppliers.length === 0) return { items: [] };
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const rows = await this.prisma.$queryRaw<Array<{
      supplierId: string; purchasesCount: bigint; unpaidTotal: string; orderedTotal: string;
    }>>(Prisma.sql`
      SELECT "supplierId",
             COUNT(*)::bigint AS "purchasesCount",
             COALESCE(SUM("amount" - "returnedAmount" - "paidAmount")
               FILTER (WHERE "status" IN ('RECEIVED', 'PARTIALLY_PAID')), 0) AS "unpaidTotal",
             COALESCE(SUM("amount") FILTER (WHERE "status" = 'ORDERED'), 0) AS "orderedTotal"
      FROM "finance_purchases"
      WHERE "schoolId" = ${schoolId}::uuid AND "currency" = ${currency}
        AND "supplierId" IN (${Prisma.join(suppliers.map((x) => Prisma.sql`${x.id}::uuid`))})
      GROUP BY "supplierId"`);
    const byId = new Map(rows.map((r) => [r.supplierId, r]));
    return {
      currency,
      items: suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        phone: supplier.phone,
        purchasesCount: Number(byId.get(supplier.id)?.purchasesCount ?? 0),
        // مستحق = مستلم غير مدفوع فقط؛ الطلبات القائمة رقم منفصل باسمه.
        unpaidTotal: toDecimal(byId.get(supplier.id)?.unpaidTotal ?? 0).toNumber(),
        unpaidLabelAr: FINANCE_DEFINITIONS.supplierPayable.labelAr,
        orderedTotal: toDecimal(byId.get(supplier.id)?.orderedTotal ?? 0).toNumber(),
        orderedLabelAr: FINANCE_DEFINITIONS.outstandingPurchaseOrders.labelAr,
      })),
    };
  }

  /** Quick-add: same name in the same school returns the existing supplier. */
  async createSupplier(schoolId: string, userId: string, dto: CreateSupplierDto) {
    const name = dto.name.trim().replace(/\s+/g, ' ');
    if (!name) throw new BadRequestException('اسم المورد مطلوب');
    const supplier = await this.findOrCreateSupplier(
      this.prisma,
      schoolId,
      userId,
      name,
      dto.phone?.trim() || null,
    );
    return { id: supplier.id, name: supplier.name, phone: supplier.phone };
  }

  /**
   * Find-or-create by normalized name inside one school. (Plain
   * find/create/update instead of upsert: the tenant extension cannot
   * scope a compound-unique upsert where.) A concurrent create loses
   * on the unique index and re-reads the winner.
   */
  private async findOrCreateSupplier(
    db: any,
    schoolId: string,
    userId: string,
    name: string,
    phone: string | null,
  ) {
    const normalizedName = normalizeSupplierName(name);
    const existing = await db.financeSupplier.findFirst({
      where: { schoolId, normalizedName },
    });
    if (existing) {
      if (!existing.isActive || (phone && phone !== existing.phone)) {
        return db.financeSupplier.update({
          where: { id: existing.id },
          data: { isActive: true, ...(phone ? { phone } : {}) },
        });
      }
      return existing;
    }
    try {
      return await db.financeSupplier.create({
        data: { schoolId, name, normalizedName, phone, createdBy: userId },
      });
    } catch (error: any) {
      if (error?.code !== 'P2002') throw error;
      const winner = await db.financeSupplier.findFirst({
        where: { schoolId, normalizedName },
      });
      if (!winner) throw error;
      return winner;
    }
  }

  private async resolvePurchaseSupplier(
    tx: Tx,
    schoolId: string,
    userId: string,
    dto: CreatePurchaseDto,
  ): Promise<{ id: string; name: string }> {
    if (dto.supplierId) {
      const supplier = await tx.financeSupplier.findFirst({
        where: { id: dto.supplierId, schoolId, isActive: true },
      });
      if (!supplier) throw new NotFoundException('المورد المختار غير موجود في هذه المدرسة');
      return { id: supplier.id, name: supplier.name };
    }
    const name = (dto.supplierName ?? '').trim().replace(/\s+/g, ' ');
    if (!name) throw new BadRequestException('اختر موردًا أو اكتب اسم مورد جديد');
    const supplier = await this.findOrCreateSupplier(tx, schoolId, userId, name, null);
    return { id: supplier.id, name: supplier.name };
  }

  /** Accrual journal on receipt: Dr purchases / Cr supplier payable. */
  private async postPurchaseAccrual(
    tx: Tx, schoolId: string, userId: string,
    purchase: { id: string; supplierName: string; amount: Prisma.Decimal; currency: string; description: string | null },
    date: Date,
  ): Promise<string> {
    const [purchaseCode, payableCode] = await Promise.all([
      this.mappedCode(tx, schoolId, 'PURCHASES_EXPENSE', PURCHASE_ACCOUNT_CODE),
      this.mappedCode(tx, schoolId, 'SUPPLIER_PAYABLE', SUPPLIER_PAYABLE_CODE),
    ]);
    return this.postJournal(tx, {
      schoolId,
      currency: purchase.currency,
      date,
      sourceType: 'FinancePurchase',
      sourceId: purchase.id,
      sourceEventType: 'RECEIVED',
      description: `استلام مشتريات من ${purchase.supplierName}${purchase.description ? `: ${purchase.description}` : ''}`,
      createdBy: userId,
      lines: [
        { accountCode: purchaseCode, direction: 'DEBIT', amount: toDecimal(purchase.amount) },
        { accountCode: payableCode, direction: 'CREDIT', amount: toDecimal(purchase.amount) },
      ],
    });
  }

  private async recordPurchasePayment(
    tx: Tx, schoolId: string, userId: string,
    purchase: { id: string; supplierName: string; currency: string },
    amount: Prisma.Decimal, paymentMethod: string, paidDate: Date,
    idempotencyKey: string | null, requestHash: string,
  ): Promise<string> {
    const payment = await tx.financePurchasePayment.create({
      data: {
        schoolId, purchaseId: purchase.id, amount, currency: purchase.currency,
        paymentMethod, paidDate, idempotencyKey, requestHash, createdBy: userId,
      },
    });
    const [payableCode, creditCode] = await Promise.all([
      this.mappedCode(tx, schoolId, 'SUPPLIER_PAYABLE', SUPPLIER_PAYABLE_CODE),
      this.paymentCreditCode(tx, schoolId, paymentMethod),
    ]);
    const journalId = await this.postJournal(tx, {
      schoolId,
      currency: purchase.currency,
      date: paidDate,
      sourceType: 'FinancePurchasePayment',
      sourceId: payment.id,
      sourceEventType: 'PAID',
      description: `دفع للمورد ${purchase.supplierName}`,
      createdBy: userId,
      lines: [
        { accountCode: payableCode, direction: 'DEBIT', amount },
        { accountCode: creditCode, direction: 'CREDIT', amount },
      ],
    });
    await tx.financePurchasePayment.updateMany({
      where: { id: payment.id, schoolId },
      data: { journalId },
    });
    return journalId;
  }

  async createPurchase(schoolId: string, userId: string, dto: CreatePurchaseDto) {
    if (!dto.supplierId && !(dto.supplierName ?? '').trim()) {
      throw new BadRequestException('اختر موردًا أو اكتب اسم مورد جديد');
    }
    const lines = dto.items?.length ? normalizePurchaseItems(dto.items) : null;
    const amount = lines ? lines.total : assertPositiveAmount(dto.amount ?? 0, 'مبلغ المشتريات');
    const date = parseDateOnly(dto.date, 'تاريخ المشتريات');
    const status = (dto.status?.trim().toUpperCase() || 'ORDERED') as
      | 'ORDERED' | 'RECEIVED' | 'PAID';
    if (!['ORDERED', 'RECEIVED', 'PAID'].includes(status)) {
      throw new BadRequestException('حالة المشتريات غير معروفة');
    }
    const paymentMethod =
      status === 'PAID' || dto.paymentMethod ? normalizePaymentMethod(dto.paymentMethod) : null;
    const idempotencyKey = dto.idempotencyKey?.trim() || null;
    const requestHash = this.fingerprint({
      supplierId: dto.supplierId ?? null,
      supplierName: (dto.supplierName ?? '').trim().toLowerCase(),
      amount: amount.toFixed(2), date: formatDateOnly(date), status, paymentMethod,
      items: lines?.items.map((i) => [i.name, i.quantity.toString(), i.unitPrice.toString()]) ?? null,
      description: dto.description?.trim() || null,
    });

    const purchase = await this.prisma.$transaction(async (tx) => {
      const currency = await resolveSchoolCurrency(tx, schoolId);
      await this.assertOperationDate(tx, schoolId, date, 'تاريخ المشتريات');
      if (idempotencyKey) {
        const existing = await tx.financePurchase.findFirst({
          where: { schoolId, idempotencyKey },
          include: { items: { orderBy: { createdAt: 'asc' } } },
        });
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new ConflictException('مفتاح عدم التكرار استُخدم لعملية شراء مختلفة — حدّث الصفحة وحاول مجددًا');
          }
          return existing;
        }
      }
      const supplier = await this.resolvePurchaseSupplier(tx, schoolId, userId, dto);
      const created = await tx.financePurchase.create({
        data: {
          schoolId,
          supplierId: supplier.id,
          supplierName: supplier.name,
          amount,
          currency,
          date,
          description: dto.description?.trim() || null,
          status,
          paymentMethod,
          receivedAt: status === 'ORDERED' ? null : new Date(),
          paidDate: status === 'PAID' ? date : null,
          paidAmount: status === 'PAID' ? amount : new Prisma.Decimal(0),
          idempotencyKey,
          requestHash,
          createdBy: userId,
          ...(lines
            ? {
                items: {
                  create: lines.items.map((item) => ({
                    schoolId,
                    name: item.name,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    lineTotal: item.lineTotal,
                  })),
                },
              }
            : {}),
        },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (status !== 'ORDERED') {
        const accrualJournalId = await this.postPurchaseAccrual(tx, schoolId, userId, created, date);
        let journalId: string | null = null;
        if (status === 'PAID') {
          journalId = await this.recordPurchasePayment(
            tx, schoolId, userId, created, amount, paymentMethod as string, date,
            idempotencyKey ? `purchase-pay:${idempotencyKey}` : null,
            this.fingerprint({ purchaseId: created.id, amount: amount.toFixed(2), paymentMethod }),
          );
        }
        await tx.financePurchase.updateMany({
          where: { id: created.id, schoolId },
          data: { accrualJournalId, ...(journalId ? { journalId } : {}) },
        });
        return tx.financePurchase.findFirstOrThrow({
          where: { id: created.id, schoolId },
          include: { items: { orderBy: { createdAt: 'asc' } } },
        });
      }
      return created;
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  async receivePurchase(schoolId: string, purchaseId: string, userId?: string) {
    const purchase = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "finance_purchases" WHERE "_id" = ${purchaseId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      if (['RECEIVED', 'PARTIALLY_PAID', 'PAID'].includes(existing.status)) return existing;
      if (existing.status !== 'ORDERED') {
        throw new ConflictException('عملية الشراء الملغاة أو المرتجعة لا تُستلم');
      }
      const today = await this.schoolToday(tx, schoolId);
      const updated = await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId, status: 'ORDERED' },
        data: { status: 'RECEIVED', receivedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة الشراء أثناء الاستلام، حدّث الصفحة وحاول مجددًا');
      }
      const accrualJournalId = await this.postPurchaseAccrual(
        tx, schoolId, userId ?? existing.createdBy ?? '', existing, today,
      );
      await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId },
        data: { accrualJournalId },
      });
      return tx.financePurchase.findFirstOrThrow({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  async payPurchase(schoolId: string, userId: string, purchaseId: string, dto: PayPurchaseDto) {
    const purchase = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "finance_purchases" WHERE "_id" = ${purchaseId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      const paymentMethod = normalizePaymentMethod(dto.paymentMethod ?? existing.paymentMethod);
      const paidDate = dto.date ? parseDateOnly(dto.date, 'تاريخ الدفع') : await this.schoolToday(tx, schoolId);
      await this.assertOperationDate(tx, schoolId, paidDate, 'تاريخ دفع المورد');
      const outstanding = toDecimal(existing.amount)
        .minus(toDecimal(existing.returnedAmount))
        .minus(toDecimal(existing.paidAmount));
      const amount = dto.amount !== undefined
        ? assertPositiveAmount(dto.amount, 'مبلغ الدفع للمورد')
        : outstanding;
      const idempotencyKey = dto.idempotencyKey?.trim() || null;
      const requestHash = this.fingerprint({
        purchaseId, amount: amount.toFixed(2), paymentMethod, paidDate: formatDateOnly(paidDate),
      });
      if (idempotencyKey) {
        const prior = await tx.financePurchasePayment.findFirst({ where: { schoolId, idempotencyKey } });
        if (prior) {
          if (prior.requestHash !== requestHash || prior.purchaseId !== purchaseId) {
            throw new ConflictException('مفتاح عدم التكرار استُخدم لدفعة مختلفة — حدّث الصفحة وحاول مجددًا');
          }
          return existing; // safe retry of the same partial payment
        }
      }
      if (existing.status === 'ORDERED') {
        throw new ConflictException('لا يُدفع لطلب غير مستلم — استلم المشتريات أولًا حتى لا يُختم استلام وهمي');
      }
      if (!['RECEIVED', 'PARTIALLY_PAID'].includes(existing.status)) {
        throw new ConflictException(
          existing.status === 'PAID' ? 'عملية الشراء مدفوعة بالكامل' : 'عملية الشراء ملغاة أو مرتجعة ولا تُدفع',
        );
      }
      if (amount.gt(outstanding)) {
        throw new BadRequestException(`مبلغ الدفع أكبر من المستحق للمورد (${outstanding.toFixed(2)})`);
      }
      const journalId = await this.recordPurchasePayment(
        tx, schoolId, userId, existing, amount, paymentMethod, paidDate, idempotencyKey, requestHash,
      );
      const newPaid = toDecimal(existing.paidAmount).plus(amount);
      const fullyPaid = newPaid.gte(toDecimal(existing.amount).minus(toDecimal(existing.returnedAmount)));
      await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId },
        data: {
          status: fullyPaid ? 'PAID' : 'PARTIALLY_PAID',
          paymentMethod,
          paidAmount: newPaid,
          paidDate: fullyPaid ? paidDate : existing.paidDate,
          journalId,
        },
      });
      return tx.financePurchase.findFirstOrThrow({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  /** Cancel before receipt (no journal) or after receipt unpaid (reverse accrual). */
  async cancelPurchase(schoolId: string, userId: string, purchaseId: string, dto: ReverseFinanceDto) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 3) throw new BadRequestException('سبب إلغاء المشتريات مطلوب');
    const purchase = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "finance_purchases" WHERE "_id" = ${purchaseId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      if (existing.status === 'CANCELLED') return existing;
      if (!['ORDERED', 'RECEIVED'].includes(existing.status) || toDecimal(existing.paidAmount).gt(0)) {
        throw new ConflictException('المشتريات المدفوعة أو المدفوعة جزئيًا لا تُلغى — استخدم مرتجع المشتريات');
      }
      await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId, status: existing.status },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledBy: userId, cancelReason: reason },
      });
      if (existing.accrualJournalId) {
        await this.ledger.reverseJournal(existing.accrualJournalId, reason, userId, tx, {
          sourceType: 'FinancePurchase', sourceId: existing.id, sourceEventType: 'CANCELLED',
          sourceIdempotencyKey: `ledger:FinancePurchase:${existing.id}:CANCELLED`,
          description: `إلغاء مشتريات من ${existing.supplierName}: ${reason}`,
        });
      }
      return tx.financePurchase.findFirstOrThrow({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  /** Return (full/partial) after receipt, paid or not. */
  async returnPurchase(schoolId: string, userId: string, purchaseId: string, dto: ReturnPurchaseDto) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 3) throw new BadRequestException('سبب مرتجع المشتريات مطلوب');
    const purchase = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "finance_purchases" WHERE "_id" = ${purchaseId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      if (existing.status === 'ORDERED') {
        throw new ConflictException('الطلب غير المستلم يُلغى ولا يُرتجع');
      }
      if (existing.status === 'CANCELLED' || existing.status === 'RETURNED') {
        throw new ConflictException('عملية الشراء ملغاة أو مرتجعة بالكامل');
      }
      const returnable = toDecimal(existing.amount).minus(toDecimal(existing.returnedAmount));
      const amount = dto.amount !== undefined
        ? assertPositiveAmount(dto.amount, 'مبلغ المرتجع')
        : returnable;
      const returnDate = dto.date ? parseDateOnly(dto.date, 'تاريخ المرتجع') : await this.schoolToday(tx, schoolId);
      await this.assertOperationDate(tx, schoolId, returnDate, 'تاريخ مرتجع المشتريات');
      const paymentMethod = normalizePaymentMethod(dto.paymentMethod ?? existing.paymentMethod);
      const idempotencyKey = dto.idempotencyKey?.trim() || null;
      const requestHash = this.fingerprint({
        purchaseId, amount: amount.toFixed(2), reason, returnDate: formatDateOnly(returnDate),
      });
      if (idempotencyKey) {
        const prior = await tx.financePurchaseReturn.findFirst({ where: { schoolId, idempotencyKey } });
        if (prior) {
          if (prior.requestHash !== requestHash || prior.purchaseId !== purchaseId) {
            throw new ConflictException('مفتاح عدم التكرار استُخدم لمرتجع مختلف — حدّث الصفحة وحاول مجددًا');
          }
          return existing;
        }
      }
      if (amount.gt(returnable)) {
        throw new BadRequestException(`مبلغ المرتجع أكبر من القابل للإرجاع (${returnable.toFixed(2)})`);
      }
      const outstanding = returnable.minus(toDecimal(existing.paidAmount));
      const payablePart = Prisma.Decimal.min(amount, Prisma.Decimal.max(outstanding, 0));
      const cashPart = amount.minus(payablePart);
      const record = await tx.financePurchaseReturn.create({
        data: {
          schoolId, purchaseId, amount, payablePart, cashPart,
          currency: existing.currency, paymentMethod, returnDate, reason,
          idempotencyKey, requestHash, createdBy: userId,
        },
      });
      const [purchaseCode, payableCode, cashCode] = await Promise.all([
        this.mappedCode(tx, schoolId, 'PURCHASES_EXPENSE', PURCHASE_ACCOUNT_CODE),
        this.mappedCode(tx, schoolId, 'SUPPLIER_PAYABLE', SUPPLIER_PAYABLE_CODE),
        this.paymentCreditCode(tx, schoolId, paymentMethod),
      ]);
      const journalId = await this.postJournal(tx, {
        schoolId,
        currency: existing.currency,
        date: returnDate,
        sourceType: 'FinancePurchaseReturn',
        sourceId: record.id,
        sourceEventType: 'RETURNED',
        description: `مرتجع مشتريات من ${existing.supplierName}: ${reason}`,
        createdBy: userId,
        lines: [
          { accountCode: payableCode, direction: 'DEBIT', amount: payablePart },
          { accountCode: cashCode, direction: 'DEBIT', amount: cashPart },
          { accountCode: purchaseCode, direction: 'CREDIT', amount },
        ],
      });
      await tx.financePurchaseReturn.updateMany({
        where: { id: record.id, schoolId },
        data: { journalId },
      });
      const newReturned = toDecimal(existing.returnedAmount).plus(amount);
      const netAmount = toDecimal(existing.amount).minus(newReturned);
      const status = newReturned.gte(toDecimal(existing.amount))
        ? 'RETURNED'
        : toDecimal(existing.paidAmount).gte(netAmount)
          ? 'PAID'
          : toDecimal(existing.paidAmount).gt(0)
            ? 'PARTIALLY_PAID'
            : 'RECEIVED';
      await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId },
        data: { returnedAmount: newReturned, status },
      });
      return tx.financePurchase.findFirstOrThrow({
        where: { id: purchaseId, schoolId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  /** Reverse a paid purchase = return everything left, documented. */
  async reversePurchase(schoolId: string, userId: string, purchaseId: string, dto: ReverseFinanceDto) {
    const existing = await this.prisma.financePurchase.findFirst({
      where: { id: purchaseId, schoolId },
      select: { status: true, returnedAmount: true, paidAmount: true },
    });
    if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
    if (existing.status === 'ORDERED' || existing.status === 'RECEIVED') {
      return this.cancelPurchase(schoolId, userId, purchaseId, dto);
    }
    return this.returnPurchase(schoolId, userId, purchaseId, {
      reason: dto.reason,
      date: dto.date,
      idempotencyKey: `reverse:${purchaseId}:${existing.returnedAmount}:${existing.paidAmount}`,
    });
  }

  // ------------------------------------------------------------------
  // Income statement
  // ------------------------------------------------------------------

  /**
   * Income statement with TWO explicitly named bases (never mixed):
   *  - cashBasis «صافي نقدي تشغيلي»: fee collections net of reversals
   *    (reversal in its own period) + cafeteria paid minus refunds in
   *    their own period − posted expenses (+ reversals in period)
   *    − payroll paid (+ reversals) − supplier payments (+ cash returns).
   *  - accrualBasis «صافي استحقاقي دفتري»: ledger revenue − ledger
   *    expense accounts in the period (tuition net of VAT at issue,
   *    cafeteria at sale, payroll gross at approval, purchases at
   *    receipt, discounts, operating expenses).
   * Legacy top-level fields mirror the cash basis and carry its label.
   * Anything that should have a journal but does not is listed under
   * ledger.skippedPostings instead of disappearing.
   */
  async incomeStatement(schoolId: string, query: QueryIncomeStatementDto) {
    const { from, to } = this.dateRange(query.from, query.to);
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const timeZone = await resolveSchoolTimeZone(this.prisma, schoolId);
    const fromWin = schoolWindowForDate(formatDateOnly(from)!, timeZone);
    const toWin = schoolWindowForDate(formatDateOnly(to)!, timeZone);
    const fromUtc = fromWin.startUtc;
    const toExclusiveUtc = toWin.endUtc;

    const [
      collected, cafeteriaPaid, cafeteriaRefunded, expenses, expenseReversals,
      payrollPaid, payrollReversals, purchasePayments, purchaseCashReturns,
      postedJournals, ledgerRows,
    ] = await Promise.all([
      collectedInPeriod(this.prisma, schoolId, fromUtc, toExclusiveUtc, { currency }),
      this.prisma.cafeteriaOrders.aggregate({
        where: { schoolId, status: { in: ['Completed', 'Refunded'] }, paidAt: { gte: fromUtc, lt: toExclusiveUtc } },
        _sum: { totalPrice: true },
      }),
      this.prisma.cafeteriaOrders.aggregate({
        where: { schoolId, status: 'Refunded', refundedAt: { gte: fromUtc, lt: toExclusiveUtc } },
        _sum: { totalPrice: true },
      }),
      this.prisma.financeExpense.findMany({
        where: { schoolId, currency, status: { in: ['POSTED', 'REVERSED'] }, date: { gte: from, lte: to } },
        select: { id: true, category: true, amount: true, journalId: true },
      }),
      this.prisma.financeExpense.aggregate({
        where: { schoolId, currency, status: 'REVERSED', reversedAt: { gte: fromUtc, lt: toExclusiveUtc } },
        _sum: { amount: true },
      }),
      this.prisma.payrollRun.findMany({
        where: { schoolId, currency, status: { in: ['PAID', 'REVERSED'] }, paidDate: { gte: from, lte: to } },
        select: { id: true, totalNet: true, journalId: true },
      }),
      this.prisma.payrollRun.aggregate({
        where: {
          schoolId, currency, status: 'REVERSED',
          reversedAt: { gte: fromUtc, lt: toExclusiveUtc },
          journalId: { not: null },
        },
        _sum: { totalNet: true },
      }),
      this.prisma.financePurchasePayment.aggregate({
        where: { schoolId, currency, paidDate: { gte: from, lte: to } },
        _sum: { amount: true },
      }),
      this.prisma.financePurchaseReturn.aggregate({
        where: { schoolId, currency, returnDate: { gte: from, lte: to } },
        _sum: { cashPart: true },
      }),
      this.prisma.ledgerJournal.count({
        where: { schoolId, currency, status: 'POSTED', journalDate: { gte: from, lte: to } },
      }),
      this.prisma.ledgerPosting.groupBy({
        by: ['accountId', 'direction'],
        where: {
          schoolId, currency,
          journal: { status: { in: ['POSTED', 'REVERSED'] }, journalDate: { gte: from, lte: to } },
        },
        _sum: { amount: true },
      }),
    ]);

    const feesRevenue = toDecimal(collected.net);
    const cafeteriaRevenue = toDecimal(cafeteriaPaid._sum.totalPrice ?? 0)
      .minus(toDecimal(cafeteriaRefunded._sum.totalPrice ?? 0));
    const revenueTotal = feesRevenue.plus(cafeteriaRevenue);

    const expensesByCategory: Record<string, number> = {};
    let expensesPosted = new Prisma.Decimal(0);
    for (const expense of expenses) {
      const amount = toDecimal(expense.amount);
      expensesPosted = expensesPosted.plus(amount);
      expensesByCategory[expense.category] = toDecimal(expensesByCategory[expense.category] ?? 0)
        .plus(amount).toNumber();
    }
    const expensesTotal = expensesPosted.minus(toDecimal(expenseReversals._sum.amount ?? 0));
    const payrollTotal = payrollPaid
      .reduce((sum, run) => sum.plus(toDecimal(run.totalNet)), new Prisma.Decimal(0))
      .minus(toDecimal(payrollReversals._sum.totalNet ?? 0));
    const purchasesTotal = toDecimal(purchasePayments._sum.amount ?? 0)
      .minus(toDecimal(purchaseCashReturns._sum.cashPart ?? 0));
    const cashNet = revenueTotal.minus(expensesTotal).minus(payrollTotal).minus(purchasesTotal);

    // Accrual basis straight from ledger postings in the period.
    const accountIds = [...new Set(ledgerRows.map((r) => r.accountId))];
    const accounts = accountIds.length
      ? await this.prisma.ledgerAccount.findMany({
          where: { schoolId, id: { in: accountIds } },
          select: { id: true, code: true, nameAr: true, name: true, type: true },
        })
      : [];
    const accountById = new Map(accounts.map((a) => [a.id, a]));
    let accrualRevenue = new Prisma.Decimal(0);
    let accrualExpenses = new Prisma.Decimal(0);
    const accrualByAccount = new Map<string, Prisma.Decimal>();
    for (const row of ledgerRows) {
      const account = accountById.get(row.accountId);
      if (!account) continue;
      const amount = toDecimal(row._sum.amount ?? 0);
      if (account.type === 'REVENUE') {
        const signed = row.direction === 'CREDIT' ? amount : amount.negated();
        accrualRevenue = accrualRevenue.plus(signed);
        accrualByAccount.set(account.code, (accrualByAccount.get(account.code) ?? new Prisma.Decimal(0)).plus(signed));
      } else if (account.type === 'EXPENSE') {
        const signed = row.direction === 'DEBIT' ? amount : amount.negated();
        accrualExpenses = accrualExpenses.plus(signed);
        accrualByAccount.set(account.code, (accrualByAccount.get(account.code) ?? new Prisma.Decimal(0)).plus(signed));
      }
    }
    const accrualNet = accrualRevenue.minus(accrualExpenses);

    const skippedPostings: Array<{ sourceType: string; sourceId: string; reason: string }> = [];
    const unpostedReason = 'عملية مالية بلا قيد محاسبي مرحّل';
    for (const expense of expenses) {
      if (!expense.journalId) skippedPostings.push({ sourceType: 'FinanceExpense', sourceId: expense.id, reason: unpostedReason });
    }
    for (const run of payrollPaid) {
      if (!run.journalId && toDecimal(run.totalNet).gt(0)) {
        skippedPostings.push({ sourceType: 'PayrollRun', sourceId: run.id, reason: unpostedReason });
      }
    }

    const cashBasis = {
      basis: 'CASH_OPERATING' as const,
      labelAr: FINANCE_DEFINITIONS.cashOperatingNet.labelAr,
      revenue: {
        total: revenueTotal.toNumber(),
        byCategory: { fees: feesRevenue.toNumber(), cafeteria: cafeteriaRevenue.toNumber() },
      },
      expenses: { total: expensesTotal.toNumber(), byCategory: expensesByCategory },
      payroll: { total: payrollTotal.toNumber(), labelAr: 'رواتب مصروفة في الفترة (أساس نقدي)' },
      purchases: { total: purchasesTotal.toNumber(), labelAr: 'مدفوعات موردين في الفترة صافي المرتجع النقدي (أساس نقدي)' },
      net: cashNet.toNumber(),
    };
    const accrualBasis = {
      basis: 'ACCRUAL_LEDGER' as const,
      labelAr: FINANCE_DEFINITIONS.accrualLedgerNet.labelAr,
      revenue: { total: accrualRevenue.toNumber() },
      expenses: { total: accrualExpenses.toNumber() },
      byAccountCode: Object.fromEntries(
        [...accrualByAccount.entries()].map(([code, v]) => [code, v.toNumber()]),
      ),
      net: accrualNet.toNumber(),
    };

    return {
      from: formatDateOnly(from),
      to: formatDateOnly(to),
      currency,
      cashBasis,
      accrualBasis,
      // Legacy fields = cash basis, explicitly labelled as such.
      revenue: cashBasis.revenue,
      expenses: cashBasis.expenses,
      payroll: cashBasis.payroll,
      purchases: cashBasis.purchases,
      netProfit: cashNet.toNumber(),
      netProfitLabelAr: FINANCE_DEFINITIONS.cashOperatingNet.labelAr,
      ledger: {
        postedJournals,
        skippedPostings: skippedPostings.slice(0, 200),
        skippedPostingsCount: skippedPostings.length,
        skippedPostingsTruncated: skippedPostings.length > 200,
      },
    };
  }

}
