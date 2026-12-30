import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import { LedgerService } from '../ledger/ledger.service';
import { computeAbsenceDeduction } from '../admin-operations/admin-operations.calc';
import {
  EXPENSE_CATEGORIES,
  expenseCategoryLabelAr,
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
  type: 'ASSET' | 'EXPENSE';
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
};

const EXPENSE_ACCOUNT_CODE = '4400';
const PAYROLL_ACCOUNT_CODE = '4500';
const PURCHASE_ACCOUNT_CODE = '4600';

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
          normalBalance: 'DEBIT',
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
    const creditCode = paymentAccountCode(normalizePaymentMethod(input.paymentMethod));
    await this.ensureAccounts(tx, input.schoolId, [input.debitAccountCode, creditCode]);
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
            accountCode: input.debitAccountCode,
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
      createdByName: expense.createdBy ? (names.get(expense.createdBy)?.name ?? null) : null,
      approvedByName: expense.approvedBy ? (names.get(expense.approvedBy)?.name ?? null) : null,
      createdAt: expense.createdAt.toISOString(),
    };
  }

  async listExpenses(schoolId: string, query: QueryExpensesDto) {
    const { from, to } = this.dateRange(query.from, query.to);
    const status = query.status?.trim().toUpperCase();
    if (status && !['PENDING', 'POSTED', 'REJECTED'].includes(status)) {
      throw new BadRequestException('حالة المصروف غير معروفة');
    }
    const expenses = await this.prisma.financeExpense.findMany({
      where: {
        schoolId,
        date: { gte: from, lte: to },
        ...(query.category?.trim() ? { category: query.category.trim() } : {}),
        ...(status ? { status: status as never } : {}),
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 1000,
    });
    const names = await this.userNames(
      schoolId,
      expenses.flatMap((expense) => [expense.createdBy, expense.approvedBy]),
    );
    // Totals describe the filtered list, except rejected rows never count
    // toward money spent unless the caller explicitly filters for them.
    const counted =
      status === 'REJECTED'
        ? expenses
        : expenses.filter((expense) => expense.status !== 'REJECTED');
    const total = counted.reduce(
      (sum, expense) => sum.plus(toDecimal(expense.amount)),
      new Prisma.Decimal(0),
    );
    return {
      items: expenses.map((expense) => this.mapExpense(expense, names)),
      totals: { count: counted.length, total: total.toNumber() },
    };
  }

  async createExpense(schoolId: string, userId: string, dto: CreateExpenseDto) {
    const category = dto.category.trim();
    if (!category) throw new BadRequestException('تصنيف المصروف مطلوب');
    const amount = assertPositiveAmount(dto.amount, 'مبلغ المصروف');
    const date = parseDateOnly(dto.date, 'تاريخ المصروف');
    const paymentMethod = normalizePaymentMethod(dto.paymentMethod);
    const requiresApproval = dto.requiresApproval === true;

    const expense = await this.prisma.$transaction(async (tx) => {
      const currency = await resolveSchoolCurrency(tx, schoolId);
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
        throw new ConflictException('لا يمكن اعتماد مصروف مرفوض');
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
        throw new ConflictException('المصروف المرحّل لا يمكن رفضه');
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
      netPay: Prisma.Decimal;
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
      netPay: toDecimal(item.netPay).toNumber(),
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
      });
      if (existing && existing.status !== 'DRAFT') {
        throw new ConflictException(
          `مسير رواتب ${dto.month}/${dto.year} معتمد بالفعل ولا يمكن إعادة توليده`,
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
        const allowances = normalizeMoneyLines(structure.allowances, 'البدلات');
        const deductions = normalizeMoneyLines(structure.deductions, 'الخصومات');
        const counts = absenceByEmployee.get(structure.employeeUserId) ?? { absent: 0, late: 0 };
        const absenceDeduction = computeAbsenceDeduction({
          baseSalary: structure.baseSalary,
          absentDays: counts.absent,
          lateDays: counts.late,
          workDaysPerMonth: policy?.workDaysPerMonth ?? 30,
          absenceRate: policy?.absenceDeductionRate ?? 1,
          lateRate: policy?.lateDeductionRate ?? 0,
        });
        return {
          schoolId,
          employeeUserId: structure.employeeUserId,
          baseSalary: toDecimal(structure.baseSalary),
          allowances: allowances as unknown as Prisma.InputJsonValue,
          deductions: deductions as unknown as Prisma.InputJsonValue,
          absenceDeduction,
          netPay: computeNetPay({
            baseSalary: structure.baseSalary,
            allowances,
            deductions,
            absenceDeduction,
          }),
        };
      });
      const totalNet = itemData.reduce((sum, item) => sum.plus(item.netPay), new Prisma.Decimal(0));

      let runId: string;
      if (existing) {
        // Regenerating a draft replaces it in place (same run id).
        await tx.payrollRunItem.deleteMany({ where: { runId: existing.id, schoolId } });
        await tx.payrollRun.updateMany({
          where: { id: existing.id, schoolId },
          data: { currency, totalNet },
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
      const netPay = computeNetPay({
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
          netPay,
          ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
        },
      });
      const items = await tx.payrollRunItem.findMany({
        where: { runId, schoolId },
        select: { netPay: true },
      });
      const totalNet = items.reduce(
        (sum, row) => sum.plus(toDecimal(row.netPay)),
        new Prisma.Decimal(0),
      );
      await tx.payrollRun.updateMany({
        where: { id: runId, schoolId },
        data: { totalNet },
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
      const existing = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId },
        select: { id: true, status: true },
      });
      if (!existing) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existing.status === 'APPROVED' || existing.status === 'PAID') return; // safe retry
      const updated = await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: 'DRAFT' },
        data: { status: 'APPROVED', approvedBy: userId, approvedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المسير أثناء الاعتماد، حدّث الصفحة وحاول مجددًا');
      }
    });
    return this.mapPayrollRun(schoolId, await this.getRunOrThrow(schoolId, runId));
  }

  async payPayrollRun(schoolId: string, userId: string, runId: string, dto: PayPayrollRunDto) {
    const paymentMethod = normalizePaymentMethod(dto.paymentMethod, 'BankTransfer');
    const paidDate = dto.date ? parseDateOnly(dto.date, 'تاريخ الصرف') : todayDateOnly();
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.payrollRun.findFirst({ where: { id: runId, schoolId } });
      if (!existing) throw new NotFoundException('مسير الرواتب غير موجود');
      if (existing.status === 'PAID') return; // safe retry, journal already posted
      if (existing.status !== 'APPROVED') {
        throw new ConflictException('اعتمد المسير أولًا قبل الصرف');
      }
      const updated = await tx.payrollRun.updateMany({
        where: { id: runId, schoolId, status: 'APPROVED' },
        data: { status: 'PAID', paymentMethod, paidDate },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة المسير أثناء الصرف، حدّث الصفحة وحاول مجددًا');
      }
      const totalNet = toDecimal(existing.totalNet);
      if (totalNet.gt(0)) {
        const journalId = await this.postMoneyOutJournal(tx, {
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
        await tx.payrollRun.updateMany({
          where: { id: runId, schoolId },
          data: { journalId },
        });
      }
      // A zero-total run moves no money, so there is nothing to post;
      // the income statement only flags unposted runs with totalNet > 0.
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
      createdByName: purchase.createdBy ? (names.get(purchase.createdBy)?.name ?? null) : null,
      createdAt: purchase.createdAt.toISOString(),
    };
  }

  async listPurchases(schoolId: string, query: QueryPurchasesDto) {
    const status = query.status?.trim().toUpperCase();
    if (status && !['ORDERED', 'RECEIVED', 'PAID'].includes(status)) {
      throw new BadRequestException('حالة المشتريات غير معروفة');
    }
    const hasRange = Boolean(query.from || query.to);
    const range = hasRange ? this.dateRange(query.from, query.to) : null;
    const purchases = await this.prisma.financePurchase.findMany({
      where: {
        schoolId,
        ...(range ? { date: { gte: range.from, lte: range.to } } : {}),
        ...(status ? { status: status as never } : {}),
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 1000,
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
    const names = await this.userNames(
      schoolId,
      purchases.map((purchase) => purchase.createdBy),
    );
    const total = purchases.reduce(
      (sum, purchase) => sum.plus(toDecimal(purchase.amount)),
      new Prisma.Decimal(0),
    );
    return {
      items: purchases.map((purchase) => this.mapPurchase(purchase, names)),
      totals: { count: purchases.length, total: total.toNumber() },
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
      include: {
        purchases: {
          where: { schoolId },
          select: { amount: true, status: true },
        },
      },
    });
    return {
      items: suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        phone: supplier.phone,
        purchasesCount: supplier.purchases.length,
        unpaidTotal: supplier.purchases
          .filter((purchase) => purchase.status !== 'PAID')
          .reduce((sum, purchase) => sum.plus(toDecimal(purchase.amount)), new Prisma.Decimal(0))
          .toNumber(),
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

  async createPurchase(schoolId: string, userId: string, dto: CreatePurchaseDto) {
    if (!dto.supplierId && !(dto.supplierName ?? '').trim()) {
      throw new BadRequestException('اختر موردًا أو اكتب اسم مورد جديد');
    }
    // With line items the server computes the total; a client-sent
    // amount is never trusted over quantity x unit price.
    const lines = dto.items?.length ? normalizePurchaseItems(dto.items) : null;
    const amount = lines ? lines.total : assertPositiveAmount(dto.amount ?? 0, 'مبلغ المشتريات');
    const date = parseDateOnly(dto.date, 'تاريخ المشتريات');
    const status = (dto.status?.trim().toUpperCase() || 'ORDERED') as
      | 'ORDERED'
      | 'RECEIVED'
      | 'PAID';
    if (!['ORDERED', 'RECEIVED', 'PAID'].includes(status)) {
      throw new BadRequestException('حالة المشتريات غير معروفة');
    }
    const paymentMethod =
      status === 'PAID' || dto.paymentMethod ? normalizePaymentMethod(dto.paymentMethod) : null;

    const purchase = await this.prisma.$transaction(async (tx) => {
      const currency = await resolveSchoolCurrency(tx, schoolId);
      const supplier = await this.resolvePurchaseSupplier(tx, schoolId, userId, dto);
      const supplierName = supplier.name;
      const created = await tx.financePurchase.create({
        data: {
          schoolId,
          supplierId: supplier.id,
          supplierName,
          amount,
          currency,
          date,
          description: dto.description?.trim() || null,
          status,
          paymentMethod,
          receivedAt: status === 'ORDERED' ? null : new Date(),
          paidDate: status === 'PAID' ? date : null,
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
      if (status === 'PAID') {
        // A paid purchase posts exactly one journal here; it is never
        // also copied into expenses, so the income statement cannot
        // double-count it.
        const journalId = await this.postMoneyOutJournal(tx, {
          schoolId,
          currency,
          debitAccountCode: PURCHASE_ACCOUNT_CODE,
          paymentMethod: paymentMethod as string,
          amount,
          date,
          sourceType: 'FinancePurchase',
          sourceId: created.id,
          sourceEventType: 'PAID',
          description: `مشتريات من ${supplierName}${created.description ? `: ${created.description}` : ''}`,
          createdBy: userId,
        });
        await tx.financePurchase.updateMany({
          where: { id: created.id, schoolId },
          data: { journalId },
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

  async receivePurchase(schoolId: string, purchaseId: string) {
    const purchase = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      if (existing.status !== 'ORDERED') return existing; // safe retry
      const updated = await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId, status: 'ORDERED' },
        data: { status: 'RECEIVED', receivedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة الشراء أثناء الاستلام، حدّث الصفحة وحاول مجددًا');
      }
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
      const existing = await tx.financePurchase.findFirst({
        where: { id: purchaseId, schoolId },
      });
      if (!existing) throw new NotFoundException('عملية الشراء غير موجودة');
      if (existing.status === 'PAID') return existing; // safe retry
      const paymentMethod = normalizePaymentMethod(dto.paymentMethod ?? existing.paymentMethod);
      const paidDate = dto.date ? parseDateOnly(dto.date, 'تاريخ الدفع') : todayDateOnly();
      const updated = await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId, status: { in: ['ORDERED', 'RECEIVED'] } },
        data: {
          status: 'PAID',
          paymentMethod,
          paidDate,
          receivedAt: existing.receivedAt ?? new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException('تغيّرت حالة الشراء أثناء الدفع، حدّث الصفحة وحاول مجددًا');
      }
      const journalId = await this.postMoneyOutJournal(tx, {
        schoolId,
        currency: existing.currency,
        debitAccountCode: PURCHASE_ACCOUNT_CODE,
        paymentMethod,
        amount: toDecimal(existing.amount),
        date: paidDate,
        sourceType: 'FinancePurchase',
        sourceId: existing.id,
        sourceEventType: 'PAID',
        description: `مشتريات من ${existing.supplierName}${existing.description ? `: ${existing.description}` : ''}`,
        createdBy: userId,
      });
      await tx.financePurchase.updateMany({
        where: { id: purchaseId, schoolId },
        data: { journalId },
      });
      return tx.financePurchase.findFirstOrThrow({
        where: { id: purchaseId, schoolId },
      });
    });
    const names = await this.userNames(schoolId, [purchase.createdBy]);
    return this.mapPurchase(purchase, names);
  }

  // ------------------------------------------------------------------
  // Income statement
  // ------------------------------------------------------------------

  /**
   * Honest income statement from operational facts (not only from the
   * ledger, which legacy BillingOnly paths may have skipped):
   *  - revenue: fee payments net of reversals + completed (paid)
   *    cafeteria orders (wallet top-ups are a liability, not revenue);
   *  - expenses: POSTED expenses by category;
   *  - payroll: PAID runs by paid date;
   *  - purchases: PAID purchases by paid date (never duplicated into
   *    expenses, so no double count);
   *  - netProfit = revenue - expenses - payroll - purchases.
   * Anything that should have a journal but does not is listed under
   * ledger.skippedPostings instead of disappearing.
   */
  async incomeStatement(schoolId: string, query: QueryIncomeStatementDto) {
    const { from, to } = this.dateRange(query.from, query.to);
    const toExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);

    const [feePayments, cafeteriaOrders, expenses, payrollRuns, purchases, postedJournals] =
      await Promise.all([
        this.prisma.feePayments.findMany({
          where: { schoolId, paymentDate: { gte: from, lt: toExclusive } },
          select: { id: true, amount: true, reversedAmount: true },
        }),
        // Cafeteria revenue = Completed orders (Completed is set only
        // after wallet payment). paidAt/refundedAt exist in the Prisma
        // schema but no migration ever added them, so querying them
        // would break on a database built from migrations; status and
        // createdAt exist in both.
        this.prisma.cafeteriaOrders.findMany({
          where: {
            schoolId,
            status: 'Completed',
            createdAt: { gte: from, lt: toExclusive },
          },
          select: { totalPrice: true },
        }),
        this.prisma.financeExpense.findMany({
          where: { schoolId, status: 'POSTED', date: { gte: from, lte: to } },
          select: { id: true, category: true, amount: true, journalId: true },
        }),
        this.prisma.payrollRun.findMany({
          where: { schoolId, status: 'PAID', paidDate: { gte: from, lte: to } },
          select: { id: true, totalNet: true, journalId: true },
        }),
        this.prisma.financePurchase.findMany({
          where: { schoolId, status: 'PAID', paidDate: { gte: from, lte: to } },
          select: { id: true, amount: true, journalId: true },
        }),
        this.prisma.ledgerJournal.count({
          where: {
            schoolId,
            status: 'POSTED',
            journalDate: { gte: from, lte: to },
          },
        }),
      ]);

    const feesRevenue = feePayments.reduce(
      (sum, payment) =>
        sum.plus(toDecimal(payment.amount)).minus(toDecimal(payment.reversedAmount ?? 0)),
      new Prisma.Decimal(0),
    );
    const cafeteriaRevenue = cafeteriaOrders.reduce(
      (sum, order) => sum.plus(toDecimal(order.totalPrice ?? 0)),
      new Prisma.Decimal(0),
    );
    const revenueTotal = feesRevenue.plus(cafeteriaRevenue);

    const expensesByCategory: Record<string, number> = {};
    let expensesTotal = new Prisma.Decimal(0);
    for (const expense of expenses) {
      const amount = toDecimal(expense.amount);
      expensesTotal = expensesTotal.plus(amount);
      expensesByCategory[expense.category] = toDecimal(expensesByCategory[expense.category] ?? 0)
        .plus(amount)
        .toNumber();
    }

    const payrollTotal = payrollRuns.reduce(
      (sum, run) => sum.plus(toDecimal(run.totalNet)),
      new Prisma.Decimal(0),
    );
    const purchasesTotal = purchases.reduce(
      (sum, purchase) => sum.plus(toDecimal(purchase.amount)),
      new Prisma.Decimal(0),
    );

    const skippedPostings: Array<{
      sourceType: string;
      sourceId: string;
      reason: string;
    }> = [];
    const unpostedReason = 'عملية مالية بلا قيد محاسبي مرحّل';
    for (const expense of expenses) {
      if (!expense.journalId) {
        skippedPostings.push({
          sourceType: 'FinanceExpense',
          sourceId: expense.id,
          reason: unpostedReason,
        });
      }
    }
    for (const run of payrollRuns) {
      if (!run.journalId && toDecimal(run.totalNet).gt(0)) {
        skippedPostings.push({
          sourceType: 'PayrollRun',
          sourceId: run.id,
          reason: unpostedReason,
        });
      }
    }
    for (const purchase of purchases) {
      if (!purchase.journalId) {
        skippedPostings.push({
          sourceType: 'FinancePurchase',
          sourceId: purchase.id,
          reason: unpostedReason,
        });
      }
    }
    // Surface the legacy silent skip too: fee payments in the period with
    // no FeePayment journal (BillingOnly mode / missing mapping).
    if (feePayments.length > 0) {
      const journals = await this.prisma.ledgerJournal.findMany({
        where: {
          schoolId,
          sourceType: 'FeePayment',
          sourceId: { in: feePayments.map((payment) => payment.id) },
        },
        select: { sourceId: true },
      });
      const journaled = new Set(journals.map((journal) => journal.sourceId));
      for (const payment of feePayments) {
        if (!journaled.has(payment.id)) {
          skippedPostings.push({
            sourceType: 'FeePayment',
            sourceId: payment.id,
            reason: 'دفعة رسوم بلا قيد محاسبي (وضع الفوترة فقط أو حساب غير مربوط)',
          });
        }
      }
    }

    const netProfit = revenueTotal.minus(expensesTotal).minus(payrollTotal).minus(purchasesTotal);

    return {
      from: formatDateOnly(from),
      to: formatDateOnly(to),
      currency,
      revenue: {
        total: revenueTotal.toNumber(),
        byCategory: {
          fees: feesRevenue.toNumber(),
          cafeteria: cafeteriaRevenue.toNumber(),
        },
      },
      expenses: { total: expensesTotal.toNumber(), byCategory: expensesByCategory },
      payroll: { total: payrollTotal.toNumber() },
      purchases: { total: purchasesTotal.toNumber() },
      netProfit: netProfit.toNumber(),
      ledger: {
        postedJournals,
        skippedPostings: skippedPostings.slice(0, 200),
        skippedPostingsCount: skippedPostings.length,
        skippedPostingsTruncated: skippedPostings.length > 200,
      },
    };
  }
}
