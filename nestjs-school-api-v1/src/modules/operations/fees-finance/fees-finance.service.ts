/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FeeInstallmentStatus,
  FeeInvoiceStatus,
  FeePaymentIntentStatus,
  FinanceOperatingMode,
  Prisma,
} from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../../database/prisma/prisma.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import { AppLoggerService } from '../../../logger/logger.service';
import { LedgerService } from '../ledger/ledger.service';
import { originalInvoiceAmount } from './finance-invoice-amount';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  obligationsSql,
  outstandingTotal,
  overdueSummary,
  reportCurrency,
  resolveSchoolTimeZone,
  schoolDayWindow,
  schoolWindowFor,
  schoolWindowForDate,
  studentCreditTotal,
} from '../../../common/finance/finance-definitions';
import { FeeStructureScopeDto } from './dto';
import type {
  CloseDayDto,
  ConfirmAudiencePaymentIntentDto,
  CreateAdjustmentDto,
  CreateAudiencePaymentIntentDto,
  CreateFeeStructureDto,
  GenerateInvoicesDto,
  InvoiceActionDto,
  MergeInstallmentsDto,
  MoveInstallmentDueDateDto,
  PostPaymentDto,
  QueryDayCloseDto,
  QueryFeeInvoicesDto,
  QueryFeeStructuresDto,
  QueryFinanceExceptionsDto,
  QueryFinanceAudienceListDto,
  QueryReminderCandidatesDto,
  QueryStudentLedgerDto,
  ReallocatePaymentDto,
  RecalculateOverdueDto,
  RegenerateInstallmentsDto,
  ReversePaymentDto,
  SplitInstallmentDto,
  WaiveInvoiceBalanceDto,
} from './dto';

import { SiblingPolicyService } from './services/sibling-policy.service';
import { PaymentPlanService } from './services/payment-plan.service';
import { StudentCurrentPlacementService } from '../../people/students/services/student-current-placement.service';

const FINANCE_ACCESS_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'];
const MAX_INVOICE_GENERATION_ATTEMPTS = 4;

type InvoiceGenerationExpectation = {
  generationKey: string;
  studentId: string;
  academicYearId: string;
  structureId: string;
  termId: string | null;
  totalAmount: number;
};

type InstallmentPlanRow = {
  sequenceNo: number;
  amount: number;
  dueDate: string;
};

type ResolvedPaymentPlanForIdentity = {
  policyId: string;
  optionId: string;
  snapshot: Record<string, unknown>;
  isFullPayment: boolean;
  dueDates: Date[];
};

type InvoiceGenerationCompatibilityContext = {
  applySiblingDiscounts: boolean;
  currency: string;
  paymentPlan: ResolvedPaymentPlanForIdentity | null;
  paymentScheduleSnapshot: Record<string, unknown> | null;
  effectiveIssueDate: Date;
  effectiveDueDate: Date;
  explicitIssueDate: string | null;
  explicitDueDate: string | null;
  expectedInstallmentCount: number;
  expectedInstallmentDueDates: string[];
};
const FINANCE_CONTROL_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Manager'];

@Injectable()
export class FeesFinanceService {
  constructor(
    @Inject(PrismaService) private readonly prisma: any,
    @Inject(AppLoggerService) private readonly logger: any,
    @Inject(LedgerService) private readonly ledgerService: LedgerService,
    @Inject(SiblingPolicyService) private readonly siblingPolicyService: SiblingPolicyService,
    @Inject(PaymentPlanService) private readonly paymentPlanService: PaymentPlanService,
    @Inject(StudentCurrentPlacementService)
    private readonly currentPlacementService: StudentCurrentPlacementService,
  ) {
    this.logger.setContext(FeesFinanceService.name);
  }

  // =======================================================================
  // Shared finance helpers (one definition per number — see
  // common/finance/finance-definitions.ts)
  // =======================================================================

  /** Lock an invoice row inside a transaction (school-scoped). */
  async lockInvoiceRow(tx: any, invoiceId: string, schoolId: string) {
    if (typeof tx.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${invoiceId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
    }
  }

  /**
   * Distribute an adjustment over the invoice installments so the invoice
   * balance and the installment balances can never contradict each other.
   * Credit reduces the earliest-due unpaid installments first (overdue
   * drops first); debit increases the latest unpaid installment, or opens
   * a new collectible installment when everything was already paid.
   * Returns how much was applied to installments.
   */
  async distributeAdjustmentToInstallments(
    tx: any,
    invoice: any,
    type: 'Credit' | 'Debit',
    amount: number,
    effectiveDate: Date,
    schoolId: string,
  ): Promise<number> {
    const installments = await tx.feeInstallments.findMany({
      where: { schoolId, invoiceId: invoice.id },
      orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }],
    });
    if (!installments.length) {
      // No-installment invoice: the invoice balance itself is the
      // obligation. A debit on a fully-paid no-installment invoice opens
      // one collectible installment so it can actually be collected.
      if (type === 'Debit' && this.decimalToNumber(invoice.balanceAmount) <= 0) {
        const due = effectiveDate > invoice.dueDate ? effectiveDate : invoice.dueDate;
        await tx.feeInstallments.create({
          data: {
            schoolId,
            invoiceId: invoice.id,
            sequenceNo: 1,
            amount: this.toDecimal(amount),
            paidAmount: this.toDecimal(0),
            balance: this.toDecimal(amount),
            dueDate: this.startOfDay(due),
            status: FeeInstallmentStatus.Open,
          },
        });
        return amount;
      }
      return 0;
    }
    if (type === 'Credit') {
      let remaining = this.toMoney(amount);
      let applied = 0;
      for (const inst of installments) {
        if (remaining <= 0) break;
        const balance = this.decimalToNumber(inst.balance);
        if (balance <= 0) continue;
        const reduceBy = Math.min(balance, remaining);
        const nextBalance = this.toMoney(balance - reduceBy);
        const paid = this.decimalToNumber(inst.paidAmount);
        await tx.feeInstallments.update({
          where: { id: inst.id },
          data: {
            amount: this.toDecimal(this.toMoney(paid + nextBalance)),
            balance: this.toDecimal(nextBalance),
            status: this.determineInstallmentStatus(
              nextBalance,
              paid,
              inst.dueDate,
              this.startOfDay(new Date()),
            ),
          },
        });
        applied = this.toMoney(applied + reduceBy);
        remaining = this.toMoney(remaining - reduceBy);
      }
      return applied;
    }
    // Debit
    const unpaid = installments.filter((i: any) => this.decimalToNumber(i.balance) > 0);
    if (unpaid.length) {
      const target = unpaid[unpaid.length - 1];
      const nextBalance = this.toMoney(this.decimalToNumber(target.balance) + amount);
      const paid = this.decimalToNumber(target.paidAmount);
      await tx.feeInstallments.update({
        where: { id: target.id },
        data: {
          amount: this.toDecimal(this.toMoney(paid + nextBalance)),
          balance: this.toDecimal(nextBalance),
          status: this.determineInstallmentStatus(
            nextBalance,
            paid,
            target.dueDate,
            this.startOfDay(new Date()),
          ),
        },
      });
      return amount;
    }
    const maxSequence = installments.reduce(
      (max: number, i: any) => Math.max(max, i.sequenceNo || 0),
      0,
    );
    const due = effectiveDate > new Date() ? effectiveDate : this.startOfDay(new Date());
    await tx.feeInstallments.create({
      data: {
        schoolId,
        invoiceId: invoice.id,
        sequenceNo: maxSequence + 1,
        amount: this.toDecimal(amount),
        paidAmount: this.toDecimal(0),
        balance: this.toDecimal(amount),
        dueDate: this.startOfDay(due),
        status: FeeInstallmentStatus.Open,
      },
    });
    return amount;
  }

  /**
   * Record a visible student credit (رصيد دائن) with its ledger journal.
   * Idempotent by sourceKey: replaying the same source never doubles it.
   * debitMappingKey/debitFallback name the account the money came from.
   */
  async createStudentCredit(
    tx: any,
    input: {
      schoolId: string;
      studentId: string;
      amount: number;
      currency: string;
      sourceType: string;
      sourceId?: string | null;
      sourceKey: string;
      reason: string;
      user?: any;
      debitMappingKey: string;
      debitFallbackCode: string;
      auditMeta?: Record<string, unknown>;
    },
  ) {
    const amount = this.toMoney(input.amount);
    if (amount <= 0) return null;
    const existing = await tx.feeStudentCredits.findFirst({
      where: { schoolId: input.schoolId, sourceKey: input.sourceKey },
    });
    if (existing) return existing;
    const credit = await tx.feeStudentCredits.create({
      data: {
        schoolId: input.schoolId,
        studentId: input.studentId,
        amount: this.toDecimal(amount),
        remainingAmount: this.toDecimal(amount),
        currency: input.currency,
        status: 'OPEN',
        sourceType: input.sourceType,
        sourceId: input.sourceId ?? null,
        sourceKey: input.sourceKey,
        reason: input.reason,
        createdBy: input.user?.id ?? null,
        auditMeta: {
          action: 'STUDENT_CREDIT_CREATED',
          sourceType: input.sourceType,
          at: new Date().toISOString(),
          byUserId: input.user?.id ?? null,
          ...(input.auditMeta || {}),
        },
      },
    });
    const debitCode = await this.resolveMappedLedgerCode(
      tx,
      input.schoolId,
      input.debitMappingKey,
      input.debitFallbackCode,
      `Student credit source account mapping is missing for credit ${credit.id}`,
    );
    const creditCode = await this.resolveMappedLedgerCode(
      tx,
      input.schoolId,
      'STUDENT_CREDIT',
      '2150',
      `Student credit liability mapping is missing for credit ${credit.id}`,
    );
    await this.ensureLedgerAccounts(tx, input.schoolId, [debitCode, creditCode]);
    try {
      await this.ledgerService.createJournal(
        {
          schoolId: input.schoolId,
          journalDate: new Date(),
          sourceType: 'FeeStudentCredit',
          sourceId: credit.id,
          sourceEventType: 'CREATED',
          description: `رصيد دائن للطالب: ${input.reason}`,
          sourceIdempotencyKey: `ledger:fee-student-credit-created:${credit.id}`,
          createdBy: input.user?.id ?? null,
          lines: [
            {
              accountCode: debitCode,
              direction: 'DEBIT',
              amount,
              studentId: input.studentId,
              memo: input.reason,
            },
            {
              accountCode: creditCode,
              direction: 'CREDIT',
              amount,
              studentId: input.studentId,
              memo: input.reason,
            },
          ],
        },
        tx,
      );
    } catch (error) {
      await this.handleLedgerFailure(tx, input.schoolId, 'فشل ترحيل قيد الرصيد الدائن للطالب', error);
    }
    return credit;
  }

  /** Snapshot the invoice state right after a payment, for reprints. */
  async snapshotPaymentReceipt(tx: any, paymentId: string, invoiceId: string, schoolId: string) {
    const invoice = await tx.feeInvoices.findFirst({
      where: { id: invoiceId, schoolId },
      select: { totalAmount: true, paidAmount: true, balanceAmount: true },
    });
    if (!invoice) return;
    await tx.feePayments.updateMany({
      where: { id: paymentId, schoolId },
      data: {
        invoiceTotalAfterAmount: invoice.totalAmount,
        invoicePaidAfterAmount: invoice.paidAmount,
        invoiceBalanceAfterAmount: invoice.balanceAmount,
      },
    });
  }

  /**
   * Void an invoice (activity cancellation / consent rejection): reverse
   * its ledger journals and turn any net paid amount into a visible
   * student credit / documented refund balance. Unpaid balance simply
   * disappears with the void; it is never left collectible.
   */
  async voidInvoiceWithStudentCredit(
    tx: any,
    input: {
      invoiceId: string;
      schoolId: string;
      user?: any;
      reason: string;
      sourceType: string;
    },
  ) {
    await this.lockInvoiceRow(tx, input.invoiceId, input.schoolId);
    const invoice = await tx.feeInvoices.findFirst({
      where: { id: input.invoiceId, schoolId: input.schoolId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.isVoided) return { invoice, studentCredit: null, alreadyVoided: true };
    const netPaid = this.toMoney(
      this.decimalToNumber(invoice.paidAmount),
    );
    const updated = await tx.feeInvoices.update({
      where: { id: invoice.id },
      data: {
        isVoided: true,
        isClosed: true,
        isLocked: true,
        voidedAt: new Date(),
        voidedBy: input.user?.id ?? null,
        voidReason: input.reason,
      },
    });
    await this.tryReverseInvoiceLedgerJournal(tx, {
      invoice: updated,
      user: input.user,
      schoolId: input.schoolId,
      sourceEventType: 'CANCELLED',
      reason: input.reason,
    });
    let studentCredit: any = null;
    if (netPaid > 0) {
      const currency =
        invoice.currency || (await resolveSchoolCurrency(tx, input.schoolId));
      studentCredit = await this.createStudentCredit(tx, {
        schoolId: input.schoolId,
        studentId: invoice.studentId,
        amount: netPaid,
        currency,
        sourceType: input.sourceType,
        sourceId: invoice.id,
        sourceKey: `${input.sourceType.toLowerCase()}:${invoice.id}`,
        reason: input.reason,
        user: input.user,
        // After reversing the invoice journal the receivable carries a
        // credit balance equal to what was paid; move it to the student
        // credit liability so it is visible and refundable.
        debitMappingKey: 'STUDENT_RECEIVABLE',
        debitFallbackCode: '1400',
        auditMeta: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber },
      });
    }
    return { invoice: updated, studentCredit, alreadyVoided: false };
  }

  /** Public wrapper so activity/opening flows post the same invoice journal. */
  async postInvoiceCreatedJournal(
    tx: any,
    input: {
      invoice: any;
      user?: any;
      schoolId: string;
      revenueMappingKey?: string;
      revenueFallbackCode?: string;
    },
  ) {
    return this.tryCreateInvoiceLedgerJournal(tx, {
      invoice: input.invoice,
      structure: {},
      user: input.user,
      schoolId: input.schoolId,
      revenueMappingKey: input.revenueMappingKey,
      revenueFallbackCode: input.revenueFallbackCode,
    });
  }
  /** Academic year for a student at a reference date (placement first). */
  async resolveStudentAcademicYearId(tx: any, schoolId: string, studentId: string, ref: Date) {
    const placement = await tx.studentAcademicYears.findFirst({
      where: {
        schoolId,
        studentId,
        academicYearId: { not: null },
        academicYears: { startDate: { lte: ref }, endDate: { gte: ref }, deletedAt: null },
      },
      orderBy: { createdAt: 'desc' },
      select: { academicYearId: true },
    });
    if (placement?.academicYearId) return placement.academicYearId;
    const year = await tx.academicYears.findFirst({
      where: { schoolId, startDate: { lte: ref }, endDate: { gte: ref }, deletedAt: null },
      orderBy: { startDate: 'desc' },
      select: { id: true },
    });
    if (year) return year.id;
    const latestPlacement = await tx.studentAcademicYears.findFirst({
      where: { schoolId, studentId, academicYearId: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { academicYearId: true },
    });
    return latestPlacement?.academicYearId ?? null;
  }

  /**
   * Activity fee invoice: journal-backed, carries academicYearId so it
   * appears in the student file, and a voided invoice is never revived —
   * re-registration issues a new versioned invoice.
   */
  async ensureActivityFeeInvoice(tx: any, schoolId: string, activity: any, studentId: string) {
    if (Number(activity.feeAmount) <= 0) return null;
    const baseKey = `activity:${activity.id}:${studentId}`;
    if (typeof tx.$queryRaw === 'function') {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`activity-invoice:${schoolId}:${baseKey}`}))`;
    }
    const priors = await tx.feeInvoices.findMany({
      where: { schoolId, generationKey: { startsWith: baseKey } },
      orderBy: { createdAt: 'asc' },
    });
    const active = priors.find((row: any) => !row.isVoided);
    if (active) return active.id;
    const version = priors.length + 1;
    const generationKey = version === 1 ? baseKey : `${baseKey}:v${version}`;
    const currency = await resolveSchoolCurrency(tx, schoolId);
    const win = await schoolWindowFor(tx, schoolId);
    const issue = win.dateOnly;
    const start = activity.startDate
      ? new Date(`${new Date(activity.startDate).toISOString().slice(0, 10)}T00:00:00.000Z`)
      : null;
    const due = start ?? new Date(issue.getTime() + 14 * 864e5);
    const dueDate = due < issue ? issue : due;
    const academicYearId = await this.resolveStudentAcademicYearId(
      tx,
      schoolId,
      studentId,
      start ?? issue,
    );
    const fee = Number(activity.feeAmount);
    const invoice = await tx.feeInvoices.create({
      data: {
        schoolId,
        studentId,
        academicYearId,
        generationKey,
        currency,
        invoiceNumber:
          `ACT-${activity.id.slice(0, 8)}-${studentId.slice(0, 8)}${version > 1 ? `-V${version}` : ''}`.toUpperCase(),
        title: `رسوم نشاط: ${activity.nameAr || activity.name}`,
        totalAmount: activity.feeAmount,
        balanceAmount: activity.feeAmount,
        issueDate: issue,
        dueDate,
        financialIdentitySnapshot: {
          grossAmount: fee,
          source: 'activity',
          activityId: activity.id,
          version,
        },
      },
    });
    await tx.feeInstallments.create({
      data: {
        schoolId,
        invoiceId: invoice.id,
        sequenceNo: 1,
        amount: activity.feeAmount,
        balance: activity.feeAmount,
        dueDate,
      },
    });
    await this.postInvoiceCreatedJournal(tx, {
      invoice,
      schoolId,
      revenueMappingKey: 'ACTIVITY_REVENUE',
      revenueFallbackCode: '3300',
    });
    return invoice.id;
  }

  async createStructure(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const scope = await this.validateStructureScope(dto, scopedSchoolId);
    const schoolCurrency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    return this.prisma.feeStructures.create({
      data: {
        schoolId: scopedSchoolId,
        academicYearId: dto.academicYearId,
        gradeLevelId: scope.gradeLevelId,
        classId: scope.classId,
        scope: dto.scope,
        feeType: dto.feeType,
        title: dto.title,
        titleAr: dto.titleAr || '',
        amount: this.toDecimal(dto.amount),
        currency: assertCurrencyMatches(schoolCurrency, dto.currency),
        installments: dto.installments || 1,
        createdBy: user?.id,
      },
    });
  }
  async listStructures(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const where = {
      schoolId: scopedSchoolId,
      isActive: true,
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
      ...(query.classId ? { classId: query.classId } : {}),
      ...(query.scope ? { scope: query.scope } : {}),
      ...(query.feeType ? { feeType: { contains: query.feeType, mode: 'insensitive' } } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { titleAr: { contains: query.search.trim(), mode: 'insensitive' } },
              { feeType: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, data] = await Promise.all([
      this.prisma.feeStructures.count({ where }),
      this.prisma.feeStructures.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data,
    };
  }

  async listFeeTypes(user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const rows = await this.prisma.feeStructures.groupBy({
      by: ['feeType'],
      where: { schoolId: scopedSchoolId, isActive: true },
      _count: { _all: true },
      orderBy: { feeType: 'asc' },
    });
    return rows
      .map((row) => ({ feeType: row.feeType, structuresCount: row._count?._all ?? 0 }))
      .filter((row) => row.feeType?.trim());
  }
  /**
   * Dry-run of generateInvoices with the exact same school-scoped
   * structure/term/student selection, so the cashier/admin sees
   * "X فاتورة بإجمالي Y" (new vs already-generated, sibling discount
   * included) before committing. Writes nothing.
   */
  async previewGenerateInvoices(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const selectedStructure = dto.structureId
      ? await this.prisma.feeStructures.findFirst({
          where: { id: dto.structureId, schoolId: scopedSchoolId, isActive: true },
        })
      : await this.prisma.feeStructures.findFirst({
          where: {
            schoolId: scopedSchoolId,
            isActive: true,
            ...(dto.academicYearId ? { academicYearId: dto.academicYearId } : {}),
            ...(dto.classId ? { classId: dto.classId } : {}),
            ...(dto.gradeLevelId ? { gradeLevelId: dto.gradeLevelId } : {}),
          },
          orderBy: { createdAt: 'desc' },
        });
    if (!selectedStructure) {
      throw new BadRequestException('لا يوجد هيكل رسوم نشط للنطاق المختار');
    }
    const structure = await this.getValidatedStructure(
      selectedStructure.id,
      scopedSchoolId,
      dto.academicYearId,
    );
    if (!structure.academicYearId) {
      throw new BadRequestException('هيكل الرسوم غير مرتبط بسنة دراسية');
    }
    const effectiveClassId =
      dto.classId || (structure.scope === 'Class' ? structure.classId : undefined);
    const effectiveGradeLevelId =
      dto.gradeLevelId ||
      (structure.scope === 'Grade' || structure.scope === 'Class'
        ? structure.gradeLevelId
        : undefined);
    if (dto.classId && structure.scope === 'Class' && dto.classId !== structure.classId) {
      throw new BadRequestException('الفصل المختار لا يطابق نطاق هيكل الرسوم');
    }
    if (dto.gradeLevelId && structure.gradeLevelId && dto.gradeLevelId !== structure.gradeLevelId) {
      throw new BadRequestException('المرحلة المختارة لا تطابق نطاق هيكل الرسوم');
    }
    const selectedTermIds = Array.from(
      new Set([...(dto.termIds || []), ...(dto.termId ? [dto.termId] : [])]),
    );
    const termRows = selectedTermIds.length
      ? await this.prisma.academicTerms.findMany({
          where: { id: { in: selectedTermIds }, schoolId: scopedSchoolId, isDeleted: false },
          orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
        })
      : await this.prisma.academicTerms.findMany({
          where: {
            schoolId: scopedSchoolId,
            academicYearId: structure.academicYearId,
            isDeleted: false,
          },
          orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
        });
    if (selectedTermIds.length && termRows.length !== selectedTermIds.length) {
      throw new BadRequestException('بعض الفصول الدراسية المختارة غير موجودة في هذه المدرسة');
    }
    if (termRows.some((term) => term.academicYearId !== structure.academicYearId)) {
      throw new BadRequestException('الفصول الدراسية المختارة لا تنتمي لسنة هيكل الرسوم');
    }
    const candidateStudents = await this.prisma.students.findMany({
      where: StudentCurrentPlacementService.billingEligibleStudentWhere(
        scopedSchoolId,
        dto.studentIds,
      ),
      select: { id: true },
    });
    if (dto.studentIds?.length) {
      const requested = new Set(dto.studentIds);
      if (requested.size !== dto.studentIds.length || candidateStudents.length !== requested.size) {
        throw new BadRequestException('بعض الطلاب المختارين خارج نطاق المدرسة');
      }
    }
    const placements = await this.currentPlacementService.getForStudentsInAcademicYear(
      candidateStudents.map((student) => student.id),
      scopedSchoolId,
      structure.academicYearId,
    );
    const students = candidateStudents
      .map((student) => {
        const placement = placements.get(student.id);
        return placement ? { ...student, ...placement } : null;
      })
      .filter((student): student is NonNullable<typeof student> => {
        if (!student) return false;
        if (effectiveClassId && student.classId !== effectiveClassId) return false;
        if (effectiveGradeLevelId && student.gradeLevelId !== effectiveGradeLevelId) return false;
        return true;
      });
    const amount = this.decimalToNumber(structure.amount);
    const termTargets = termRows.length ? termRows : [null];
    const keysByStudent = new Map<string, string[]>();
    for (const student of students) {
      keysByStudent.set(
        student.id,
        termTargets.map((term) =>
          this.buildGenerationKey({
            schoolId: scopedSchoolId,
            structureId: structure.id,
            academicYearId: structure.academicYearId,
            studentId: student.id,
            termId: term?.id ?? null,
          }),
        ),
      );
    }
    const allKeys = [...keysByStudent.values()].flat();
    const existingRows = allKeys.length
      ? await this.prisma.feeInvoices.findMany({
          where: { schoolId: scopedSchoolId, generationKey: { in: allKeys } },
          select: { generationKey: true },
        })
      : [];
    const existingKeys = new Set(existingRows.map((row) => row.generationKey));
    const invoiceCount = allKeys.length;
    const existingCount = existingKeys.size;
    const newCount = invoiceCount - existingCount;
    let siblingDiscountTotal = 0;
    if (dto.applySiblingDiscounts !== false && this.siblingPolicyService && newCount > 0) {
      for (const student of students) {
        const newForStudent = (keysByStudent.get(student.id) || []).filter(
          (key) => !existingKeys.has(key),
        ).length;
        if (!newForStudent) continue;
        const evaluation = await this.siblingPolicyService.evaluateStudentSiblingDiscount({
          schoolId: scopedSchoolId,
          studentId: student.id,
          feeType: structure.feeType,
          grossAmount: amount,
          academicYearId: structure.academicYearId,
        });
        if (evaluation?.isEligible && evaluation.discountAmount > 0) {
          siblingDiscountTotal += evaluation.discountAmount * newForStudent;
        }
      }
    }
    const grossTotal = this.toMoney(amount * newCount);
    const discountTotal = this.toMoney(Math.min(siblingDiscountTotal, grossTotal));
    return {
      structureId: structure.id,
      structureTitle: structure.titleAr || structure.title,
      feeType: structure.feeType,
      academicYearId: structure.academicYearId,
      currency: await resolveSchoolCurrency(this.prisma, scopedSchoolId),
      studentCount: students.length,
      termCount: termTargets.length,
      invoiceCount,
      existingCount,
      newCount,
      amountPerInvoice: this.toMoney(amount),
      grossTotal,
      siblingDiscountTotal: discountTotal,
      netTotal: this.toMoney(Math.max(0, grossTotal - discountTotal)),
      canGenerate: newCount > 0,
      blockedReason:
        students.length === 0
          ? 'لا يوجد طلاب مسجلون في النطاق المختار'
          : newCount === 0
            ? 'كل الفواتير في هذا النطاق مولّدة بالفعل'
            : null,
    };
  }
  async deactivateStructure(id, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    await this.requireStructure(id, scopedSchoolId);
    return this.prisma.feeStructures.update({
      where: { id },
      data: { isActive: false },
    });
  }
  async generateInvoices(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    // Idempotency registry: same key + same payload replays safely, same
    // key + different payload is a conflict. The claim row is written
    // before generation so concurrent retries serialize on it.
    let generationRequest: any = null;
    if (dto.idempotencyKey) {
      const requestHash = this.hashText(
        JSON.stringify({
          structureId: dto.structureId ?? null,
          academicYearId: dto.academicYearId ?? null,
          paymentOptionId: dto.paymentOptionId ?? null,
          termIds: [...(dto.termIds || []), ...(dto.termId ? [dto.termId] : [])].sort(),
          gradeLevelId: dto.gradeLevelId ?? null,
          classId: dto.classId ?? null,
          studentIds: [...(dto.studentIds || [])].sort(),
          issueDate: dto.issueDate ?? null,
          dueDate: dto.dueDate ?? null,
          applySiblingDiscounts: dto.applySiblingDiscounts !== false,
        }),
      );
      generationRequest = await this.prisma.$transaction(async (tx) => {
        if (typeof tx.$executeRaw === 'function') {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fee-generation-idem:${scopedSchoolId}:${dto.idempotencyKey}`}, 0))`;
        }
        const existing = await tx.feeInvoiceGenerationRequests.findFirst({
          where: { schoolId: scopedSchoolId, idempotencyKey: dto.idempotencyKey },
        });
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new ConflictException(
              'مفتاح عدم التكرار مستخدم لطلب توليد مختلف؛ لم تُولّد فواتير جديدة',
            );
          }
          return existing;
        }
        return tx.feeInvoiceGenerationRequests.create({
          data: {
            schoolId: scopedSchoolId,
            idempotencyKey: dto.idempotencyKey,
            requestHash,
            createdBy: user?.id ?? null,
          },
        });
      });
      if (generationRequest?.result) {
        return { ...(generationRequest.result as any), idempotentReplay: true };
      }
    }
    const finishGeneration = async (result: any) => {
      if (generationRequest?.id) {
        await this.prisma.feeInvoiceGenerationRequests.update({
          where: { id: generationRequest.id },
          data: { result },
        });
      }
      return result;
    };
    const selectedStructure = dto.structureId
      ? await this.prisma.feeStructures.findFirst({
          where: { id: dto.structureId, schoolId: scopedSchoolId, isActive: true },
        })
      : await this.prisma.feeStructures.findFirst({
          where: {
            schoolId: scopedSchoolId,
            isActive: true,
            ...(dto.academicYearId ? { academicYearId: dto.academicYearId } : {}),
            ...(dto.classId ? { classId: dto.classId } : {}),
            ...(dto.gradeLevelId ? { gradeLevelId: dto.gradeLevelId } : {}),
          },
          orderBy: { createdAt: 'desc' },
        });
    if (!selectedStructure) {
      throw new BadRequestException('No active fee structure found for selected scope');
    }
    const structure = await this.getValidatedStructure(
      selectedStructure.id,
      scopedSchoolId,
      dto.academicYearId,
    );
    if (!structure.academicYearId) {
      throw new BadRequestException(
        'Invoice generation requires a fee structure assigned to an academic year',
      );
    }
    const effectiveClassId =
      dto.classId || (structure.scope === 'Class' ? structure.classId : undefined);
    const effectiveGradeLevelId =
      dto.gradeLevelId ||
      (structure.scope === 'Grade' || structure.scope === 'Class'
        ? structure.gradeLevelId
        : undefined);
    if (dto.classId && structure.scope === 'Class' && dto.classId !== structure.classId) {
      throw new BadRequestException('Selected class does not match the fee structure scope');
    }
    if (dto.gradeLevelId && structure.gradeLevelId && dto.gradeLevelId !== structure.gradeLevelId) {
      throw new BadRequestException('Selected grade does not match the fee structure scope');
    }
    const selectedTermIds = Array.from(
      new Set([...(dto.termIds || []), ...(dto.termId ? [dto.termId] : [])]),
    );
    const termRows = selectedTermIds.length
      ? await this.prisma.academicTerms.findMany({
          where: {
            id: { in: selectedTermIds },
            schoolId: scopedSchoolId,
            isDeleted: false,
          },
          orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
        })
      : await this.prisma.academicTerms.findMany({
          where: {
            schoolId: scopedSchoolId,
            academicYearId: structure.academicYearId,
            isDeleted: false,
          },
          orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
        });
    if (selectedTermIds.length && termRows.length !== selectedTermIds.length) {
      throw new BadRequestException(
        'One or more academic terms were not found for the selected school',
      );
    }
    if (termRows.some((term) => term.academicYearId !== structure.academicYearId)) {
      throw new BadRequestException(
        'Selected academic terms do not belong to the fee structure year',
      );
    }
    const candidateStudents = await this.prisma.students.findMany({
      where: StudentCurrentPlacementService.billingEligibleStudentWhere(
        scopedSchoolId,
        dto.studentIds,
      ),
      select: { id: true },
    });
    if (dto.studentIds?.length) {
      const requestedStudentIds = new Set(dto.studentIds);
      if (
        requestedStudentIds.size !== dto.studentIds.length ||
        candidateStudents.length !== requestedStudentIds.size
      ) {
        throw new BadRequestException('One or more selected students are outside the school scope');
      }
    }
    const preflightPlacements = await this.currentPlacementService.getForStudentsInAcademicYear(
      candidateStudents.map((student) => student.id),
      scopedSchoolId,
      structure.academicYearId,
    );
    const students = candidateStudents
      .map((student) => {
        const placement = preflightPlacements.get(student.id);
        return placement ? { ...student, ...placement } : null;
      })
      .filter((student): student is NonNullable<typeof student> => {
        if (!student) return false;
        if (effectiveClassId && student.classId !== effectiveClassId) return false;
        if (effectiveGradeLevelId && student.gradeLevelId !== effectiveGradeLevelId) return false;
        return true;
      });
    if (dto.studentIds?.length && students.length !== dto.studentIds.length) {
      throw new BadRequestException(
        'One or more selected students have no active enrollment in the selected academic year or scope',
      );
    }
    if (!students.length) {
      throw new BadRequestException('No students found for generation scope');
    }
    if (dto.paymentOptionId && !structure.academicYearId) {
      throw new BadRequestException('Payment plans require a fee structure academic year');
    }
    const issueDate = dto.issueDate ? new Date(dto.issueDate) : this.startOfDay(new Date());
    if (dto.dueDate) {
      const dueDate = this.startOfDay(new Date(dto.dueDate));
      const invalidTermDueDate = termRows.some((term) => dueDate < this.startOfDay(term.startDate));
      if (dueDate < issueDate || invalidTermDueDate) {
        throw new BadRequestException('Due date must be on or after the invoice issue date');
      }
    }
    const amount = this.decimalToNumber(structure.amount);
    const termTargets = termRows.length ? termRows : [null];
    const expectedByKey = new Map<string, InvoiceGenerationExpectation>();
    for (const student of students) {
      for (const term of termTargets) {
        const generationKey = this.buildGenerationKey({
          schoolId: scopedSchoolId,
          structureId: structure.id,
          academicYearId: structure.academicYearId,
          studentId: student.id,
          termId: term?.id ?? null,
        });
        expectedByKey.set(generationKey, {
          generationKey,
          studentId: student.id,
          academicYearId: structure.academicYearId,
          structureId: structure.id,
          termId: term?.id ?? null,
          totalAmount: amount,
        });
      }
    }
    const expectedCount = expectedByKey.size;
    const generationKeys = [...expectedByKey.keys()];
    const requestedCompatibilityByKey = new Map<string, InvoiceGenerationCompatibilityContext>();
    const initialPaymentResolution = await this.paymentPlanService.resolveGenerationOptions(
      this.prisma,
      scopedSchoolId,
      structure.academicYearId,
      students,
      dto.paymentOptionId,
    );
    const initialCurrency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    for (const student of students) {
      const paymentPlan = initialPaymentResolution.byStudentId.get(student.id) || null;
      for (const term of termTargets) {
        const generationKey = this.buildGenerationKey({
          schoolId: scopedSchoolId,
          structureId: structure.id,
          academicYearId: structure.academicYearId,
          studentId: student.id,
          termId: term?.id ?? null,
        });
        this.setRequestedCompatibilityContext(requestedCompatibilityByKey, generationKey, {
          applySiblingDiscounts: dto.applySiblingDiscounts !== false,
          currency: initialCurrency,
          paymentPlan,
          paymentScheduleSnapshot: paymentPlan?.snapshot || null,
          effectiveIssueDate: term ? this.startOfDay(term.startDate) : issueDate,
          effectiveDueDate: this.resolveInvoiceDueDate(
            paymentPlan,
            term,
            issueDate,
            dto.dueDate ? this.startOfDay(new Date(dto.dueDate)) : null,
          ),
          explicitIssueDate: dto.issueDate ? this.dateOnly(issueDate) : null,
          explicitDueDate: dto.dueDate ? this.dateOnly(new Date(dto.dueDate)) : null,
          expectedInstallmentCount: this.resolveExpectedInstallmentCount(
            paymentPlan,
            structure.installments,
          ),
          expectedInstallmentDueDates: this.resolveExpectedInstallmentDueDates(
            paymentPlan,
            term ? this.startOfDay(term.startDate) : issueDate,
            this.resolveInvoiceDueDate(
              paymentPlan,
              term,
              issueDate,
              dto.dueDate ? this.startOfDay(new Date(dto.dueDate)) : null,
            ),
            this.resolveExpectedInstallmentCount(paymentPlan, structure.installments),
          ),
        });
      }
    }

    for (let attempt = 0; attempt < MAX_INVOICE_GENERATION_ATTEMPTS; attempt += 1) {
      let created = 0;
      let existing = 0;
      try {
        await this.prisma.$transaction(async (tx) => {
          const txStructure = await tx.feeStructures.findFirst({
            where: { id: structure.id, schoolId: scopedSchoolId, isActive: true },
          });
          if (
            !txStructure ||
            txStructure.academicYearId !== structure.academicYearId ||
            this.decimalToNumber(txStructure.amount) !== amount
          ) {
            throw new ConflictException(
              'Fee structure changed while invoices were being generated',
            );
          }
          const txCandidateStudents = await tx.students.findMany({
            where: {
              ...StudentCurrentPlacementService.billingEligibleStudentWhere(scopedSchoolId),
              id: { in: students.map((student) => student.id) },
            },
            select: { id: true },
          });
          const txPlacements = await this.currentPlacementService.getForStudentsInAcademicYear(
            txCandidateStudents.map((student) => student.id),
            scopedSchoolId,
            structure.academicYearId,
            tx,
          );
          const txStudents = txCandidateStudents
            .map((student) => {
              const placement = txPlacements.get(student.id);
              return placement ? { ...student, ...placement } : null;
            })
            .filter((student): student is NonNullable<typeof student> => {
              if (!student) return false;
              if (effectiveClassId && student.classId !== effectiveClassId) return false;
              if (effectiveGradeLevelId && student.gradeLevelId !== effectiveGradeLevelId)
                return false;
              return true;
            });
          if (txStudents.length !== students.length) {
            throw new ConflictException(
              'Student academic placement changed while invoices were being generated',
            );
          }
          const paymentResolution = await this.paymentPlanService.resolveGenerationOptions(
            tx,
            scopedSchoolId,
            structure.academicYearId,
            txStudents,
            dto.paymentOptionId,
          );
          const hasScheduledPlan = [...paymentResolution.byStudentId.values()].some((plan) =>
            Boolean(plan && !plan.isFullPayment),
          );
          if (hasScheduledPlan && termRows.length > 1) {
            throw new BadRequestException(
              'Installment payment plans cannot be combined with per-term invoice generation',
            );
          }
          const invoiceCurrency = await resolveSchoolCurrency(tx, scopedSchoolId);
          for (const student of txStudents) {
            const paymentPlan = paymentResolution.byStudentId.get(student.id) || null;
            for (const term of termTargets) {
              const generationKey = this.buildGenerationKey({
                schoolId: scopedSchoolId,
                structureId: structure.id,
                academicYearId: structure.academicYearId,
                studentId: student.id,
                termId: term?.id ?? null,
              });
              const effectiveIssueDate = term ? this.startOfDay(term.startDate) : issueDate;
              const scheduledDueDates = paymentPlan?.dueDates || [];
              const scheduledDueDate = scheduledDueDates[scheduledDueDates.length - 1];
              const requestedDueDate = dto.dueDate ? this.startOfDay(new Date(dto.dueDate)) : null;
              if (
                paymentPlan &&
                !paymentPlan.isFullPayment &&
                requestedDueDate &&
                scheduledDueDate &&
                this.startOfDay(scheduledDueDate).getTime() !== requestedDueDate.getTime()
              ) {
                throw new BadRequestException(
                  'The invoice due date must match the active payment plan schedule',
                );
              }
              if (
                paymentPlan &&
                !paymentPlan.isFullPayment &&
                scheduledDueDate &&
                this.startOfDay(scheduledDueDate) < effectiveIssueDate
              ) {
                throw new BadRequestException(
                  'Payment plan due dates must be on or after the invoice issue date',
                );
              }
              const effectiveDueDate =
                paymentPlan && !paymentPlan.isFullPayment && scheduledDueDate
                  ? this.startOfDay(scheduledDueDate)
                  : requestedDueDate ||
                    (term ? this.startOfDay(term.endDate) : this.addDays(issueDate, 14));
              const installmentCount = paymentPlan
                ? paymentPlan.isFullPayment
                  ? 0
                  : paymentPlan.dueDates.length
                : Math.max(1, structure.installments || 1);
              const expectedInstallmentDueDates = paymentPlan
                ? paymentPlan.isFullPayment
                  ? []
                  : paymentPlan.dueDates.map((date) => this.dateOnly(date))
                : this.buildLegacyInstallmentDueDates(
                    effectiveIssueDate,
                    effectiveDueDate,
                    installmentCount,
                  );
              this.setRequestedCompatibilityContext(requestedCompatibilityByKey, generationKey, {
                applySiblingDiscounts: dto.applySiblingDiscounts !== false,
                currency: invoiceCurrency,
                paymentPlan,
                paymentScheduleSnapshot: paymentPlan?.snapshot || null,
                effectiveIssueDate,
                effectiveDueDate,
                explicitIssueDate: dto.issueDate ? this.dateOnly(issueDate) : null,
                explicitDueDate: dto.dueDate ? this.dateOnly(requestedDueDate as Date) : null,
                expectedInstallmentCount: installmentCount,
                expectedInstallmentDueDates,
              });
              const alreadyGenerated = await tx.feeInvoices.findFirst({
                where: { schoolId: scopedSchoolId, generationKey },
                select: {
                  id: true,
                  generationKey: true,
                  studentId: true,
                  academicYearId: true,
                  termId: true,
                  structureId: true,
                  totalAmount: true,
                  financialIdentitySnapshot: true,
                  currency: true,
                  paymentPolicyId: true,
                  paymentOptionId: true,
                  paymentScheduleSnapshot: true,
                  issueDate: true,
                  dueDate: true,
                  installments: {
                    select: { sequenceNo: true, amount: true, dueDate: true },
                    orderBy: { sequenceNo: 'asc' },
                  },
                  adjustments: {
                    select: { type: true, amount: true, reason: true, auditMeta: true },
                  },
                },
              });
              if (alreadyGenerated) {
                this.assertInvoiceGenerationCompatibility(
                  alreadyGenerated,
                  expectedByKey.get(generationKey),
                  requestedCompatibilityByKey.get(generationKey),
                );
                existing += 1;
                continue;
              }
              const invoiceNumber = await this.generateInvoiceNumber(tx, scopedSchoolId);

              // Evaluate Sibling Discount Policy if enabled
              let siblingEval: any = null;
              if (dto.applySiblingDiscounts !== false && this.siblingPolicyService) {
                siblingEval = await this.siblingPolicyService.evaluateStudentSiblingDiscount({
                  schoolId: scopedSchoolId,
                  studentId: student.id,
                  feeType: structure.feeType,
                  grossAmount: amount,
                  academicYearId: structure.academicYearId,
                  tx,
                });
              }

              const hasSiblingDiscount = Boolean(
                siblingEval?.isEligible && siblingEval.discountAmount > 0,
              );
              const discountAmount = hasSiblingDiscount ? siblingEval.discountAmount : 0;
              const netBalance = this.toMoney(Math.max(0, amount - discountAmount));
              const installmentRows = this.buildInstallmentPlanRows(
                netBalance,
                paymentPlan,
                effectiveIssueDate,
                effectiveDueDate,
                installmentCount,
              );
              const financialIdentitySnapshot = this.buildFinancialIdentitySnapshot({
                schoolId: scopedSchoolId,
                studentId: student.id,
                structureId: structure.id,
                academicYearId: structure.academicYearId,
                termId: term?.id ?? null,
                generationKey,
                currency: invoiceCurrency,
                grossAmount: amount,
                netAmount: netBalance,
                applySiblingDiscounts: dto.applySiblingDiscounts !== false,
                siblingEvaluation: siblingEval,
                paymentPlan,
                paymentScheduleSnapshot: paymentPlan?.snapshot || null,
                effectiveIssueDate,
                effectiveDueDate,
                explicitIssueDate: dto.issueDate ? this.dateOnly(issueDate) : null,
                explicitDueDate: dto.dueDate ? this.dateOnly(requestedDueDate as Date) : null,
                installments: installmentRows,
              });

              const invoice = await tx.feeInvoices.create({
                data: {
                  schoolId: scopedSchoolId,
                  studentId: student.id,
                  academicYearId: structure.academicYearId,
                  termId: term?.id || null,
                  structureId: structure.id,
                  paymentPolicyId: paymentPlan?.policyId || null,
                  paymentOptionId: paymentPlan?.optionId || null,
                  paymentScheduleSnapshot: paymentPlan?.snapshot || undefined,
                  financialIdentitySnapshot: financialIdentitySnapshot as Prisma.InputJsonValue,
                  invoiceNumber,
                  generationKey,
                  currency: invoiceCurrency,
                  title: term ? `${structure.title} - ${term.name}` : structure.title,
                  totalAmount: this.toDecimal(amount),
                  paidAmount: this.toDecimal(0),
                  balanceAmount: this.toDecimal(netBalance),
                  status: netBalance === 0 ? FeeInvoiceStatus.Paid : FeeInvoiceStatus.Open,
                  issueDate: effectiveIssueDate,
                  dueDate: effectiveDueDate,
                  createdBy: user?.id,
                },
              });
              await this.tryCreateInvoiceLedgerJournal(tx, {
                invoice,
                structure,
                user,
                schoolId: scopedSchoolId,
              });

              // Post Sibling Discount Credit Adjustment if applicable
              if (hasSiblingDiscount) {
                const adjustment = await tx.feeAdjustments.create({
                  data: {
                    schoolId: scopedSchoolId,
                    invoiceId: invoice.id,
                    studentId: student.id,
                    type: 'Credit',
                    amount: this.toDecimal(discountAmount),
                    currency: invoice.currency,
                    reason: `SIBLING_DISCOUNT - ${siblingEval.discountPercent}% (Child #${siblingEval.siblingRank})`,
                    effectiveDate: invoice.issueDate,
                    createdBy: user?.id,
                    auditMeta: {
                      action: 'SIBLING_DISCOUNT_APPLIED',
                      siblingRank: siblingEval.siblingRank,
                      discountPercent: siblingEval.discountPercent,
                      familyParentId: siblingEval.familyParentId,
                      siblingStudentIds: siblingEval.siblingStudentIds,
                      grossAmount: siblingEval.grossAmount,
                      discountAmount: siblingEval.discountAmount,
                      appliedToInvoiceAmount: discountAmount,
                      appliedToInstallmentsAmount: discountAmount,
                      excessCreditAmount: 0,
                      netAmount: siblingEval.netAmount,
                      appliedAt: new Date().toISOString(),
                      byUserId: user?.id || null,
                    },
                  },
                });
                await this.tryCreateAdjustmentLedgerJournal(tx, {
                  adjustment,
                  invoice,
                  user,
                  schoolId: scopedSchoolId,
                });
                // The original gross is snapshotted and journaled above; the
                // invoice projection must reflect the separate discount event.
                await tx.feeInvoices.updateMany({
                  where: { id: invoice.id, schoolId: scopedSchoolId },
                  data: { totalAmount: this.toDecimal(netBalance) },
                });
              }

              if (paymentPlan?.isFullPayment) {
                created += 1;
                continue;
              }
              for (const installmentRow of installmentRows) {
                await tx.feeInstallments.create({
                  data: {
                    schoolId: scopedSchoolId,
                    invoiceId: invoice.id,
                    sequenceNo: installmentRow.sequenceNo,
                    amount: this.toDecimal(installmentRow.amount),
                    paidAmount: this.toDecimal(0),
                    balance: this.toDecimal(installmentRow.amount),
                    dueDate: new Date(`${installmentRow.dueDate}T00:00:00.000Z`),
                    status:
                      netBalance === 0 ? FeeInstallmentStatus.Paid : FeeInstallmentStatus.Open,
                  },
                });
              }
              created += 1;
            }
          }
        });

        const persistedRows = await this.findAndValidateGeneratedInvoices(
          scopedSchoolId,
          generationKeys,
          expectedByKey,
          requestedCompatibilityByKey,
        );
        if (persistedRows.length === expectedCount) {
          return finishGeneration({ generated: created, existing, structureId: structure.id });
        }
        if (attempt === MAX_INVOICE_GENERATION_ATTEMPTS - 1) {
          throw new ConflictException(
            `Invoice generation committed an incomplete obligation set (${persistedRows.length}/${expectedCount})`,
          );
        }
      } catch (error) {
        if (!this.isUniqueConflict(error)) throw error;

        const persistedRows = await this.findAndValidateGeneratedInvoices(
          scopedSchoolId,
          generationKeys,
          expectedByKey,
          requestedCompatibilityByKey,
        );
        if (persistedRows.length === expectedCount) {
          return finishGeneration({ generated: 0, existing: expectedCount, structureId: structure.id });
        }
        if (attempt === MAX_INVOICE_GENERATION_ATTEMPTS - 1) {
          throw new ConflictException(
            `Invoice generation conflicted before all obligations were persisted (${persistedRows.length}/${expectedCount}); retry the request`,
          );
        }
      }
    }
    throw new ConflictException(
      'Invoice generation could not be completed safely; retry the request',
    );
  }
  async listInvoices(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const where: Prisma.FeeInvoicesWhereInput = {
      schoolId: scopedSchoolId,
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            issueDate: {
              ...(query.dateFrom ? { gte: this.startOfDay(new Date(query.dateFrom)) } : {}),
              ...(query.dateTo ? { lte: this.endOfDay(new Date(query.dateTo)) } : {}),
            },
          }
        : {}),
    };

    const normalizedSearch = query.search?.trim();
    if (normalizedSearch) {
      const studentIds = await this.findStudentIdsForInvoiceSearch(
        scopedSchoolId,
        normalizedSearch,
      );
      const searchConditions: Prisma.FeeInvoicesWhereInput[] = [
        { invoiceNumber: { contains: normalizedSearch, mode: 'insensitive' } },
        { title: { contains: normalizedSearch, mode: 'insensitive' } },
      ];
      if (studentIds.length) {
        searchConditions.push({ studentId: { in: studentIds } });
      }
      if (this.isUuid(normalizedSearch)) {
        searchConditions.push({ studentId: normalizedSearch });
      }
      const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
      where.AND = [...existingAnd, { OR: searchConditions }];
    }

    const [total, rows] = await Promise.all([
      this.prisma.feeInvoices.count({ where }),
      this.prisma.feeInvoices.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { issueDate: 'desc' },
        include: {
          term: {
            select: { id: true, name: true, nameAr: true, startDate: true, endDate: true },
          },
          installments: true,
          adjustments: true,
          payments: { orderBy: { paymentDate: 'desc' } },
        },
      }),
    ]);
    const invoiceStudentIds = rows.map((invoice) => invoice.studentId);
    const [studentNameMap, studentIdentityMap] = await Promise.all([
      this.getStudentNameMap(invoiceStudentIds, scopedSchoolId),
      this.getStudentIdentityMap(invoiceStudentIds, scopedSchoolId),
    ]);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const data = rows.map((invoice) =>
      this.toInvoiceReadModel(invoice, studentNameMap.get(invoice.studentId), currency, studentIdentityMap.get(invoice.studentId)),
    );
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data,
    };
  }
  async getInvoice(id, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const invoice = await this.prisma.feeInvoices.findFirst({
      where: { id, schoolId: scopedSchoolId },
      include: {
        term: {
          select: { id: true, name: true, nameAr: true, startDate: true, endDate: true },
        },
        installments: { orderBy: { sequenceNo: 'asc' } },
        adjustments: { orderBy: { createdAt: 'desc' } },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: { allocations: true },
        },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    const [studentNameMap, studentIdentityMap] = await Promise.all([
      this.getStudentNameMap([invoice.studentId], scopedSchoolId),
      this.getStudentIdentityMap([invoice.studentId], scopedSchoolId),
    ]);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    return this.toInvoiceReadModel(invoice, studentNameMap.get(invoice.studentId), currency, studentIdentityMap.get(invoice.studentId));
  }
  async lockInvoice(id, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const invoice = await this.requireInvoiceById(id, scopedSchoolId);
    if (invoice.isVoided) {
      throw new BadRequestException('Voided invoice cannot be locked/unlocked');
    }
    if (invoice.isLocked) {
      return { id: invoice.id, isLocked: true };
    }
    return this.prisma.feeInvoices.update({
      where: { id },
      data: {
        isLocked: true,
        lockedAt: new Date(),
        lockedBy: user?.id,
        reopenedReason: dto.reason || invoice.reopenedReason,
      },
    });
  }
  async unlockInvoice(id, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const invoice = await this.requireInvoiceById(id, scopedSchoolId);
    if (invoice.isVoided) {
      throw new BadRequestException('Voided invoice cannot be unlocked');
    }
    return this.prisma.feeInvoices.update({
      where: { id },
      data: {
        isLocked: false,
        lockedAt: null,
        lockedBy: null,
        reopenedReason: dto.reason || invoice.reopenedReason,
      },
    });
  }
  async cancelInvoice(id, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${id}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const invoice = await tx.feeInvoices.findFirst({ where: { id, schoolId: scopedSchoolId } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.isVoided) {
        return { id: invoice.id, isVoided: true };
      }
      if (this.decimalToNumber(invoice.paidAmount) > 0) {
        throw new BadRequestException('Paid/partial invoice cannot be cancelled');
      }
      const updated = await tx.feeInvoices.update({
        where: { id },
        data: {
          isVoided: true,
          isClosed: true,
          isLocked: true,
          voidedAt: new Date(),
          voidedBy: user?.id,
          voidReason: dto.reason || 'Cancelled by operator',
        },
      });
      await this.tryReverseInvoiceLedgerJournal(tx, {
        invoice: updated,
        user,
        schoolId: scopedSchoolId,
        sourceEventType: 'CANCELLED',
        reason: dto.reason || 'Cancelled by operator',
      });
      return updated;
    });
  }
  async reopenInvoice(id, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${id}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const invoice = await tx.feeInvoices.findFirst({ where: { id, schoolId: scopedSchoolId } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (!invoice.isVoided) {
        throw new BadRequestException('Only cancelled/voided invoice can be reopened');
      }
      await tx.feeInvoices.update({
        where: { id },
        data: {
          isVoided: false,
          isClosed: false,
          isLocked: false,
          voidedAt: null,
          voidedBy: null,
          reopenedAt: new Date(),
          reopenedBy: user?.id,
          reopenedReason: dto.reason || 'Reopened by operator',
        },
      });
      if (invoice.isVoided) {
        await this.tryReverseInvoiceLedgerJournal(tx, {
          invoice,
          user,
          schoolId: scopedSchoolId,
          sourceEventType: 'REOPENED',
          reason: dto.reason || 'Reopened by operator',
        });
      }
      await this.recomputeInvoiceState(tx, id, scopedSchoolId);
      return tx.feeInvoices.findFirst({ where: { id, schoolId: scopedSchoolId } });
    });
  }
  async waiveInvoiceBalance(id, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    await this.assertDateNotClosed(win.dateOnly, scopedSchoolId, null, user?.id);
    return this.prisma.$transaction(async (tx) => {
      await this.lockInvoiceRow(tx, id, scopedSchoolId);
      const invoice = await tx.feeInvoices.findFirst({ where: { id, schoolId: scopedSchoolId } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.isVoided || invoice.isLocked) {
        throw new BadRequestException('لا يمكن إعفاء فاتورة ملغاة أو مقفلة');
      }
      const waiveAmount = this.toMoney(dto.amount);
      if (!(waiveAmount > 0)) throw new BadRequestException('مبلغ الإعفاء يجب أن يكون أكبر من صفر');
      const invoiceBalance = this.decimalToNumber(invoice.balanceAmount);
      if (waiveAmount > invoiceBalance) {
        throw new BadRequestException('مبلغ الإعفاء أكبر من رصيد الفاتورة المستحق');
      }
      const effectiveDate = win.dateOnly;
      const appliedToInstallments = await this.distributeAdjustmentToInstallments(
        tx, invoice, 'Credit', waiveAmount, effectiveDate, scopedSchoolId,
      );
      const adjustment = await tx.feeAdjustments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: id,
          studentId: invoice.studentId,
          type: 'Credit',
          amount: this.toDecimal(waiveAmount),
          currency,
          reason: dto.reason,
          effectiveDate,
          createdBy: user?.id,
          auditMeta: {
            action: 'INVOICE_WAIVE',
            reason: dto.reason,
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            at: new Date().toISOString(),
            appliedToInvoiceAmount: waiveAmount,
            appliedToInstallmentsAmount: appliedToInstallments,
            excessCreditAmount: 0,
          },
        },
      });
      await this.tryCreateAdjustmentLedgerJournal(tx, {
        adjustment,
        invoice,
        user,
        schoolId: scopedSchoolId,
      });
      await this.recomputeInvoiceState(tx, id, scopedSchoolId);
      return { ...adjustment, currency, appliedToInstallmentsAmount: appliedToInstallments };
    });
  }
  async regenerateInstallments(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: dto.invoiceId, schoolId: scopedSchoolId },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      this.ensureInvoiceWritable(invoice);
      const pendingInstallments = await tx.feeInstallments.findMany({
        where: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          status: { in: [FeeInstallmentStatus.Open, FeeInstallmentStatus.Overdue] },
          paidAmount: { equals: this.toDecimal(0) },
        },
      });
      if (!pendingInstallments.length) {
        throw new BadRequestException('No pending unpaid installments available for regeneration');
      }
      const unpaidBalance = this.toMoney(
        pendingInstallments.reduce((sum, item) => sum + this.decimalToNumber(item.balance), 0),
      );
      await tx.feeInstallments.deleteMany({
        where: { id: { in: pendingInstallments.map((item) => item.id) } },
      });
      const maxSequence = await tx.feeInstallments.aggregate({
        where: { schoolId: scopedSchoolId, invoiceId: dto.invoiceId },
        _max: { sequenceNo: true },
      });
      const sequenceStart = (maxSequence._max.sequenceNo || 0) + 1;
      const firstDueDate = dto.firstDueDate
        ? this.startOfDay(new Date(dto.firstDueDate))
        : this.startOfDay(new Date());
      const intervalDays = dto.intervalDays || 30;
      const baseAmount = Number((unpaidBalance / dto.installmentsCount).toFixed(2));
      let remaining = unpaidBalance;
      const createdIds: string[] = [];
      for (let index = 0; index < dto.installmentsCount; index += 1) {
        const amount =
          index === dto.installmentsCount - 1 ? Number(remaining.toFixed(2)) : baseAmount;
        remaining -= amount;
        const dueDate = this.addDays(firstDueDate, intervalDays * index);
        const created = await tx.feeInstallments.create({
          data: {
            schoolId: scopedSchoolId,
            invoiceId: dto.invoiceId,
            sequenceNo: sequenceStart + index,
            amount: this.toDecimal(amount),
            paidAmount: this.toDecimal(0),
            balance: this.toDecimal(amount),
            dueDate,
            status:
              this.startOfDay(new Date()) > dueDate
                ? FeeInstallmentStatus.Overdue
                : FeeInstallmentStatus.Open,
          },
        });
        createdIds.push(created.id);
      }
      await this.recomputeInvoiceState(tx, dto.invoiceId, scopedSchoolId);
      return {
        invoiceId: dto.invoiceId,
        regeneratedInstallments: createdIds.length,
        unpaidBalance,
      };
    });
  }
  async moveInstallmentDueDate(installmentId, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    return this.prisma.$transaction(async (tx) => {
      const installment = await tx.feeInstallments.findFirst({
        where: { id: installmentId, schoolId: scopedSchoolId },
        include: { invoice: true },
      });
      if (!installment) throw new NotFoundException('Installment not found');
      this.ensureInstallmentPending(installment);
      this.ensureInvoiceWritable(installment.invoice);
      const dueDate = this.startOfDay(new Date(dto.dueDate));
      const updated = await tx.feeInstallments.update({
        where: { id: installmentId },
        data: {
          dueDate,
          status:
            this.startOfDay(new Date()) > dueDate
              ? FeeInstallmentStatus.Overdue
              : FeeInstallmentStatus.Open,
        },
      });
      await this.recomputeInvoiceState(tx, installment.invoiceId, scopedSchoolId);
      return updated;
    });
  }
  async splitInstallment(installmentId, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    return this.prisma.$transaction(async (tx) => {
      const installment = await tx.feeInstallments.findFirst({
        where: { id: installmentId, schoolId: scopedSchoolId },
        include: { invoice: true },
      });
      if (!installment) throw new NotFoundException('Installment not found');
      this.ensureInstallmentPending(installment);
      this.ensureInvoiceWritable(installment.invoice);
      const currentBalance = this.decimalToNumber(installment.balance);
      const splitAmount = this.toMoney(dto.amount);
      if (splitAmount >= currentBalance) {
        throw new BadRequestException(
          'Split amount must be lower than pending installment balance',
        );
      }
      const secondAmount = this.toMoney(currentBalance - splitAmount);
      const maxSequence = await tx.feeInstallments.aggregate({
        where: { schoolId: scopedSchoolId, invoiceId: installment.invoiceId },
        _max: { sequenceNo: true },
      });
      await tx.feeInstallments.update({
        where: { id: installmentId },
        data: {
          amount: this.toDecimal(splitAmount),
          balance: this.toDecimal(splitAmount),
          status: installment.status,
        },
      });
      const second = await tx.feeInstallments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: installment.invoiceId,
          sequenceNo: (maxSequence._max.sequenceNo || 0) + 1,
          amount: this.toDecimal(secondAmount),
          paidAmount: this.toDecimal(0),
          balance: this.toDecimal(secondAmount),
          dueDate: dto.secondDueDate
            ? this.startOfDay(new Date(dto.secondDueDate))
            : installment.dueDate,
          status: installment.status,
        },
      });
      await this.recomputeInvoiceState(tx, installment.invoiceId, scopedSchoolId);
      return {
        invoiceId: installment.invoiceId,
        primaryInstallmentId: installmentId,
        splitIntoId: second.id,
      };
    });
  }
  async mergeInstallments(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    if (dto.installmentIds.length < 2) {
      throw new BadRequestException('At least two installments are required for merge');
    }
    return this.prisma.$transaction(async (tx) => {
      const installments = await tx.feeInstallments.findMany({
        where: {
          id: { in: dto.installmentIds },
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
        },
        include: { invoice: true },
      });
      if (installments.length !== dto.installmentIds.length) {
        throw new BadRequestException('Some installments were not found for merge request');
      }
      this.ensureInvoiceWritable(installments[0].invoice);
      installments.forEach((item) => this.ensureInstallmentPending(item));
      const totalBalance = this.toMoney(
        installments.reduce((sum, item) => sum + this.decimalToNumber(item.balance), 0),
      );
      await tx.feeInstallments.deleteMany({ where: { id: { in: dto.installmentIds } } });
      const maxSequence = await tx.feeInstallments.aggregate({
        where: { schoolId: scopedSchoolId, invoiceId: dto.invoiceId },
        _max: { sequenceNo: true },
      });
      const merged = await tx.feeInstallments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          sequenceNo: (maxSequence._max.sequenceNo || 0) + 1,
          amount: this.toDecimal(totalBalance),
          paidAmount: this.toDecimal(0),
          balance: this.toDecimal(totalBalance),
          dueDate: dto.mergedDueDate
            ? this.startOfDay(new Date(dto.mergedDueDate))
            : installments.map((item) => item.dueDate).sort((a, b) => a.getTime() - b.getTime())[0],
          status: FeeInstallmentStatus.Open,
        },
      });
      await this.recomputeInvoiceState(tx, dto.invoiceId, scopedSchoolId);
      return { invoiceId: dto.invoiceId, mergedInstallmentId: merged.id };
    });
  }
  async postPayment(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    const amount = this.toMoney(dto.amount);
    if (!(amount > 0)) throw new BadRequestException('مبلغ الدفعة يجب أن يكون أكبر من صفر');
    const normalizedAllocations = dto.allocations?.length
      ? this.normalizeAllocations(dto.allocations)
      : [];
    const requestHash = this.hashText(
      JSON.stringify({
        invoiceId: dto.invoiceId,
        studentId: dto.studentId,
        amount,
        method: dto.method,
        referenceNo: dto.referenceNo?.trim() || null,
        allocations: normalizedAllocations
          .map((a) => `${a.installmentId}:${a.amount}`)
          .sort(),
      }),
    );
    return this.prisma.$transaction(async (tx) => {
      // Serialize retries of the same idempotency key, then the invoice.
      if (typeof tx.$executeRaw === 'function') {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fee-payment-idem:${scopedSchoolId}:${dto.idempotencyKey}`}, 0))`;
      }
      const existing = await tx.feePayments.findFirst({
        where: { schoolId: scopedSchoolId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        const meta =
          existing.auditMeta && typeof existing.auditMeta === 'object'
            ? (existing.auditMeta as any)
            : {};
        const samePayload = meta.requestHash
          ? meta.requestHash === requestHash
          : existing.invoiceId === dto.invoiceId &&
            existing.studentId === dto.studentId &&
            this.decimalToNumber(existing.amount) === amount &&
            existing.method === dto.method &&
            (existing.referenceNo || null) === (dto.referenceNo?.trim() || null);
        if (!samePayload) {
          throw new ConflictException(
            'مفتاح عدم التكرار مستخدم لدفعة مختلفة؛ لم تُسجل دفعة جديدة',
          );
        }
        return { ...existing, currency: existing.currency || currency, idempotentReplay: true };
      }
      await this.assertDateNotClosed(win.dateOnly, scopedSchoolId, tx, user?.id);
      await this.lockInvoiceRow(tx, dto.invoiceId, scopedSchoolId);
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: dto.invoiceId, studentId: dto.studentId, schoolId: scopedSchoolId },
      });
      if (!invoice) throw new NotFoundException('Invoice not found for selected student');
      this.ensureInvoiceWritable(invoice);
      const currentBalance = this.decimalToNumber(invoice.balanceAmount);
      if (amount > currentBalance) {
        throw new BadRequestException('مبلغ الدفعة أكبر من رصيد الفاتورة المستحق');
      }
      await this.ensureNoDuplicatePayment(scopedSchoolId, dto, user, tx);
      const receiptNumber = await this.generateReceiptNumber(tx, scopedSchoolId);
      const payment = await tx.feePayments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          studentId: dto.studentId,
          paymentDate: new Date(),
          receiptNumber,
          amount: this.toDecimal(amount),
          currency,
          method: dto.method,
          referenceNo: dto.referenceNo?.trim() || null,
          note: dto.note,
          idempotencyKey: dto.idempotencyKey,
          receivedByUserId: user?.id,
          auditMeta: {
            action: 'PAYMENT_POSTED',
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            referenceNo: dto.referenceNo || null,
            idempotencyKey: dto.idempotencyKey,
            requestHash,
            note: dto.note || null,
            postedAt: new Date().toISOString(),
          },
        },
      });
      await this.tryCreatePaymentLedgerJournal(tx, {
        payment,
        invoice,
        user,
        schoolId: scopedSchoolId,
        sourceEventType: 'RECEIVED',
      });
      await this.applyPaymentAllocations(
        tx,
        invoice.id,
        payment.id,
        amount,
        normalizedAllocations,
        scopedSchoolId,
      );
      await this.recomputeInvoiceState(tx, invoice.id, scopedSchoolId);
      await this.snapshotPaymentReceipt(tx, payment.id, invoice.id, scopedSchoolId);
      const saved = await tx.feePayments.findFirst({ where: { id: payment.id } });
      return { ...(saved || payment), currency };
    });
  }
  async getReceipt(paymentId, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const payment = await this.prisma.feePayments.findFirst({
      where: { id: paymentId, schoolId: scopedSchoolId },
      include: {
        invoice: { include: { adjustments: true } },
        allocations: {
          include: { installment: true },
          orderBy: { installment: { sequenceNo: 'asc' } },
        },
        reversals: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!payment) throw new NotFoundException('الإيصال غير موجود');
    const [studentNameMap, identityMap, school] = await Promise.all([
      this.getStudentNameMap([payment.studentId], scopedSchoolId),
      this.getStudentIdentityMap([payment.studentId], scopedSchoolId),
      this.prisma.schools.findFirst({
        where: { id: scopedSchoolId },
        select: { name: true, nameAr: true, logo: true, phone: true, address: true },
      }),
    ]);
    const identity = identityMap.get(payment.studentId);
    const amount = this.decimalToNumber(payment.amount);
    const reversedAmount = this.decimalToNumber(payment.reversedAmount);
    const netAmount = this.toMoney(amount - reversedAmount);
    const reversalStatus =
      reversedAmount <= 0
        ? 'NONE'
        : netAmount <= 0
          ? 'FULLY_REVERSED'
          : 'PARTIALLY_REVERSED';
    const reversalStatusAr =
      reversalStatus === 'FULLY_REVERSED'
        ? 'معكوسة بالكامل — هذا الإيصال لم يعد ساريًا'
        : reversalStatus === 'PARTIALLY_REVERSED'
          ? `معكوسة جزئيًا بمبلغ ${reversedAmount.toFixed(2)} — الصافي الساري ${netAmount.toFixed(2)}`
          : 'سارية';
    // Balance right after this payment: the stored snapshot. Legacy
    // payments without a snapshot are reconstructed from events recorded
    // up to the payment, never from today's balance.
    let balanceAfter = payment.invoiceBalanceAfterAmount;
    let paidAfter = payment.invoicePaidAfterAmount;
    let totalAfter = payment.invoiceTotalAfterAmount;
    let snapshotSource = 'snapshot';
    if (balanceAfter === null || balanceAfter === undefined) {
      snapshotSource = 'reconstructed';
      const [priorPayments, priorReversals] = await Promise.all([
        this.prisma.feePayments.findMany({
          where: {
            schoolId: scopedSchoolId,
            invoiceId: payment.invoiceId,
            createdAt: { lte: payment.createdAt },
          },
          select: { id: true, amount: true, createdAt: true },
        }),
        this.prisma.feePaymentReversals.findMany({
          where: {
            schoolId: scopedSchoolId,
            invoiceId: payment.invoiceId,
            createdAt: { lte: payment.createdAt },
          },
          select: { amount: true },
        }),
      ]);
      const gross = originalInvoiceAmount(payment.invoice);
      const adjustmentsUntil = (payment.invoice.adjustments || []).filter(
        (a: any) => new Date(a.createdAt).getTime() <= new Date(payment.createdAt).getTime(),
      );
      const applied = (a: any) => {
        const meta = a.auditMeta && typeof a.auditMeta === 'object' ? a.auditMeta : null;
        return typeof meta?.appliedToInvoiceAmount === 'number'
          ? meta.appliedToInvoiceAmount
          : this.decimalToNumber(a.amount);
      };
      const total = gross
        .plus(adjustmentsUntil.filter((a: any) => a.type === 'Debit').reduce((sum: any, a: any) => sum.plus(a.amount), new Prisma.Decimal(0)))
        .minus(adjustmentsUntil.filter((a: any) => a.type === 'Credit').reduce((sum: any, a: any) => sum.plus(applied(a)), new Prisma.Decimal(0)));
      const paid = priorPayments
        .reduce((sum: any, row: any) => sum.plus(row.amount), new Prisma.Decimal(0))
        .minus(priorReversals.reduce((sum: any, row: any) => sum.plus(row.amount), new Prisma.Decimal(0)));
      totalAfter = total;
      paidAfter = paid;
      balanceAfter = total.minus(paid).lt(0) ? new Prisma.Decimal(0) : total.minus(paid);
    }
    return {
      schoolName: school?.nameAr || school?.name || null,
      schoolNameEn: school?.name || null,
      schoolLogo: school?.logo || null,
      schoolPhone: school?.phone || null,
      schoolAddress: school?.address || null,
      studentCode: identity?.studentCode || null,
      studentNameAr: identity?.studentNameAr || null,
      invoiceTitle: payment.invoice.title,
      // وقت الدفع (snapshot) — these never change on reprint.
      invoiceTotalAmount: this.decimalToNumber(totalAfter),
      invoicePaidAmount: this.decimalToNumber(paidAfter),
      invoiceBalanceAfter: this.decimalToNumber(balanceAfter),
      balanceAfterLabelAr: 'الرصيد المتبقي بعد هذه الدفعة وقت تسجيلها',
      snapshotSource,
      // الرصيد الحالي باسم مختلف صريح، لا يختلط بلقطة الإيصال.
      invoiceBalanceNow: this.decimalToNumber(payment.invoice.balanceAmount),
      invoiceBalanceNowLabelAr: 'رصيد الفاتورة الحالي اليوم (قد يختلف عن وقت الدفع)',
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      schoolId: payment.schoolId,
      invoiceId: payment.invoiceId,
      invoiceNumber: payment.invoice.invoiceNumber,
      studentId: payment.studentId,
      studentName: studentNameMap.get(payment.studentId) || 'Unknown Student',
      paymentDate: payment.paymentDate.toISOString(),
      amount,
      reversedAmount,
      netAmount,
      reversalStatus,
      reversalStatusAr,
      reversals: (payment.reversals || []).map((r: any) => ({
        id: r.id,
        amount: this.decimalToNumber(r.amount),
        reason: r.reason,
        reversedAt: r.createdAt.toISOString(),
      })),
      currency: payment.currency || (await resolveSchoolCurrency(this.prisma, scopedSchoolId)),
      method: payment.method,
      referenceNo: payment.referenceNo,
      note: payment.note,
      allocations: payment.allocations.map((item) => ({
        installmentId: item.installmentId,
        sequenceNo: item.installment.sequenceNo,
        amount: this.decimalToNumber(item.amount),
        currency: item.currency || payment.currency || null,
      })),
      auditMeta: payment.auditMeta,
    };
  }
  private async tryCreateInvoiceLedgerJournal(
    tx: Prisma.TransactionClient,
    context: {
      invoice: {
        id: string;
        invoiceNumber: string;
        studentId: string;
        termId?: string | null;
        totalAmount: any;
        issueDate: Date;
      };
      structure: {
        classId?: string | null;
      };
      user: any;
      schoolId: string;
      revenueMappingKey?: string;
      revenueFallbackCode?: string;
    },
  ): Promise<void> {
    const receivableCode = await this.resolveMappedLedgerCode(
      tx,
      context.schoolId,
      'STUDENT_RECEIVABLE',
      '1400',
      `Student receivable mapping is missing for fee invoice ${context.invoice.invoiceNumber}`,
    );
    const revenueCode = await this.resolveMappedLedgerCode(
      tx,
      context.schoolId,
      context.revenueMappingKey || 'TUITION_REVENUE',
      context.revenueFallbackCode || '3100',
      `Revenue mapping is missing for fee invoice ${context.invoice.invoiceNumber}`,
    );
    const grossAmount = this.decimalToNumber(context.invoice.totalAmount);
    const vatSplit = await this.ledgerService.invoiceVatSplit(
      tx, context.schoolId, context.invoice.studentId, new Prisma.Decimal(grossAmount),
    );
    const vatCode = vatSplit.vatAmount > 0
      ? await this.resolveMappedLedgerCode(tx, context.schoolId, 'VAT_PAYABLE', '2200',
          `VAT payable mapping is missing for fee invoice ${context.invoice.invoiceNumber}`)
      : null;
    const requiredCodes = vatCode ? [receivableCode, revenueCode, vatCode] : [receivableCode, revenueCode];
    await this.ensureLedgerAccounts(tx, context.schoolId, requiredCodes);
    const accounts = await tx.ledgerAccount.findMany({
      where: {
        schoolId: context.schoolId,
        code: { in: requiredCodes },
        isActive: true,
      },
      select: { code: true, id: true },
    });

    const accountCodes = new Set(accounts.map((account) => account.code));
    const missingCodes = requiredCodes.filter((code) => !accountCodes.has(code));

    if (missingCodes.length > 0) {
      await this.handleLedgerUnavailable(
        tx,
        context.schoolId,
        `حسابات أستاذ مطلوبة غير موجودة (${missingCodes.join('، ')}) لفاتورة الرسوم ${context.invoice.invoiceNumber}`,
      );
      return;
    }

    try {
      await this.ledgerService.createJournal(
        {
          schoolId: context.schoolId,
          journalDate: context.invoice.issueDate,
          sourceType: 'FeeInvoice',
          sourceId: context.invoice.id ?? null,
          sourceEventType: 'CREATED',
          description: `Fee invoice created: ${context.invoice.invoiceNumber}`,
          sourceIdempotencyKey: context.invoice.id
            ? `ledger:fee-invoice-created:${context.invoice.id}`
            : null,
          createdBy: context.user?.id ?? null,
          lines: [
            {
              accountCode: receivableCode,
              direction: 'DEBIT',
              amount: this.decimalToNumber(context.invoice.totalAmount),
              studentId: context.invoice.studentId,
              invoiceId: context.invoice.id ?? null,
              termId: context.invoice.termId ?? null,
              classId: context.structure.classId ?? null,
              memo: `Invoice ${context.invoice.invoiceNumber}`,
            },
            {
              accountCode: revenueCode,
              direction: 'CREDIT',
              // Revenue is net of VAT; the tax part is a liability.
              amount: vatSplit.subtotal,
              studentId: context.invoice.studentId,
              invoiceId: context.invoice.id ?? null,
              termId: context.invoice.termId ?? null,
              classId: context.structure.classId ?? null,
              memo: `Invoice ${context.invoice.invoiceNumber} (إيراد صافي من الضريبة)`,
            },
            ...(vatCode
              ? [{
                  accountCode: vatCode,
                  direction: 'CREDIT' as const,
                  amount: vatSplit.vatAmount,
                  studentId: context.invoice.studentId,
                  invoiceId: context.invoice.id ?? null,
                  termId: context.invoice.termId ?? null,
                  classId: context.structure.classId ?? null,
                  memo: `Invoice ${context.invoice.invoiceNumber} (ضريبة قيمة مضافة مستحقة)`,
                }]
              : []),
          ],
        },
        tx,
      );
    } catch (error) {
      await this.handleLedgerFailure(
        tx,
        context.schoolId,
        `فشل ترحيل قيد فاتورة الرسوم ${context.invoice.invoiceNumber}`,
        error,
      );
    }
  }
  private async tryCreatePaymentLedgerJournal(
    tx: Prisma.TransactionClient,
    context: {
      payment: {
        id: string;
        invoiceId: string;
        studentId: string;
        amount: any;
        method: string;
        paymentDate: Date;
        receiptNumber: string;
      };
      invoice: {
        id: string;
        termId?: string | null;
        structureId?: string | null;
      };
      user: any;
      schoolId: string;
      sourceEventType: 'RECEIVED' | 'CONFIRMED';
    },
  ): Promise<void> {
    const debitAccountCode = this.resolvePaymentLedgerDebitAccountCode(context.payment.method);
    if (!debitAccountCode) {
      await this.handleLedgerUnavailable(
        tx,
        context.schoolId,
        `طريقة دفع غير مدعومة محاسبيًا «${context.payment.method}» — استخدم نقدي أو تحويل بنكي أو بطاقة`,
      );
      return;
    }
    const debitMappingKey =
      debitAccountCode === '1100'
        ? 'CASH'
        : debitAccountCode === '1200'
          ? 'BANK'
          : 'PAYMENT_CLEARING';
    const mappedDebitCode = await this.resolveMappedLedgerCode(
      tx,
      context.schoolId,
      debitMappingKey,
      debitAccountCode,
      `Payment account mapping is missing for fee payment ${context.payment.id}`,
    );
    const receivableCode = await this.resolveMappedLedgerCode(
      tx,
      context.schoolId,
      'STUDENT_RECEIVABLE',
      '1400',
      `Student receivable mapping is missing for fee payment ${context.payment.id}`,
    );
    const requiredCodes = [mappedDebitCode, receivableCode];
    await this.ensureLedgerAccounts(tx, context.schoolId, requiredCodes);
    const accounts = await tx.ledgerAccount.findMany({
      where: {
        schoolId: context.schoolId,
        code: { in: requiredCodes },
        isActive: true,
      },
      select: { code: true, id: true },
    });

    const accountCodes = new Set(accounts.map((account) => account.code));
    const missingCodes = requiredCodes.filter((code) => !accountCodes.has(code));

    if (missingCodes.length > 0) {
      await this.handleLedgerUnavailable(
        tx,
        context.schoolId,
        `حسابات أستاذ مطلوبة غير موجودة (${missingCodes.join('، ')}) لدفعة الرسوم`,
      );
      return;
    }

    let classId: string | null = null;
    if (context.invoice.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    try {
      await this.ledgerService.createJournal(
        {
          schoolId: context.schoolId,
          journalDate: context.payment.paymentDate,
          sourceType: 'FeePayment',
          sourceId: context.payment.id,
          sourceEventType: context.sourceEventType,
          description: `Fee payment ${context.sourceEventType.toLowerCase()}: ${context.payment.receiptNumber}`,
          sourceIdempotencyKey: `ledger:fee-payment-${context.sourceEventType.toLowerCase()}:${context.payment.id}`,
          createdBy: context.user?.id ?? null,
          lines: [
            {
              accountCode: mappedDebitCode,
              direction: 'DEBIT',
              amount: this.decimalToNumber(context.payment.amount),
              studentId: context.payment.studentId,
              invoiceId: context.payment.invoiceId,
              paymentId: context.payment.id,
              termId: context.invoice.termId ?? null,
              classId,
              memo: `Payment ${context.payment.receiptNumber}`,
            },
            {
              accountCode: receivableCode,
              direction: 'CREDIT',
              amount: this.decimalToNumber(context.payment.amount),
              studentId: context.payment.studentId,
              invoiceId: context.payment.invoiceId,
              paymentId: context.payment.id,
              termId: context.invoice.termId ?? null,
              classId,
              memo: `Payment ${context.payment.receiptNumber}`,
            },
          ],
        },
        tx,
      );
    } catch (error) {
      await this.handleLedgerFailure(
        tx,
        context.schoolId,
        `فشل ترحيل قيد دفعة الرسوم`,
        error,
      );
    }
  }
  private resolvePaymentLedgerDebitAccountCode(method: string): string | null {
    const normalized = (method || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized === 'cash') return '1100';
    if (normalized === 'banktransfer' || normalized === 'bank transfer') return '1200';
    if (normalized === 'card' || normalized === 'online') return '1300';
    return null;
  }
  private async tryCreateAdjustmentLedgerJournal(
    tx: Prisma.TransactionClient,
    context: {
      adjustment: {
        id: string;
        invoiceId: string;
        studentId: string;
        amount: any;
        type: 'Credit' | 'Debit';
        reason: string;
        effectiveDate: Date;
      };
      invoice: {
        id: string;
        termId?: string | null;
        structureId?: string | null;
      };
      user: any;
      schoolId: string;
    },
  ): Promise<void> {
    const isCredit = context.adjustment.type === 'Credit';
    const receivableCode = await this.resolveMappedLedgerCode(
      tx,
      context.schoolId,
      'STUDENT_RECEIVABLE',
      '1400',
      `Student receivable mapping is missing for fee adjustment ${context.adjustment.id}`,
    );
    const offsetCode = isCredit
      ? await this.resolveMappedLedgerCode(
          tx,
          context.schoolId,
          'DISCOUNTS_WAIVERS',
          '4100',
          `Discount/waiver mapping is missing for fee adjustment ${context.adjustment.id}`,
        )
      : await this.resolveMappedLedgerCode(
          tx,
          context.schoolId,
          'TUITION_REVENUE',
          '3100',
          `Tuition revenue mapping is missing for fee adjustment ${context.adjustment.id}`,
        );
    const adjustmentGross = this.decimalToNumber(context.adjustment.amount);
    const vatSplit = await this.ledgerService.invoiceVatSplit(
      tx, context.schoolId, context.adjustment.studentId, new Prisma.Decimal(adjustmentGross),
    );
    const vatCode = vatSplit.vatAmount > 0
      ? await this.resolveMappedLedgerCode(tx, context.schoolId, 'VAT_PAYABLE', '2200',
          `VAT payable mapping is missing for fee adjustment ${context.adjustment.id}`)
      : null;
    const requiredCodes = [...(isCredit ? [offsetCode, receivableCode] : [receivableCode, offsetCode]), ...(vatCode ? [vatCode] : [])];
    await this.ensureLedgerAccounts(tx, context.schoolId, requiredCodes);
    const accounts = await tx.ledgerAccount.findMany({
      where: {
        schoolId: context.schoolId,
        code: { in: requiredCodes },
        isActive: true,
      },
      select: { code: true, id: true },
    });

    const accountCodes = new Set(accounts.map((account) => account.code));
    const missingCodes = requiredCodes.filter((code) => !accountCodes.has(code));

    if (missingCodes.length > 0) {
      await this.handleLedgerUnavailable(
        tx,
        context.schoolId,
        `حسابات أستاذ مطلوبة غير موجودة (${missingCodes.join('، ')}) لتسوية الرسوم`,
      );
      return;
    }

    let classId: string | null = null;
    if (context.invoice.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    try {
      await this.ledgerService.createJournal(
        {
          schoolId: context.schoolId,
          journalDate: context.adjustment.effectiveDate,
          sourceType: 'FeeAdjustment',
          sourceId: context.adjustment.id,
          sourceEventType: 'CREATED',
          description: `Fee adjustment created: ${context.adjustment.reason}`,
          sourceIdempotencyKey: `ledger:fee-adjustment-created:${context.adjustment.id}`,
          createdBy: context.user?.id ?? null,
          lines: isCredit
            ? [
                {
                  accountCode: offsetCode,
                  direction: 'DEBIT',
                  amount: vatSplit.subtotal,
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
                ...(vatCode
                  ? [{
                      accountCode: vatCode,
                      direction: 'DEBIT' as const,
                      amount: vatSplit.vatAmount,
                      studentId: context.adjustment.studentId,
                      invoiceId: context.adjustment.invoiceId,
                      adjustmentId: context.adjustment.id,
                      termId: context.invoice.termId ?? null,
                      classId,
                      memo: context.adjustment.reason,
                    }]
                  : []),
                {
                  accountCode: receivableCode,
                  direction: 'CREDIT',
                  amount: adjustmentGross,
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
              ]
            : [
                {
                  accountCode: receivableCode,
                  direction: 'DEBIT',
                  amount: this.decimalToNumber(context.adjustment.amount),
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
                {
                  accountCode: offsetCode,
                  direction: 'CREDIT',
                  amount: vatSplit.subtotal,
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
                ...(vatCode
                  ? [{
                      accountCode: vatCode,
                      direction: 'CREDIT' as const,
                      amount: vatSplit.vatAmount,
                      studentId: context.adjustment.studentId,
                      invoiceId: context.adjustment.invoiceId,
                      adjustmentId: context.adjustment.id,
                      termId: context.invoice.termId ?? null,
                      classId,
                      memo: context.adjustment.reason,
                    }]
                  : []),
              ],
        },
        tx,
      );
    } catch (error) {
      await this.handleLedgerFailure(
        tx,
        context.schoolId,
        `فشل ترحيل قيد تسوية الرسوم`,
        error,
      );
    }
  }
  private async tryReverseInvoiceLedgerJournal(
    tx: Prisma.TransactionClient,
    context: {
      invoice: { id: string; invoiceNumber?: string };
      user: any;
      schoolId: string;
      sourceEventType: 'CANCELLED' | 'REOPENED';
      reason: string;
    },
  ): Promise<void> {
    const adjustments = await tx.feeAdjustments.findMany({
      where: { schoolId: context.schoolId, invoiceId: context.invoice.id }, select: { id: true },
    });
    const sources = [
      { sourceType: 'FeeInvoice', sourceId: context.invoice.id },
      ...adjustments.map((adjustment) => ({ sourceType: 'FeeAdjustment', sourceId: adjustment.id })),
    ];
    for (const source of sources) {
      let journal = await tx.ledgerJournal.findFirst({
        where: { schoolId: context.schoolId, ...source, sourceEventType: 'CREATED' },
        select: { id: true, status: true, reversalOfJournalId: true },
      });
      if (!journal) {
        await this.handleLedgerUnavailable(tx, context.schoolId, `القيد الأصلي غير موجود لهذه العملية، شغّل ترحيل القيود القديمة من المحاسبة أولًا ثم أعد المحاولة`);
        continue;
      }
      const visited = new Set<string>();
      while (journal.status === 'REVERSED') {
        if (!journal.reversalOfJournalId || visited.has(journal.id)) {
          throw new ConflictException('Invoice journal reversal chain is incomplete');
        }
        visited.add(journal.id);
        journal = await tx.ledgerJournal.findFirst({
          where: { schoolId: context.schoolId, id: journal.reversalOfJournalId },
          select: { id: true, status: true, reversalOfJournalId: true },
        });
        if (!journal) throw new ConflictException('Invoice journal reversal chain is incomplete');
      }
      try {
        await this.ledgerService.reverseJournal(journal.id, context.reason, context.user?.id ?? null, tx, {
          sourceType: 'FeeInvoiceLifecycle', sourceId: journal.id, sourceEventType: context.sourceEventType,
          sourceIdempotencyKey: `ledger:invoice-lifecycle:${journal.id}`,
          description: `${context.sourceEventType}: ${context.invoice.invoiceNumber || context.invoice.id}`,
        });
      } catch (error) {
        await this.handleLedgerFailure(tx, context.schoolId, `فشل عكس القيد المحاسبي الأصلي`, error);
      }
    }
  }
  private async tryCreatePaymentReversalLedgerJournal(
    tx: Prisma.TransactionClient,
    context: {
      payment: {
        id: string;
        invoiceId: string;
        studentId: string;
        amount: any;
        method: string;
        receiptNumber: string;
      };
      invoice: {
        id: string;
        termId?: string | null;
        structureId?: string | null;
      };
      reversal: {
        id: string;
        amount: any;
        reason: string;
        createdAt?: Date;
      };
      user: any;
      schoolId: string;
    },
  ): Promise<void> {
    const original = await tx.ledgerJournal.findFirst({
      where: {
        schoolId: context.schoolId,
        sourceType: 'FeePayment',
        sourceId: context.payment.id,
        sourceEventType: { in: ['RECEIVED', 'CONFIRMED'] },
      },
      select: { id: true },
    });

    if (original) {
      try {
        await this.ledgerService.createPaymentReversalJournal({
          schoolId: context.schoolId, paymentId: context.payment.id, originalJournalId: original.id,
          reversalId: context.reversal.id, amount: this.decimalToNumber(context.reversal.amount),
          reason: context.reversal.reason, receiptNumber: context.payment.receiptNumber,
          createdBy: context.user?.id ?? null, journalDate: context.reversal.createdAt,
        }, tx);
        return;
      } catch (error) {
        await this.handleLedgerFailure(
          tx,
          context.schoolId,
          `فشل عكس قيد دفعة الرسوم`,
          error,
        );
        return;
      }
    }

    await this.handleLedgerUnavailable(
      tx, context.schoolId, `قيد الدفعة الأصلي غير موجود، شغّل ترحيل القيود القديمة من المحاسبة أولًا ثم أعد المحاولة`,
    );
  }
  async reversePayment(paymentId, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    if (typeof dto.idempotencyKey !== 'string' || !dto.idempotencyKey.trim() || dto.idempotencyKey.length > 120) {
      throw new BadRequestException('A stable reversal idempotency key is required');
    }
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    return this.prisma.$transaction(async (tx) => {
      // Serialize reversals of the same payment before reading its available balance.
      await tx.$queryRaw`SELECT "_id" FROM "fee_payments" WHERE "_id" = ${paymentId}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const payment = await tx.feePayments.findFirst({
        where: { id: paymentId, schoolId: scopedSchoolId },
        include: {
          invoice: true,
          allocations: {
            include: { installment: true },
            orderBy: { installment: { sequenceNo: 'desc' } },
          },
        },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      const prior = await tx.feePaymentReversals.findFirst({
        where: { schoolId: scopedSchoolId, paymentId: payment.id, auditMeta: { path: ['idempotencyKey'], equals: dto.idempotencyKey } },
      });
      if (prior) {
        if (!new Prisma.Decimal(prior.amount).eq(dto.amount) || prior.reason !== dto.reason) {
          throw new ConflictException('Reversal key was reused with different details');
        }
        const metadata = prior.auditMeta && typeof prior.auditMeta === 'object' && !Array.isArray(prior.auditMeta)
          ? prior.auditMeta as Record<string, unknown> : {};
        return {
          paymentId: payment.id, reversalId: prior.id, currency: prior.currency ?? currency,
          reversedAmount: this.decimalToNumber(prior.amount),
          totalReversedAmount: Number(metadata.totalReversedAmount),
          remainingPaymentAmount: Number(metadata.remainingPaymentAmount),
        };
      }
      // The reversal is today's cash movement: the close check uses the
      // reversal date, not the original payment date.
      const win = await schoolWindowFor(tx, scopedSchoolId);
      await this.assertDateNotClosed(win.dateOnly, scopedSchoolId, tx, user?.id);
      await this.lockInvoiceRow(tx, payment.invoiceId, scopedSchoolId);
      if (payment.invoice.isVoided) {
        throw new BadRequestException('Voided invoice payment cannot be reversed');
      }
      const available = this.toMoney(
        this.decimalToNumber(payment.amount) - this.decimalToNumber(payment.reversedAmount),
      );
      const reverseAmount = this.toMoney(dto.amount);
      if (reverseAmount > available) {
        throw new BadRequestException('Reverse amount exceeds available payment amount');
      }
      if (!payment.allocations.length) {
        const now = new Date();
        const nextReversedAmount = this.toMoney(
          this.decimalToNumber(payment.reversedAmount) + reverseAmount,
        );
        await tx.feePayments.update({
          where: { id: payment.id },
          data: {
            reversedAmount: this.toDecimal(nextReversedAmount),
            reversedAt: now,
            auditMeta: {
              ...(payment.auditMeta || {}),
              lastAction: 'PAYMENT_REVERSED',
              lastActionAt: now.toISOString(),
              lastActionBy: user?.id || null,
              reverseReason: dto.reason,
              reverseAmount,
            },
          },
        });
        const reversal = await tx.feePaymentReversals.create({
          data: {
            schoolId: scopedSchoolId,
            paymentId: payment.id,
            invoiceId: payment.invoiceId,
            studentId: payment.studentId,
            amount: this.toDecimal(reverseAmount),
            currency,
            reason: dto.reason,
            reversedBy: user?.id,
            auditMeta: {
              action: 'PAYMENT_REVERSED',
              byUserId: user?.id || null,
              roles: this.toRoleList(user),
              amount: reverseAmount,
              reason: dto.reason,
              idempotencyKey: dto.idempotencyKey,
              totalReversedAmount: nextReversedAmount,
              remainingPaymentAmount: this.toMoney(this.decimalToNumber(payment.amount) - nextReversedAmount),
              paymentDate: payment.paymentDate.toISOString(),
              createdAt: now.toISOString(),
            },
          },
        });
        await this.tryCreatePaymentReversalLedgerJournal(tx, {
          payment,
          invoice: payment.invoice,
          reversal,
          user,
          schoolId: scopedSchoolId,
        });
        await this.recomputeInvoiceState(tx, payment.invoiceId, scopedSchoolId);
        return {
          paymentId: payment.id,
          reversalId: reversal.id,
          currency,
          reversedAmount: reverseAmount,
          totalReversedAmount: nextReversedAmount,
          remainingPaymentAmount: this.toMoney(
            this.decimalToNumber(payment.amount) - nextReversedAmount,
          ),
        };
      }
      let remaining = reverseAmount;
      for (const allocation of payment.allocations) {
        if (remaining <= 0) break;
        const allocated = this.decimalToNumber(allocation.amount);
        if (allocated <= 0) continue;
        const reduceBy = Math.min(allocated, remaining);
        const nextAllocationAmount = this.toMoney(allocated - reduceBy);
        const installment = allocation.installment;
        const nextPaid = this.toMoney(this.decimalToNumber(installment.paidAmount) - reduceBy);
        const nextBalance = this.toMoney(this.decimalToNumber(installment.balance) + reduceBy);
        await tx.feeInstallments.update({
          where: { id: installment.id },
          data: {
            paidAmount: this.toDecimal(nextPaid),
            balance: this.toDecimal(nextBalance),
            status: this.determineInstallmentStatus(
              nextBalance,
              nextPaid,
              installment.dueDate,
              this.startOfDay(new Date()),
            ),
          },
        });
        if (nextAllocationAmount <= 0) {
          await tx.feePaymentAllocations.delete({ where: { id: allocation.id } });
        } else {
          await tx.feePaymentAllocations.update({
            where: { id: allocation.id },
            data: { amount: this.toDecimal(nextAllocationAmount) },
          });
        }
        remaining = this.toMoney(remaining - reduceBy);
      }
      if (remaining > 0) {
        throw new BadRequestException('Reverse amount is larger than allocated payment amount');
      }
      const now = new Date();
      const nextReversedAmount = this.toMoney(
        this.decimalToNumber(payment.reversedAmount) + reverseAmount,
      );
      await tx.feePayments.update({
        where: { id: payment.id },
        data: {
          reversedAmount: this.toDecimal(nextReversedAmount),
          reversedAt: now,
          auditMeta: {
            ...(payment.auditMeta || {}),
            lastAction: 'PAYMENT_REVERSED',
            lastActionAt: now.toISOString(),
            lastActionBy: user?.id || null,
            reverseReason: dto.reason,
            reverseAmount,
          },
        },
      });
      const reversal = await tx.feePaymentReversals.create({
        data: {
          schoolId: scopedSchoolId,
          paymentId: payment.id,
          invoiceId: payment.invoiceId,
          studentId: payment.studentId,
          amount: this.toDecimal(reverseAmount),
          currency,
          reason: dto.reason,
          reversedBy: user?.id,
          auditMeta: {
            action: 'PAYMENT_REVERSED',
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            amount: reverseAmount,
            reason: dto.reason,
            idempotencyKey: dto.idempotencyKey,
            totalReversedAmount: nextReversedAmount,
            remainingPaymentAmount: this.toMoney(this.decimalToNumber(payment.amount) - nextReversedAmount),
            paymentDate: payment.paymentDate.toISOString(),
            createdAt: now.toISOString(),
          },
        },
      });
      await this.tryCreatePaymentReversalLedgerJournal(tx, {
        payment,
        invoice: payment.invoice,
        reversal,
        user,
        schoolId: scopedSchoolId,
      });
      await this.recomputeInvoiceState(tx, payment.invoiceId, scopedSchoolId);
      return {
        paymentId: payment.id,
        reversalId: reversal.id,
        currency,
        reversedAmount: reverseAmount,
        totalReversedAmount: nextReversedAmount,
        remainingPaymentAmount: this.toMoney(
          this.decimalToNumber(payment.amount) - nextReversedAmount,
        ),
      };
    });
  }
  async reallocatePayment(paymentId, dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    return this.prisma.$transaction(async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "_id" FROM "fee_payments" WHERE "_id" = ${paymentId}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      }
      const payment = await tx.feePayments.findFirst({
        where: { id: paymentId, schoolId: scopedSchoolId },
        include: { invoice: true, allocations: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      await this.assertDateNotClosed(win.dateOnly, scopedSchoolId, tx, user?.id);
      await this.lockInvoiceRow(tx, payment.invoiceId, scopedSchoolId);
      if (payment.invoice.isVoided) {
        throw new BadRequestException('Voided invoice payment cannot be reallocated');
      }
      if (this.decimalToNumber(payment.reversedAmount) > 0) {
        throw new BadRequestException('Reallocation is not allowed after payment reversal');
      }
      if (!payment.allocations.length) {
        throw new BadRequestException(
          'Reallocation is only supported for installment-based payments',
        );
      }
      const normalized = this.normalizeAllocations(dto.allocations);
      const expectedTotal = this.toMoney(this.decimalToNumber(payment.amount));
      const requestedTotal = this.toMoney(normalized.reduce((sum, item) => sum + item.amount, 0));
      if (requestedTotal !== expectedTotal) {
        throw new BadRequestException('مجموع التخصيصات يجب أن يساوي مبلغ الدفعة تمامًا');
      }
      const installments = await tx.feeInstallments.findMany({
        where: { schoolId: scopedSchoolId, invoiceId: payment.invoiceId },
        orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }],
      });
      const installmentIds = new Set(installments.map((i: any) => i.id));
      // Every requested installment must belong to THIS payment's invoice
      // in THIS school; a foreign installment would corrupt two balances.
      const foreign = normalized.filter((item) => !installmentIds.has(item.installmentId));
      if (foreign.length) {
        throw new BadRequestException(
          'أحد الأقساط المختارة لا ينتمي لفاتورة هذه الدفعة في هذه المدرسة؛ لم يتغير أي رصيد',
        );
      }
      const currentMap = new Map<string, number>();
      for (const item of payment.allocations) {
        currentMap.set(
          item.installmentId,
          this.toMoney((currentMap.get(item.installmentId) || 0) + this.decimalToNumber(item.amount)),
        );
      }
      const requestedMap = new Map<string, number>(
        normalized.map((item) => [item.installmentId, this.toMoney(item.amount)]),
      );
      // Validate every resulting installment state before writing any.
      const updates = installments.map((installment: any) => {
        const currentAlloc = currentMap.get(installment.id) || 0;
        const requestedAlloc = requestedMap.get(installment.id) || 0;
        const currentPaid = this.decimalToNumber(installment.paidAmount);
        const nextPaid = this.toMoney(currentPaid - currentAlloc + requestedAlloc);
        const installmentAmount = this.decimalToNumber(installment.amount);
        if (nextPaid < 0 || nextPaid > installmentAmount) {
          throw new BadRequestException(
            'إعادة التخصيص تتجاوز قيمة أحد الأقساط؛ لم يتغير أي رصيد',
          );
        }
        return {
          installment,
          nextPaid,
          nextBalance: this.toMoney(installmentAmount - nextPaid),
        };
      });
      for (const { installment, nextPaid, nextBalance } of updates) {
        await tx.feeInstallments.update({
          where: { id: installment.id },
          data: {
            paidAmount: this.toDecimal(nextPaid),
            balance: this.toDecimal(nextBalance),
            status: this.determineInstallmentStatus(
              nextBalance,
              nextPaid,
              installment.dueDate,
              win.dateOnly,
            ),
          },
        });
      }
      await tx.feePaymentAllocations.deleteMany({ where: { paymentId: payment.id } });
      for (const allocation of normalized) {
        await tx.feePaymentAllocations.create({
          data: {
            schoolId: scopedSchoolId,
            paymentId: payment.id,
            installmentId: allocation.installmentId,
            amount: this.toDecimal(allocation.amount),
            currency: payment.currency || currency,
          },
        });
      }
      await tx.feePayments.update({
        where: { id: payment.id },
        data: {
          auditMeta: {
            ...(payment.auditMeta || {}),
            lastAction: 'PAYMENT_REALLOCATED',
            lastActionAt: new Date().toISOString(),
            lastActionBy: user?.id || null,
            reallocationReason: dto.reason,
          },
        },
      });
      await this.recomputeInvoiceState(tx, payment.invoiceId, scopedSchoolId);
      return {
        paymentId: payment.id,
        invoiceId: payment.invoiceId,
        currency: payment.currency || currency,
        allocations: normalized,
      };
    });
  }
  async createAdjustment(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    const effectiveDate = dto.effectiveDate
      ? this.startOfDay(new Date(dto.effectiveDate))
      : win.dateOnly;
    await this.assertDateNotClosed(effectiveDate, scopedSchoolId, null, user?.id);
    const amount = this.toMoney(dto.amount);
    if (!(amount > 0)) throw new BadRequestException('مبلغ التسوية يجب أن يكون أكبر من صفر');
    if (dto.type !== 'Credit' && dto.type !== 'Debit') {
      throw new BadRequestException('نوع التسوية غير معروف');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.lockInvoiceRow(tx, dto.invoiceId, scopedSchoolId);
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: dto.invoiceId, studentId: dto.studentId, schoolId: scopedSchoolId },
      });
      if (!invoice) throw new NotFoundException('Invoice not found for selected student');
      if (invoice.isVoided || invoice.isLocked) {
        throw new BadRequestException('لا يمكن تسوية فاتورة ملغاة أو مقفلة');
      }
      // A debit adjustment on a fully-paid invoice is legitimate and must
      // become collectible; a credit is capped at the outstanding balance
      // and any excess becomes a visible student credit, never a silent
      // negative invoice balance.
      const balanceBefore = Math.max(0, this.decimalToNumber(invoice.balanceAmount));
      const appliedToInvoice =
        dto.type === 'Credit' ? Math.min(amount, balanceBefore) : amount;
      const excessCredit =
        dto.type === 'Credit' ? this.toMoney(amount - appliedToInvoice) : 0;
      const appliedToInstallments = await this.distributeAdjustmentToInstallments(
        tx,
        invoice,
        dto.type,
        appliedToInvoice,
        effectiveDate,
        scopedSchoolId,
      );
      const adjustment = await tx.feeAdjustments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          studentId: dto.studentId,
          type: dto.type,
          amount: this.toDecimal(amount),
          currency,
          reason: dto.reason,
          effectiveDate,
          createdBy: user?.id,
          auditMeta: {
            action: 'ADJUSTMENT_CREATED',
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            type: dto.type,
            reason: dto.reason,
            createdAt: new Date().toISOString(),
            appliedToInvoiceAmount: appliedToInvoice,
            appliedToInstallmentsAmount: appliedToInstallments,
            excessCreditAmount: excessCredit,
          },
        },
      });
      await this.tryCreateAdjustmentLedgerJournal(tx, {
        adjustment,
        invoice,
        user,
        schoolId: scopedSchoolId,
      });
      let studentCredit: any = null;
      if (excessCredit > 0) {
        studentCredit = await this.createStudentCredit(tx, {
          schoolId: scopedSchoolId,
          studentId: dto.studentId,
          amount: excessCredit,
          currency,
          sourceType: 'ADJUSTMENT_EXCESS',
          sourceId: adjustment.id,
          sourceKey: `adjustment-excess:${adjustment.id}`,
          reason: `فائض تسوية دائنة عن رصيد الفاتورة ${invoice.invoiceNumber}: ${dto.reason}`,
          user,
          debitMappingKey: 'STUDENT_RECEIVABLE',
          debitFallbackCode: '1400',
          auditMeta: { invoiceId: invoice.id, adjustmentId: adjustment.id },
        });
      }
      await this.recomputeInvoiceState(tx, invoice.id, scopedSchoolId);
      const updated = await tx.feeInvoices.findFirst({
        where: { id: invoice.id, schoolId: scopedSchoolId },
        select: { balanceAmount: true, totalAmount: true, paidAmount: true },
      });
      return {
        ...adjustment,
        currency,
        appliedToInvoiceAmount: appliedToInvoice,
        appliedToInstallmentsAmount: appliedToInstallments,
        excessCreditAmount: excessCredit,
        studentCreditId: studentCredit?.id ?? null,
        invoiceBalanceAfter: updated ? this.decimalToNumber(updated.balanceAmount) : null,
      };
    });
  }

  /**
   * تطبيق رصيد الطالب الدائن على فاتورة (مكتب المحاسب).
   * Consumes open fee_student_credits FIFO (oldest first), settles the
   * invoice installments earliest-due first, and posts
   * DEBIT student-credit liability (2150) / CREDIT student receivable
   * (1400). It is the student's own held money — never a discount and
   * never silent netting. Idempotent by idempotencyKey when supplied.
   */
  async applyStudentCreditToInvoice(schoolId, studentId, dto, user) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const roles = this.toRoleList(user);
    if (
      !roles.some((role) => [...FINANCE_CONTROL_ROLES, 'Accountant'].includes(role))
    ) {
      throw new ForbiddenException('غير مسموح بتطبيق الرصيد الدائن');
    }
    if (!dto?.invoiceId) throw new BadRequestException('اختر الفاتورة أولًا');
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    await this.assertDateNotClosed(win.dateOnly, scopedSchoolId, null, user?.id);
    const idempotencyKey = dto.idempotencyKey?.trim() || null;
    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const prior = await tx.feeAdjustments.findFirst({
          where: { schoolId: scopedSchoolId, studentId, invoiceId: dto.invoiceId },
          orderBy: { createdAt: 'desc' },
        });
        const meta: any = prior?.auditMeta;
        if (prior && meta?.action === 'STUDENT_CREDIT_APPLIED' && meta?.idempotencyKey === idempotencyKey) {
          return {
            adjustmentId: prior.id,
            appliedAmount: meta.appliedToInvoiceAmount,
            invoiceBalanceAfter: meta.invoiceBalanceAfter ?? null,
            creditRemainingAfter: meta.creditRemainingAfter ?? null,
            replayed: true,
          };
        }
      }
      await this.lockInvoiceRow(tx, dto.invoiceId, scopedSchoolId);
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: dto.invoiceId, studentId, schoolId: scopedSchoolId },
      });
      if (!invoice) throw new NotFoundException('الفاتورة غير موجودة لهذا الطالب');
      if (invoice.isVoided || invoice.isLocked) {
        throw new BadRequestException('لا يمكن تطبيق رصيد على فاتورة ملغاة أو مقفلة');
      }
      const balance = Math.max(0, this.decimalToNumber(invoice.balanceAmount));
      if (balance <= 0) throw new BadRequestException('الفاتورة مسددة بالفعل، لا مستحق عليها');
      const credits = await tx.feeStudentCredits.findMany({
        where: { schoolId: scopedSchoolId, studentId, remainingAmount: { gt: 0 } },
        orderBy: { createdAt: 'asc' },
      });
      const creditTotal = this.toMoney(
        credits.reduce((sum, c) => sum + this.decimalToNumber(c.remainingAmount), 0),
      );
      if (creditTotal <= 0) throw new BadRequestException('لا يوجد رصيد دائن لهذا الطالب');
      const requested = dto.amount != null ? this.toMoney(dto.amount) : Math.min(balance, creditTotal);
      if (!(requested > 0)) throw new BadRequestException('مبلغ التطبيق يجب أن يكون أكبر من صفر');
      if (requested > balance) {
        throw new BadRequestException('مبلغ التطبيق أكبر من مستحق الفاتورة');
      }
      if (requested > creditTotal) {
        throw new BadRequestException('مبلغ التطبيق أكبر من الرصيد الدائن المتاح');
      }
      // Consume credits FIFO.
      let remaining = requested;
      const consumed: Array<{ creditId: string; amount: number }> = [];
      for (const credit of credits) {
        if (remaining <= 0) break;
        const available = this.decimalToNumber(credit.remainingAmount);
        const take = Math.min(available, remaining);
        const nextRemaining = this.toMoney(available - take);
        await tx.feeStudentCredits.update({
          where: { id: credit.id },
          data: {
            remainingAmount: this.toDecimal(nextRemaining),
            status: nextRemaining <= 0 ? 'APPLIED' : 'PARTIALLY_APPLIED',
          },
        });
        consumed.push({ creditId: credit.id, amount: take });
        remaining = this.toMoney(remaining - take);
      }
      const appliedToInstallments = await this.distributeAdjustmentToInstallments(
        tx, invoice, 'Credit', requested, win.dateOnly, scopedSchoolId,
      );
      const reason = `تطبيق رصيد دائن على الفاتورة ${invoice.invoiceNumber}`;
      const adjustment = await tx.feeAdjustments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: invoice.id,
          studentId,
          type: 'Credit',
          amount: this.toDecimal(requested),
          currency,
          reason,
          effectiveDate: win.dateOnly,
          createdBy: user?.id,
          auditMeta: {
            action: 'STUDENT_CREDIT_APPLIED',
            byUserId: user?.id || null,
            idempotencyKey,
            appliedToInvoiceAmount: requested,
            appliedToInstallmentsAmount: appliedToInstallments,
            consumedCredits: consumed,
            createdAt: new Date().toISOString(),
          },
        },
      });
      const creditCode = await this.resolveMappedLedgerCode(
        tx, scopedSchoolId, 'STUDENT_CREDIT', '2150',
        `Student credit liability mapping is missing for credit application ${adjustment.id}`,
      );
      const receivableCode = await this.resolveMappedLedgerCode(
        tx, scopedSchoolId, 'STUDENT_RECEIVABLE', '1400',
        `Student receivable mapping is missing for credit application ${adjustment.id}`,
      );
      await this.ensureLedgerAccounts(tx, scopedSchoolId, [creditCode, receivableCode]);
      try {
        await this.ledgerService.createJournal(
          {
            schoolId: scopedSchoolId,
            journalDate: win.dateOnly,
            sourceType: 'FeeStudentCredit',
            sourceId: adjustment.id,
            sourceEventType: 'APPLIED',
            description: reason,
            sourceIdempotencyKey: `ledger:fee-student-credit-applied:${adjustment.id}`,
            createdBy: user?.id ?? null,
            lines: [
              { accountCode: creditCode, direction: 'DEBIT', amount: requested, studentId, invoiceId: invoice.id, adjustmentId: adjustment.id, memo: reason },
              { accountCode: receivableCode, direction: 'CREDIT', amount: requested, studentId, invoiceId: invoice.id, adjustmentId: adjustment.id, memo: reason },
            ],
          },
          tx,
        );
      } catch (error) {
        await this.handleLedgerFailure(tx, scopedSchoolId, 'فشل ترحيل قيد تطبيق الرصيد الدائن', error);
      }
      await this.recomputeInvoiceState(tx, invoice.id, scopedSchoolId);
      const updated = await tx.feeInvoices.findFirst({
        where: { id: invoice.id, schoolId: scopedSchoolId },
        select: { balanceAmount: true },
      });
      const creditRemainingAfter = this.toMoney(creditTotal - requested);
      await tx.feeAdjustments.updateMany({
        where: { id: adjustment.id, schoolId: scopedSchoolId },
        data: {
          auditMeta: {
            ...(adjustment.auditMeta as any),
            invoiceBalanceAfter: updated ? this.decimalToNumber(updated.balanceAmount) : null,
            creditRemainingAfter,
          },
        },
      });
      return {
        adjustmentId: adjustment.id,
        appliedAmount: requested,
        appliedToInstallmentsAmount: appliedToInstallments,
        invoiceBalanceAfter: updated ? this.decimalToNumber(updated.balanceAmount) : null,
        creditRemainingAfter,
        consumedCredits: consumed,
        replayed: false,
      };
    });
  }

  async recalculateOverdue(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const referenceDate = dto.referenceDate
      ? this.startOfDay(new Date(dto.referenceDate))
      : (await schoolWindowFor(this.prisma, scopedSchoolId)).dateOnly;
    return this.prisma.$transaction(async (tx) => {
      const installments = await tx.feeInstallments.findMany({
        where: { schoolId: scopedSchoolId },
      });
      let installmentUpdated = 0;
      for (const installment of installments) {
        const balance = this.decimalToNumber(installment.balance);
        const paidAmount = this.decimalToNumber(installment.paidAmount);
        const nextStatus = this.determineInstallmentStatus(
          balance,
          paidAmount,
          installment.dueDate,
          referenceDate,
        );
        if (nextStatus !== installment.status) {
          await tx.feeInstallments.update({
            where: { id: installment.id },
            data: { status: nextStatus },
          });
          installmentUpdated += 1;
        }
      }
      const invoices = await tx.feeInvoices.findMany({
        where: { schoolId: scopedSchoolId, isVoided: false },
      });
      let invoiceUpdated = 0;
      for (const invoice of invoices) {
        const balance = this.decimalToNumber(invoice.balanceAmount);
        const paidAmount = this.decimalToNumber(invoice.paidAmount);
        const nextStatus = this.determineInvoiceStatus(
          balance,
          paidAmount,
          invoice.dueDate,
          referenceDate,
        );
        const shouldClose = nextStatus === FeeInvoiceStatus.Paid;
        if (invoice.status !== nextStatus || invoice.isClosed !== shouldClose) {
          await tx.feeInvoices.update({
            where: { id: invoice.id },
            data: {
              status: nextStatus,
              isClosed: shouldClose,
            },
          });
          invoiceUpdated += 1;
        }
      }
      return {
        referenceDate: referenceDate.toISOString().slice(0, 10),
        updatedInstallments: installmentUpdated,
        updatedInvoices: invoiceUpdated,
      };
    });
  }
  async getReminderCandidates(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const minDays = query.daysOverdueMin || 1;
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    // Overdue = obligations due before school-today (shared definition),
    // grouped per invoice; the amount reminded is the overdue part only,
    // never the whole invoice balance including future installments.
    const threshold = new Date(win.dateOnly.getTime() - (minDays - 1) * 86400000);
    const rows = await this.prisma.$queryRaw(
      Prisma.sql`
        SELECT o."invoiceId", o."studentId", SUM(o.amount) AS overdue_amount,
               MIN(o."dueDate") AS earliest_due, COUNT(*)::int AS obligations
        FROM (${obligationsSql({ schoolId: scopedSchoolId })}) o
        WHERE o."dueDate" < ${threshold}::date
        GROUP BY o."invoiceId", o."studentId"
        ORDER BY earliest_due ASC, overdue_amount DESC`,
    );
    const total = rows.length;
    const paged = rows.slice((page - 1) * limit, (page - 1) * limit + limit);
    const invoiceIds = paged.map((r: any) => r.invoiceId);
    const invoices = invoiceIds.length
      ? await this.prisma.feeInvoices.findMany({
          where: { id: { in: invoiceIds }, schoolId: scopedSchoolId },
          select: { id: true, invoiceNumber: true, balanceAmount: true, status: true },
        })
      : [];
    const invoiceMap = new Map<string, any>(invoices.map((i: any) => [i.id, i]));
    const studentIds = paged.map((r: any) => r.studentId);
    const [studentNameMap, studentIdentityMap] = await Promise.all([
      this.getStudentNameMap(studentIds, scopedSchoolId),
      this.getStudentIdentityMap(studentIds, scopedSchoolId),
    ]);
    const data = paged.map((row: any) => {
      const invoice = invoiceMap.get(row.invoiceId);
      const earliestDue = new Date(row.earliest_due);
      return {
        invoiceId: row.invoiceId,
        invoiceNumber: invoice?.invoiceNumber ?? null,
        studentId: row.studentId,
        studentName: studentNameMap.get(row.studentId) || 'Unknown Student',
        ...studentIdentityMap.get(row.studentId),
        dueDate: earliestDue.toISOString().slice(0, 10),
        // المبلغ المذكَّر به هو المتأخر فقط
        overdueAmount: this.decimalToNumber(row.overdue_amount),
        overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
        balanceAmount: invoice ? this.decimalToNumber(invoice.balanceAmount) : null,
        balanceLabelAr: 'إجمالي رصيد الفاتورة (يشمل أقساطًا قادمة)',
        daysOverdue: Math.max(
          0,
          Math.floor((win.dateOnly.getTime() - this.startOfDay(earliestDue).getTime()) / 86400000),
        ),
        status: invoice?.status ?? null,
      };
    });
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      asOfDate: win.date,
      timeZone: win.timeZone,
      data,
    };
  }
  /**
   * Day close: control roles close anyone/school-wide; an Accountant
   * (the cashier at the desk) closes ONLY their own day.
   */
  resolveDayCloseCashier(user, requestedCashierUserId) {
    const roles = this.toRoleList(user);
    if (roles.some((role) => FINANCE_CONTROL_ROLES.includes(role))) {
      return requestedCashierUserId || undefined;
    }
    if (roles.includes('Accountant')) {
      if (requestedCashierUserId && requestedCashierUserId !== user?.id) {
        throw new ForbiddenException('المحاسب يغلق يومه هو فقط');
      }
      return user?.id;
    }
    throw new ForbiddenException('You are not allowed to perform finance control actions');
  }
  async getDayCloseSummary(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const cashierUserId = this.resolveDayCloseCashier(user, query.cashierUserId);
    return this.buildDayCloseSummary(scopedSchoolId, query.date, cashierUserId);
  }
  async closeDay(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    dto = { ...dto, cashierUserId: this.resolveDayCloseCashier(user, dto.cashierUserId) };
    const timeZone = await resolveSchoolTimeZone(this.prisma, scopedSchoolId);
    const win = schoolWindowForDate(String(dto.date).slice(0, 10), timeZone);
    const cashierKey = dto.cashierUserId || '';
    return this.prisma.$transaction(async (tx) => {
      if (typeof tx.$executeRaw === 'function') {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fee-day-close:${scopedSchoolId}:${win.date}:${cashierKey}`}, 0))`;
      }
      const existing = await tx.feeDayCloseSnapshots.findFirst({
        where: { schoolId: scopedSchoolId, closeDate: win.dateOnly, cashierKey },
      });
      if (existing) {
        // Never overwrite another close snapshot silently.
        throw new ConflictException(
          dto.cashierUserId
            ? 'هذا الكاشير أغلق يومه بالفعل؛ الإغلاق السابق محفوظ ولا يُستبدل'
            : 'اليوم مغلق على مستوى المدرسة بالفعل؛ الإغلاق السابق محفوظ ولا يُستبدل',
        );
      }
      if (dto.cashierUserId) {
        const schoolWide = await tx.feeDayCloseSnapshots.findFirst({
          where: { schoolId: scopedSchoolId, closeDate: win.dateOnly, cashierKey: '' },
        });
        if (schoolWide) {
          throw new ConflictException('اليوم مغلق على مستوى المدرسة، لا يمكن إغلاق كاشير بعده');
        }
      }
      const summary = await this.buildDayCloseSummary(
        scopedSchoolId,
        win.date,
        dto.cashierUserId,
      );
      const snapshot = await tx.feeDayCloseSnapshots.create({
        data: {
          schoolId: scopedSchoolId,
          closeDate: win.dateOnly,
          cashierUserId: dto.cashierUserId || null,
          cashierKey,
          currency: summary.currency ?? null,
          closedBy: user?.id || null,
          paymentsCount: summary.paymentsCount,
          paymentsTotal: this.toDecimal(summary.paymentsTotal),
          reversalsCount: summary.reversalsCount,
          reversalsTotal: this.toDecimal(summary.reversalsTotal),
          adjustmentsCount: summary.adjustmentsCount,
          netMovement: this.toDecimal(summary.netMovement),
          meta: {
            byMethod: summary.byMethod,
            expectedCashTotal: summary.expectedCashTotal,
            cashCollectedTotal: summary.cashCollectedTotal,
            cashReversalsTotal: summary.cashReversalsTotal,
            cashExpensesTotal: summary.cashExpensesTotal,
            nonCashAdjustmentsNet: summary.nonCashAdjustmentsNet,
            timeZone,
            closedAt: new Date().toISOString(),
          },
        },
      });
      return {
        closeDate: win.date,
        snapshotId: snapshot.id,
        ...summary,
      };
    });
  }
  async getExceptions(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    const today = win.dateOnly;
    const [overdueRows, lockedWithBalance, recentReversals, payments] = await Promise.all([
      this.prisma.$queryRaw(
        Prisma.sql`
          SELECT o."invoiceId", o."studentId", SUM(o.amount) AS overdue_amount,
                 MIN(o."dueDate") AS earliest_due
          FROM (${obligationsSql({ schoolId: scopedSchoolId })}) o
          WHERE o."dueDate" < ${today}::date
          GROUP BY o."invoiceId", o."studentId"
          ORDER BY earliest_due ASC
          LIMIT 100`,
      ),
      this.prisma.feeInvoices.findMany({
        where: {
          schoolId: scopedSchoolId,
          isLocked: true,
          isVoided: false,
          balanceAmount: { gt: this.toDecimal(0) },
        },
        orderBy: [{ updatedAt: 'desc' }],
        take: 100,
      }),
      this.prisma.feePaymentReversals.findMany({
        where: { schoolId: scopedSchoolId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.feePayments.findMany({
        where: {
          schoolId: scopedSchoolId,
          paymentDate: { gte: this.addDays(today, -30) },
        },
        include: { allocations: true },
        orderBy: { paymentDate: 'desc' },
        take: 200,
      }),
    ]);
    const mismatchPayments = payments.filter((payment) => {
      const allocated = payment.allocations.reduce(
        (sum, item) => sum + this.decimalToNumber(item.amount),
        0,
      );
      const activeAmount =
        this.decimalToNumber(payment.amount) - this.decimalToNumber(payment.reversedAmount);
      return this.toMoney(allocated) !== this.toMoney(activeAmount);
    });
    const rows = [
      ...overdueRows.map((item: any) => ({
        type: 'OVERDUE_BALANCE',
        severity: 'High',
        referenceId: item.invoiceId,
        invoiceId: item.invoiceId,
        studentId: item.studentId,
        createdAt: new Date(item.earliest_due).toISOString(),
        message: 'متأخرات مستحقة قبل اليوم على هذه الفاتورة',
        meta: {
          dueDate: new Date(item.earliest_due).toISOString().slice(0, 10),
          overdueAmount: this.decimalToNumber(item.overdue_amount),
          overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
        },
      })),
      ...lockedWithBalance.map((item) => ({
        type: 'LOCKED_WITH_BALANCE',
        severity: 'Medium',
        referenceId: item.id,
        invoiceId: item.id,
        studentId: item.studentId,
        createdAt: item.updatedAt.toISOString(),
        message: `Locked invoice ${item.invoiceNumber} still has outstanding balance`,
        meta: {
          invoiceNumber: item.invoiceNumber,
          balance: this.decimalToNumber(item.balanceAmount),
        },
      })),
      ...recentReversals.map((item) => ({
        type: 'PAYMENT_REVERSAL',
        severity: 'Medium',
        referenceId: item.id,
        invoiceId: item.invoiceId,
        studentId: item.studentId,
        createdAt: item.createdAt.toISOString(),
        message: 'Recent payment reversal requires finance follow-up',
        meta: {
          paymentId: item.paymentId,
          amount: this.decimalToNumber(item.amount),
          reason: item.reason,
        },
      })),
      ...mismatchPayments.map((item) => ({
        type: 'ALLOCATION_MISMATCH',
        severity: 'High',
        referenceId: item.id,
        invoiceId: item.invoiceId,
        studentId: item.studentId,
        createdAt: item.paymentDate.toISOString(),
        message: 'Payment allocation mismatch detected',
        meta: {
          paymentId: item.id,
          receiptNumber: item.receiptNumber,
        },
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const total = rows.length;
    const data = rows.slice((page - 1) * limit, (page - 1) * limit + limit);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data,
    };
  }
  async getInvoiceTimeline(invoiceId, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const invoice = await this.prisma.feeInvoices.findFirst({
      where: { id: invoiceId, schoolId: scopedSchoolId },
      include: {
        installments: { orderBy: { sequenceNo: 'asc' } },
        payments: {
          orderBy: { paymentDate: 'asc' },
          include: {
            allocations: true,
            reversals: { orderBy: { createdAt: 'asc' } },
          },
        },
        adjustments: { orderBy: { effectiveDate: 'asc' } },
      },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    const timeline: Array<{
      eventType: string;
      eventDate: string;
      amount: number;
      reference: string;
      details: Record<string, unknown>;
    }> = [];
    timeline.push({
      eventType: 'INVOICE_CREATED',
      eventDate: invoice.createdAt.toISOString(),
      amount: this.decimalToNumber(invoice.totalAmount),
      reference: invoice.invoiceNumber,
      details: { status: invoice.status },
    });
    for (const installment of invoice.installments) {
      timeline.push({
        eventType: 'INSTALLMENT_DUE',
        eventDate: installment.dueDate.toISOString(),
        amount: this.decimalToNumber(installment.amount),
        reference: installment.id,
        details: {
          sequenceNo: installment.sequenceNo,
          status: installment.status,
        },
      });
    }
    for (const payment of invoice.payments) {
      timeline.push({
        eventType: 'PAYMENT_POSTED',
        eventDate: payment.paymentDate.toISOString(),
        amount: this.decimalToNumber(payment.amount),
        reference: payment.receiptNumber,
        details: {
          paymentId: payment.id,
          method: payment.method,
          reversedAmount: this.decimalToNumber(payment.reversedAmount),
        },
      });
      for (const reversal of payment.reversals) {
        timeline.push({
          eventType: 'PAYMENT_REVERSED',
          eventDate: reversal.createdAt.toISOString(),
          amount: this.decimalToNumber(reversal.amount),
          reference: reversal.id,
          details: {
            paymentId: payment.id,
            reason: reversal.reason,
          },
        });
      }
    }
    for (const adjustment of invoice.adjustments) {
      timeline.push({
        eventType: 'ADJUSTMENT',
        eventDate: adjustment.effectiveDate.toISOString(),
        amount: this.decimalToNumber(adjustment.amount),
        reference: adjustment.id,
        details: {
          type: adjustment.type,
          reason: adjustment.reason,
        },
      });
    }
    timeline.sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());
    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      timeline,
    };
  }
  async getStudentLedger(studentId, query, user, schoolId, allowStudentAudience = false) {
    const scopedSchoolId = allowStudentAudience
      ? schoolId || user?.schoolId
      : this.resolveSchoolScope(user, schoolId);
    if (!scopedSchoolId) throw new BadRequestException('School scope is required');
    const page = query.page || 1;
    const limit = query.limit || 20;
    const from = query.dateFrom ? this.startOfDay(new Date(query.dateFrom)) : undefined;
    const to = query.dateTo ? this.endOfDay(new Date(query.dateTo)) : undefined;
    const invoices = await this.prisma.feeInvoices.findMany({
      where: {
        schoolId: scopedSchoolId,
        studentId,
        isVoided: false,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      },
      include: {
        payments: { where: { schoolId: scopedSchoolId }, include: { reversals: { where: { schoolId: scopedSchoolId } } } },
        adjustments: { where: { schoolId: scopedSchoolId } },
      },
      orderBy: { issueDate: 'asc' },
    });
    let runningBalance = new Prisma.Decimal(0);
    let invoicedTotal = new Prisma.Decimal(0);
    let paidTotal = new Prisma.Decimal(0);
    const entries: Array<{
      id: string;
      date: Date;
      entryType: 'INVOICE' | 'PAYMENT' | 'ADJUSTMENT' | 'REVERSAL';
      direction: 'DEBIT' | 'CREDIT';
      amount: Prisma.Decimal;
      balanceAfter: number;
      reference: string;
      note: string;
    }> = [];
    for (const invoice of invoices) {
      const invoiceAmount = originalInvoiceAmount(invoice);
      invoicedTotal = invoicedTotal.plus(invoiceAmount);
      entries.push({
        id: `inv-${invoice.id}`,
        date: invoice.issueDate,
        entryType: 'INVOICE',
        direction: 'DEBIT',
        amount: invoiceAmount,
        balanceAfter: 0,
        reference: invoice.invoiceNumber,
        note: invoice.title,
      });
      for (const p of invoice.payments) {
        const amount = new Prisma.Decimal(p.amount);
        paidTotal = paidTotal.plus(amount);
        entries.push({
          id: `pay-${p.id}`,
          date: p.paymentDate,
          entryType: 'PAYMENT',
          direction: 'CREDIT',
          amount,
          balanceAfter: 0,
          reference: p.receiptNumber || p.referenceNo || p.idempotencyKey,
          note: p.note || `Payment via ${p.method}`,
        });
        for (const reversal of p.reversals) {
          paidTotal = paidTotal.minus(reversal.amount);
          entries.push({
            id: `rev-${reversal.id}`,
            date: reversal.createdAt,
            entryType: 'REVERSAL',
            direction: 'DEBIT',
            amount: new Prisma.Decimal(reversal.amount),
            balanceAfter: 0,
            reference: p.receiptNumber || p.referenceNo || p.idempotencyKey,
            note: reversal.reason,
          });
        }
      }
      for (const a of invoice.adjustments) {
        const meta =
          a.auditMeta && typeof a.auditMeta === 'object' ? (a.auditMeta as any) : null;
        const applied =
          a.type === 'Credit' && typeof meta?.appliedToInvoiceAmount === 'number'
            ? new Prisma.Decimal(meta.appliedToInvoiceAmount)
            : new Prisma.Decimal(a.amount);
        const excess =
          a.type === 'Credit' && typeof meta?.excessCreditAmount === 'number'
            ? new Prisma.Decimal(meta.excessCreditAmount)
            : new Prisma.Decimal(0);
        const isCreditApplied = meta?.action === 'STUDENT_CREDIT_APPLIED';
        // Applying held credit settles the invoice with money already
        // counted when the credit was created: net statement balance is
        // unchanged, and it is not a discount on the invoiced total.
        if (!isCreditApplied) {
          invoicedTotal =
            a.type === 'Credit' ? invoicedTotal.minus(applied) : invoicedTotal.plus(applied);
        }
        if (applied.gt(0)) {
          entries.push({
            id: `adj-${a.id}`,
            date: a.effectiveDate,
            entryType: isCreditApplied ? ('STUDENT_CREDIT_APPLIED' as any) : 'ADJUSTMENT',
            direction: a.type === 'Credit' ? 'CREDIT' : 'DEBIT',
            amount: applied,
            balanceAfter: 0,
            reference: isCreditApplied ? 'تطبيق رصيد دائن' : a.type,
            note: a.reason,
          });
        }
        if (excess.gt(0)) {
          entries.push({
            id: `credit-${a.id}`,
            date: a.effectiveDate,
            entryType: 'STUDENT_CREDIT' as any,
            direction: 'CREDIT',
            amount: excess,
            balanceAfter: 0,
            reference: 'رصيد دائن للطالب',
            note: `فائض تسوية دائنة حُفظ رصيدًا دائنًا ظاهرًا: ${a.reason}`,
          });
        }
      }
    }
    // Standalone student credits (paid activity cancelled, unapplied
    // gateway payment) appear in the statement; adjustment excess already
    // appeared above and is not double-counted.
    const standaloneCredits = this.prisma.feeStudentCredits?.findMany
      ? await this.prisma.feeStudentCredits.findMany({
          where: {
            schoolId: scopedSchoolId,
            studentId,
            sourceType: { not: 'ADJUSTMENT_EXCESS' },
          },
          orderBy: { createdAt: 'asc' },
        })
      : [];
    for (const credit of standaloneCredits) {
      entries.push({
        id: `scredit-${credit.id}`,
        date: credit.createdAt,
        entryType: 'STUDENT_CREDIT' as any,
        direction: 'CREDIT',
        amount: new Prisma.Decimal(credit.amount),
        balanceAfter: 0,
        reference: 'رصيد دائن للطالب',
        note: credit.reason,
      });
    }
    const order = { INVOICE: 0, ADJUSTMENT: 1, PAYMENT: 2, REVERSAL: 3, STUDENT_CREDIT: 4, STUDENT_CREDIT_APPLIED: 5 };
    entries.sort((a, b) => a.date.getTime() - b.date.getTime() || order[a.entryType] - order[b.entryType] || a.id.localeCompare(b.id));
    for (const entry of entries) {
      if ((entry.entryType as string) !== 'STUDENT_CREDIT_APPLIED') {
        runningBalance = entry.direction === 'DEBIT' ? runningBalance.plus(entry.amount) : runningBalance.minus(entry.amount);
      }
      entry.balanceAfter = runningBalance.toNumber();
    }
    const filtered = entries
      .filter((entry) => (!from || entry.date >= from) && (!to || entry.date <= to))
      .reverse();
    const total = filtered.length;
    const data = filtered.slice((page - 1) * limit, (page - 1) * limit + limit).map((entry) => ({
      ...entry,
      amount: entry.amount.toNumber(),
      date: entry.date.toISOString(),
    }));
    const win = await schoolWindowFor(this.prisma, scopedSchoolId);
    const [outstanding, creditTotal, overdue] = await Promise.all([
      outstandingTotal(this.prisma, {
        schoolId: scopedSchoolId,
        studentId,
        academicYearId: query.academicYearId || undefined,
      }),
      studentCreditTotal(this.prisma, scopedSchoolId, studentId),
      overdueSummary(
        this.prisma,
        {
          schoolId: scopedSchoolId,
          studentId,
          academicYearId: query.academicYearId || undefined,
        },
        win.dateOnly,
      ),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      scopeLabelAr: query.academicYearId
        ? 'كشف الطالب (سنة دراسية محددة)'
        : FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
      academicYearId: query.academicYearId || null,
      // صافي الكشف = المستحق ناقص الرصيد الدائن، باسم صريح مختلف
      balance: runningBalance.toNumber(),
      balanceLabelAr: 'صافي كشف الطالب (المستحق ناقص الرصيد الدائن)',
      outstandingAmount: outstanding,
      outstandingLabelAr: query.academicYearId
        ? 'المستحق على الطالب (السنة المحددة)'
        : FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
      studentCreditAmount: creditTotal,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      overdueAmount: overdue.overdueTotal,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayAmount: overdue.dueTodayTotal,
      totalInvoiced: invoicedTotal.toNumber(),
      totalPaid: paidTotal.toNumber(),
      definitions: FINANCE_DEFINITIONS,
      data,
    };
  }
  async getParentChildrenFinanceOverview(parentUserId: string, schoolId: string) {
    const links = await this.prisma.parentStudents.findMany({
      where: { parentId: parentUserId, schoolId },
      include: {
        students: {
          include: {
            users: { select: { fullName: true, nameAr: true } },
          },
        },
      },
    });
    const win = await schoolWindowFor(this.prisma, schoolId);
    const children = await Promise.all(
      links
        .filter((link) => Boolean(link.studentId && link.students))
        .map(async (link) => {
          const studentId = link.studentId as string;
          const [invoiceAgg, overdue, outstanding, credit, invoicesCount] =
            await Promise.all([
              this.prisma.feeInvoices.aggregate({
                where: { schoolId, studentId, isVoided: false },
                _sum: { paidAmount: true, totalAmount: true },
              }),
              overdueSummary(this.prisma, { schoolId, studentId }, win.dateOnly),
              outstandingTotal(this.prisma, { schoolId, studentId }),
              studentCreditTotal(this.prisma, schoolId, studentId),
              this.prisma.feeInvoices.count({
                where: { schoolId, studentId, isVoided: false },
              }),
            ]);
          return {
            studentId,
            studentName: link.students?.users?.fullName || 'Unknown Student',
            studentNameAr: link.students?.users?.nameAr || null,
            studentCode: link.students?.studentCode || null,
            invoicesCount,
            overdueCount: overdue.overdueInvoices,
            overdueAmount: overdue.overdueTotal,
            overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
            dueTodayAmount: overdue.dueTodayTotal,
            totalAmount: this.decimalToNumber(invoiceAgg._sum.totalAmount || 0),
            paidAmount: this.decimalToNumber(invoiceAgg._sum.paidAmount || 0),
            // إجمالي المستحق (كل السنوات) — لا يُخصم منه الرصيد الدائن
            balanceAmount: outstanding,
            balanceScopeLabelAr: FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
            studentCreditAmount: credit,
            studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
          };
        }),
    );
    return {
      totalChildren: children.length,
      asOfDate: win.date,
      timeZone: win.timeZone,
      children,
    };
  }
  async getAudienceFinanceSummary(studentId: string, schoolId: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const [invoiceAgg, overdue, openCount, installmentsAgg, outstanding, credit, nextRows] =
      await Promise.all([
        this.prisma.feeInvoices.aggregate({
          where: { schoolId, studentId, isVoided: false },
          _sum: { totalAmount: true, paidAmount: true },
          _count: { _all: true },
        }),
        overdueSummary(this.prisma, { schoolId, studentId }, win.dateOnly),
        this.prisma.feeInvoices.count({
          where: {
            schoolId,
            studentId,
            isVoided: false,
            balanceAmount: { gt: 0 },
          },
        }),
        this.prisma.feeInstallments.aggregate({
          where: { schoolId, invoice: { studentId, isVoided: false } },
          _sum: { balance: true },
          _count: { _all: true },
        }),
        outstandingTotal(this.prisma, { schoolId, studentId }),
        studentCreditTotal(this.prisma, schoolId, studentId),
        this.prisma.$queryRaw(
          Prisma.sql`
            SELECT amount, "dueDate" FROM (${obligationsSql({ schoolId, studentId })}) o
            WHERE o."dueDate" >= ${win.dateOnly}::date
            ORDER BY o."dueDate" ASC, o.amount ASC LIMIT 1`,
        ),
      ]);
    const next = (nextRows as any[])[0];
    return {
      asOfDate: win.date,
      timeZone: win.timeZone,
      scopeLabelAr: FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
      invoicesCount: invoiceAgg._count._all,
      openInvoicesCount: openCount,
      overdueInvoicesCount: overdue.overdueInvoices,
      overdueAmount: overdue.overdueTotal,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayAmount: overdue.dueTodayTotal,
      dueTodayLabelAr: FINANCE_DEFINITIONS.dueToday.labelAr,
      installmentsCount: installmentsAgg._count._all,
      totalAmount: this.decimalToNumber(invoiceAgg._sum.totalAmount || 0),
      paidAmount: this.decimalToNumber(invoiceAgg._sum.paidAmount || 0),
      balanceAmount: outstanding,
      studentCreditAmount: credit,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      installmentsBalanceAmount: this.decimalToNumber(installmentsAgg._sum.balance || 0),
      nextInstallment: next
        ? {
            amount: this.decimalToNumber(next.amount),
            dueDate: new Date(next.dueDate).toISOString().slice(0, 10),
            labelAr: FINANCE_DEFINITIONS.nextInstallment.labelAr,
          }
        : null,
    };
  }
  async listAudienceInvoices(
    studentId: string,
    query: QueryFinanceAudienceListDto,
    schoolId: string,
  ) {
    await this.assertStudentInSchool(studentId, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const where: any = {
      schoolId,
      studentId,
      isVoided: false,
      ...(query.status ? { status: query.status } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            issueDate: {
              ...(query.dateFrom ? { gte: this.startOfDay(new Date(query.dateFrom)) } : {}),
              ...(query.dateTo ? { lte: this.endOfDay(new Date(query.dateTo)) } : {}),
            },
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.feeInvoices.count({ where }),
      this.prisma.feeInvoices.findMany({
        where,
        include: {
          term: {
            select: { id: true, name: true, nameAr: true, startDate: true, endDate: true },
          },
          installments: { orderBy: { sequenceNo: 'asc' } },
        },
        orderBy: { issueDate: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data: rows.map((row) => ({
        id: row.id,
        invoiceNumber: row.invoiceNumber,
        status: row.status,
        termId: row.termId || null,
        termName: row.term?.name || null,
        termNameAr: row.term?.nameAr || null,
        issueDate: row.issueDate.toISOString(),
        dueDate: row.dueDate.toISOString(),
        totalAmount: this.decimalToNumber(row.totalAmount),
        paidAmount: this.decimalToNumber(row.paidAmount),
        balanceAmount: this.decimalToNumber(row.balanceAmount),
        overdue: this.isOverdueDate(row.dueDate, win.dateOnly) && this.decimalToNumber(row.balanceAmount) > 0,
      })),
    };
  }
  async getAudienceInvoiceDetails(studentId: string, invoiceId: string, schoolId: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const invoice = await this.prisma.feeInvoices.findFirst({
      where: { id: invoiceId, schoolId, studentId, isVoided: false },
      include: {
        term: {
          select: { id: true, name: true, nameAr: true, startDate: true, endDate: true },
        },
        installments: { orderBy: { sequenceNo: 'asc' } },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      termId: invoice.termId || null,
      termName: invoice.term?.name || null,
      termNameAr: invoice.term?.nameAr || null,
      paymentPolicyId: invoice.paymentPolicyId || null,
      paymentOptionId: invoice.paymentOptionId || null,
      paymentPlan: invoice.paymentScheduleSnapshot || null,
      issueDate: invoice.issueDate.toISOString(),
      dueDate: invoice.dueDate.toISOString(),
      totalAmount: this.decimalToNumber(invoice.totalAmount),
      paidAmount: this.decimalToNumber(invoice.paidAmount),
      balanceAmount: this.decimalToNumber(invoice.balanceAmount),
      installments: invoice.installments.map((item) => ({
        id: item.id,
        sequenceNo: item.sequenceNo,
        status: item.status,
        dueDate: item.dueDate.toISOString(),
        amount: this.decimalToNumber(item.amount),
        paidAmount: this.decimalToNumber(item.paidAmount),
        balance: this.decimalToNumber(item.balance),
        overdue: this.isOverdueDate(item.dueDate, win.dateOnly) && this.decimalToNumber(item.balance) > 0,
      })),
    };
  }
  async listAudienceInstallments(
    studentId: string,
    query: QueryFinanceAudienceListDto,
    schoolId: string,
  ) {
    await this.assertStudentInSchool(studentId, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const where: any = {
      schoolId,
      invoice: { studentId, isVoided: false },
      ...(query.status ? { status: query.status } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            dueDate: {
              ...(query.dateFrom ? { gte: this.startOfDay(new Date(query.dateFrom)) } : {}),
              ...(query.dateTo ? { lte: this.endOfDay(new Date(query.dateTo)) } : {}),
            },
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.feeInstallments.count({ where }),
      this.prisma.feeInstallments.findMany({
        where,
        include: { invoice: { select: { id: true, invoiceNumber: true } } },
        orderBy: { dueDate: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data: rows.map((row) => ({
        id: row.id,
        invoiceId: row.invoiceId,
        invoiceNumber: row.invoice.invoiceNumber,
        sequenceNo: row.sequenceNo,
        status: row.status,
        dueDate: row.dueDate.toISOString(),
        amount: this.decimalToNumber(row.amount),
        paidAmount: this.decimalToNumber(row.paidAmount),
        balance: this.decimalToNumber(row.balance),
        overdue: this.isOverdueDate(row.dueDate, win.dateOnly) && this.decimalToNumber(row.balance) > 0,
      })),
    };
  }
  async listAudiencePayments(
    studentId: string,
    query: QueryFinanceAudienceListDto,
    schoolId: string,
  ) {
    await this.assertStudentInSchool(studentId, schoolId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const where: any = {
      schoolId,
      studentId,
      ...(query.dateFrom || query.dateTo
        ? {
            paymentDate: {
              ...(query.dateFrom ? { gte: this.startOfDay(new Date(query.dateFrom)) } : {}),
              ...(query.dateTo ? { lte: this.endOfDay(new Date(query.dateTo)) } : {}),
            },
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.feePayments.count({ where }),
      this.prisma.feePayments.findMany({
        where,
        include: { invoice: { select: { invoiceNumber: true } } },
        orderBy: { paymentDate: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data: rows.map((row) => ({
        id: row.id,
        invoiceId: row.invoiceId,
        invoiceNumber: row.invoice.invoiceNumber,
        paymentDate: row.paymentDate.toISOString(),
        method: row.method,
        receiptNumber: row.receiptNumber,
        amount: this.decimalToNumber(row.amount),
        reversedAmount: this.decimalToNumber(row.reversedAmount),
        activeAmount: this.toMoney(
          this.decimalToNumber(row.amount) - this.decimalToNumber(row.reversedAmount),
        ),
        note: row.note || null,
      })),
    };
  }
  async getAudienceLedger(studentId: string, query: QueryStudentLedgerDto, schoolId: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    return this.getStudentLedger(
      studentId,
      query,
      { roles: ['Student'], schoolId },
      schoolId,
      true,
    );
  }
  async createParentPaymentIntent(
    parentUserId: string,
    schoolId: string,
    dto: CreateAudiencePaymentIntentDto,
  ) {
    if (!dto.studentId) {
      throw new BadRequestException('studentId is required for parent payment intent');
    }
    await this.assertParentChildLink(parentUserId, dto.studentId, schoolId);
    return this.createAudiencePaymentIntent(dto.studentId, schoolId, parentUserId, dto);
  }
  async getParentPaymentIntent(parentUserId: string, schoolId: string, intentId: string) {
    const intent = await this.getAudiencePaymentIntent(intentId, schoolId);
    await this.assertParentChildLink(parentUserId, intent.studentId, schoolId);
    return intent;
  }
  async confirmParentPaymentIntent(
    parentUserId: string,
    schoolId: string,
    intentId: string,
    dto: ConfirmAudiencePaymentIntentDto,
  ) {
    void parentUserId;
    void schoolId;
    void intentId;
    void dto;
    // Settlement is never self-service: only a verified gateway webhook
    // (DigitalTuitionCheckoutService.processGatewayWebhook) or a cashier
    // recording a manual payment may settle an invoice.
    throw new ForbiddenException(
      'تأكيد السداد الإلكتروني يتم تلقائيًا من بوابة الدفع بعد نجاح العملية، ولا يحتاج أي خطوة منك. إن خصم المبلغ ولم يظهر السداد، تواصل مع إدارة المدرسة.',
    );
  }
  async createStudentPaymentIntent(
    studentUserId: string,
    schoolId: string,
    dto: CreateAudiencePaymentIntentDto,
  ) {
    const studentId = await this.resolveStudentIdFromUser(studentUserId, schoolId);
    return this.createAudiencePaymentIntent(studentId, schoolId, studentUserId, dto);
  }
  async getStudentPaymentIntent(studentUserId: string, schoolId: string, intentId: string) {
    const studentId = await this.resolveStudentIdFromUser(studentUserId, schoolId);
    const intent = await this.getAudiencePaymentIntent(intentId, schoolId);
    if (intent.studentId !== studentId) {
      throw new ForbiddenException('You are not allowed to access this payment intent');
    }
    return intent;
  }
  async confirmStudentPaymentIntent(
    studentUserId: string,
    schoolId: string,
    intentId: string,
    dto: ConfirmAudiencePaymentIntentDto,
  ) {
    void studentUserId;
    void schoolId;
    void intentId;
    void dto;
    throw new ForbiddenException(
      'تأكيد السداد الإلكتروني يتم تلقائيًا من بوابة الدفع بعد نجاح العملية، ولا يحتاج أي خطوة منك. إن خصم المبلغ ولم يظهر السداد، تواصل مع إدارة المدرسة.',
    );
  }
  async resolveStudentIdFromUser(userId: string, schoolId: string) {
    const student = await this.prisma.students.findFirst({
      where: { userId, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException('Student account is not linked to active student profile');
    }
    return student.id;
  }
  async createAudiencePaymentIntent(
    studentId: string,
    schoolId: string,
    requestedByUserId: string,
    dto: CreateAudiencePaymentIntentDto,
  ) {
    await this.assertStudentInSchool(studentId, schoolId);
    await this.assertDateNotClosed((await schoolWindowFor(this.prisma, schoolId)).dateOnly, schoolId);
    const normalized = this.normalizeAudienceIntentInput(dto);
    const allocation = await this.buildAudienceAllocationPlan(
      schoolId,
      studentId,
      normalized.invoiceIds,
      normalized.installmentIds,
      normalized.amount,
    );
    const requestHash = this.hashText(
      JSON.stringify({
        studentId,
        invoiceIds: allocation.invoiceIds,
        installmentIds: allocation.installmentIds,
        amount: normalized.amount,
        method: normalized.method,
        channel: normalized.channel ?? null,
      }),
    );
    const existing = await this.prisma.feePaymentIntents.findFirst({
      where: { schoolId, createIdempotencyKey: normalized.idempotencyKey },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictException('Create idempotency key already used with different request');
      }
      return this.toAudiencePaymentIntentReadModel(existing);
    }
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const created = await this.prisma.feePaymentIntents.create({
      data: {
        schoolId,
        studentId,
        invoiceId: allocation.invoiceId,
        invoiceIds: allocation.invoiceIds,
        amount: this.toDecimal(normalized.amount),
        method: normalized.method,
        channel: normalized.channel ?? null,
        status: FeePaymentIntentStatus.PENDING,
        allocationPlan: allocation.plan,
        requestedByUserId,
        createIdempotencyKey: normalized.idempotencyKey,
        requestHash,
        note: normalized.note,
        expiresAt,
      },
    });
    return this.toAudiencePaymentIntentReadModel(created);
  }
  async getAudiencePaymentIntent(intentId: string, schoolId: string) {
    const intent = await this.prisma.feePaymentIntents.findFirst({
      where: { id: intentId, schoolId },
    });
    if (!intent) {
      throw new NotFoundException('Payment intent not found');
    }
    if (
      intent.status === FeePaymentIntentStatus.PENDING &&
      intent.expiresAt &&
      new Date(intent.expiresAt).getTime() <= Date.now()
    ) {
      const expired = await this.prisma.feePaymentIntents.update({
        where: { id: intent.id },
        data: {
          status: FeePaymentIntentStatus.EXPIRED,
          failedReason: intent.failedReason || 'Payment intent expired before confirmation',
        },
      });
      return this.toAudiencePaymentIntentReadModel(expired);
    }
    return this.toAudiencePaymentIntentReadModel(intent);
  }
  async confirmAudiencePaymentIntent(
    intentId: string,
    schoolId: string,
    studentId: string,
    requestedByUserId: string,
    dto: ConfirmAudiencePaymentIntentDto & { gatewayVerified?: boolean },
  ) {
    const confirmIdempotencyKey = dto.idempotencyKey.trim();
    if (!confirmIdempotencyKey) {
      throw new BadRequestException('Confirm idempotency key is required');
    }
    const now = new Date();
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const result = await this.prisma.$transaction(async (tx) => {
      // Serialize concurrent confirmations of the same intent (webhook
      // retries racing each other must settle exactly once).
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "_id" FROM "fee_payment_intents" WHERE "_id" = ${intentId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      }
      const intent = await tx.feePaymentIntents.findFirst({
        where: { id: intentId, schoolId, studentId },
      });
      if (!intent) {
        throw new NotFoundException('Payment intent not found');
      }
      if (
        intent.status === FeePaymentIntentStatus.CONFIRMED ||
        intent.status === FeePaymentIntentStatus.UNAPPLIED
      ) {
        return intent;
      }
      if (
        intent.confirmIdempotencyKey &&
        intent.confirmIdempotencyKey !== confirmIdempotencyKey &&
        intent.status !== FeePaymentIntentStatus.PENDING
      ) {
        throw new ConflictException(
          'Payment intent already confirmed with different idempotency key',
        );
      }
      const expired =
        intent.expiresAt && new Date(intent.expiresAt).getTime() <= now.getTime();
      if (expired && !dto.gatewayVerified) {
        return tx.feePaymentIntents.update({
          where: { id: intent.id },
          data: {
            status: FeePaymentIntentStatus.EXPIRED,
            failedReason: intent.failedReason || 'انتهى رابط الدفع قبل التأكيد',
          },
        });
      }
      if (
        intent.status !== FeePaymentIntentStatus.PENDING &&
        intent.status !== FeePaymentIntentStatus.EXPIRED &&
        intent.status !== FeePaymentIntentStatus.FAILED
      ) {
        throw new BadRequestException('Only pending payment intents can be confirmed');
      }
      // A gateway-verified payment that arrived after expiry (or after a
      // failure mark) is real money: settle what still can be settled and
      // hold the rest as a visible student credit. It never vanishes.
      const win = await schoolWindowFor(tx, schoolId, now);
      await this.assertDateNotClosed(win.dateOnly, schoolId, tx, null);
      const allocationPlan = this.parseAllocationPlan(intent.allocationPlan);
      if (!allocationPlan.length) {
        throw new BadRequestException('Payment intent allocation plan is invalid');
      }
      const invoiceIds = Array.from(
        new Set(
          allocationPlan
            .map((item) => item.invoiceId || intent.invoiceId)
            .filter(Boolean),
        ),
      ).sort();
      for (const invoiceId of invoiceIds) {
        await this.lockInvoiceRow(tx, invoiceId, schoolId);
      }
      const invoices = await tx.feeInvoices.findMany({
        where: { schoolId, studentId, id: { in: invoiceIds } },
        include: { installments: { orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }] } },
      });
      const invoiceMap = new Map(invoices.map((item: any) => [item.id, item]));
      const intentAmount = this.toMoney(this.decimalToNumber(intent.amount));
      let remaining = intentAmount;
      const paymentIds: string[] = [];
      // Group plan by invoice, preserving installment-level targeting.
      const byInvoice = new Map<string, typeof allocationPlan>();
      for (const item of allocationPlan) {
        const invoiceId = item.invoiceId || intent.invoiceId;
        byInvoice.set(invoiceId, [...(byInvoice.get(invoiceId) || []), item]);
      }
      for (const [invoiceId, items] of byInvoice.entries()) {
        if (remaining <= 0) break;
        const invoice: any = invoiceMap.get(invoiceId);
        const planned = this.toMoney(items.reduce((sum, i) => sum + i.amount, 0));
        if (!invoice || invoice.isVoided || invoice.isLocked) continue;
        const balance = Math.max(0, this.decimalToNumber(invoice.balanceAmount));
        let applicable = Math.min(planned, balance, remaining);
        if (applicable <= 0) continue;
        // Installment-targeted items cap at each installment's balance;
        // any shortfall inside this invoice falls back to auto-allocation
        // over its other unpaid installments.
        const targeted = items.filter((i) => i.installmentId);
        let allocations: Array<{ installmentId: string; amount: number }> = [];
        if (targeted.length && invoice.installments.length) {
          let left = applicable;
          for (const item of targeted) {
            if (left <= 0) break;
            const inst = invoice.installments.find((i: any) => i.id === item.installmentId);
            if (!inst) continue;
            const take = Math.min(item.amount, this.decimalToNumber(inst.balance), left);
            if (take > 0) {
              allocations.push({ installmentId: inst.id, amount: this.toMoney(take) });
              left = this.toMoney(left - take);
            }
          }
          if (left > 0) {
            const targetedIds = new Set(allocations.map((a) => a.installmentId));
            const rest = invoice.installments.filter(
              (i: any) => !targetedIds.has(i.id) && this.decimalToNumber(i.balance) > 0,
            );
            try {
              allocations = [...allocations, ...this.autoAllocate(rest, left)];
            } catch {
              applicable = this.toMoney(applicable - left);
            }
          }
        }
        applicable = this.toMoney(applicable);
        if (applicable <= 0) continue;
        const paymentIdempotencyKey = `aud-${this.hashText(
          `${schoolId}:${intent.id}:${invoice.id}`,
        ).slice(0, 40)}`;
        let payment = await tx.feePayments.findFirst({
          where: { schoolId, idempotencyKey: paymentIdempotencyKey },
        });
        if (!payment) {
          const receiptNumber = await this.generateReceiptNumber(tx, schoolId);
          payment = await tx.feePayments.create({
            data: {
              schoolId,
              invoiceId: invoice.id,
              studentId,
              paymentDate: now,
              receiptNumber,
              amount: this.toDecimal(applicable),
              currency: invoice.currency || currency,
              method: intent.method,
              channel: (intent as any).channel ?? null,
              note: dto.note || intent.note,
              idempotencyKey: paymentIdempotencyKey,
              referenceNo: dto.providerReference || intent.providerReference,
              receivedByUserId:
                requestedByUserId && requestedByUserId !== 'system-webhook'
                  ? requestedByUserId
                  : null,
              auditMeta: {
                action: 'AUDIENCE_PAYMENT_CONFIRMED',
                intentId: intent.id,
                byUserId: requestedByUserId,
                confirmIdempotencyKey,
                providerReference: dto.providerReference || null,
                confirmedAt: now.toISOString(),
                invoiceId: invoice.id,
                gatewayVerified: Boolean(dto.gatewayVerified),
                settledAfterExpiry: Boolean(expired),
              },
            },
          });
          await this.tryCreatePaymentLedgerJournal(tx, {
            payment,
            invoice,
            user: { id: requestedByUserId },
            schoolId,
            sourceEventType: 'CONFIRMED',
          });
          await this.applyPaymentAllocations(
            tx,
            invoice.id,
            payment.id,
            applicable,
            allocations,
            schoolId,
          );
          await this.recomputeInvoiceState(tx, invoice.id, schoolId);
          await this.snapshotPaymentReceipt(tx, payment.id, invoice.id, schoolId);
        }
        paymentIds.push(payment.id);
        remaining = this.toMoney(remaining - applicable);
      }
      let studentCredit: any = null;
      if (remaining > 0) {
        studentCredit = await this.createStudentCredit(tx, {
          schoolId,
          studentId,
          amount: remaining,
          currency,
          sourceType: 'GATEWAY_UNAPPLIED',
          sourceId: intent.id,
          sourceKey: `gateway-unapplied:${intent.id}`,
          reason:
            'دفعة إلكترونية مؤكدة من البوابة لم يمكن تطبيقها كاملة على الفواتير المقصودة (مسددة أو ملغاة أو مقفلة)، فحُفظت رصيدًا دائنًا ظاهرًا للطالب',
          user: { id: requestedByUserId },
          debitMappingKey: 'PAYMENT_CLEARING',
          debitFallbackCode: '1300',
          auditMeta: { intentId: intent.id, providerReference: dto.providerReference || null },
        });
      }
      const appliedAmount = this.toMoney(intentAmount - remaining);
      return tx.feePaymentIntents.update({
        where: { id: intent.id },
        data: {
          status:
            appliedAmount > 0
              ? FeePaymentIntentStatus.CONFIRMED
              : FeePaymentIntentStatus.UNAPPLIED,
          confirmIdempotencyKey,
          confirmedPaymentId: paymentIds[0] || null,
          confirmedPaymentIds: Array.from(new Set(paymentIds)),
          confirmedAt: now,
          providerReference: dto.providerReference || intent.providerReference,
          note: dto.note || intent.note,
          failedReason:
            remaining > 0
              ? `UNAPPLIED_CREDIT:${remaining.toFixed(2)}:${studentCredit?.id ?? ''}`
              : null,
        },
      });
    });
    return this.toAudiencePaymentIntentReadModel(result);
  }
  normalizeAudienceIntentInput(dto: CreateAudiencePaymentIntentDto) {
    const idempotencyKey = dto.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Create idempotency key is required');
    }
    const amount = this.toMoney(Number(dto.amount || 0));
    if (!amount || amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }
    const invoiceIds = Array.from(
      new Set(
        [...(dto.invoiceIds || []), ...(dto.invoiceId ? [dto.invoiceId] : [])].filter(Boolean),
      ),
    ).sort();
    const installmentIds = Array.from(new Set((dto.installmentIds || []).filter(Boolean))).sort();
    if (invoiceIds.length && installmentIds.length) {
      throw new BadRequestException('Use either invoiceIds or installmentIds, not both');
    }
    if (!invoiceIds.length && installmentIds.length === 0) {
      throw new BadRequestException('Either invoiceId, invoiceIds, or installmentIds is required');
    }
    return {
      invoiceId: invoiceIds[0],
      invoiceIds,
      installmentIds,
      amount,
      method: dto.method,
      channel: dto.channel?.trim() || undefined,
      idempotencyKey,
      note: dto.note?.trim() || undefined,
    };
  }
  async buildAudienceAllocationPlan(
    schoolId: string,
    studentId: string,
    invoiceIds: string[] | undefined,
    installmentIds: string[],
    amount: number,
  ) {
    const selectedInvoiceIds = Array.from(new Set((invoiceIds || []).filter(Boolean)));
    if (selectedInvoiceIds.length) {
      const invoices: any[] = await this.prisma.feeInvoices.findMany({
        where: {
          schoolId,
          studentId,
          isVoided: false,
          id: { in: selectedInvoiceIds },
        },
        orderBy: [{ dueDate: 'asc' }, { issueDate: 'asc' }, { createdAt: 'asc' }],
      });
      if (invoices.length !== selectedInvoiceIds.length) {
        throw new NotFoundException('Invoice not found for selected student');
      }
      invoices.forEach((invoice) => this.ensureInvoiceWritable(invoice));
      const totalPayable = this.toMoney(
        invoices.reduce(
          (sum, item) => sum + Math.max(0, this.decimalToNumber(item.balanceAmount)),
          0,
        ),
      );
      if (amount > totalPayable) {
        throw new BadRequestException('مبلغ السداد أكبر من إجمالي المستحق على الفواتير المختارة');
      }
      // Partial payment is supported: allocate in due-date order.
      const plan: Array<{ invoiceId: string; amount: number }> = [];
      let remaining = this.toMoney(amount);
      for (const invoice of invoices) {
        if (remaining <= 0) break;
        const balance = Math.max(0, this.decimalToNumber(invoice.balanceAmount));
        const take = Math.min(balance, remaining);
        if (take <= 0) continue;
        plan.push({ invoiceId: invoice.id, amount: this.toMoney(take) });
        remaining = this.toMoney(remaining - take);
      }
      if (remaining > 0 || !plan.length) {
        throw new BadRequestException('لا يوجد رصيد قابل للسداد على الفواتير المختارة');
      }
      return {
        invoiceId: plan[0].invoiceId,
        invoiceIds: plan.map((item) => item.invoiceId),
        installmentIds: [],
        plan,
      };
    }
    // Installment-targeted: resolve each installment's own invoice.
    const installments = await this.prisma.feeInstallments.findMany({
      where: {
        schoolId,
        ...(installmentIds.length ? { id: { in: installmentIds } } : {}),
        invoice: { studentId, isVoided: false },
      },
      include: { invoice: true },
      orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }],
    });
    if (installmentIds.length && installments.length !== installmentIds.length) {
      throw new NotFoundException('أحد الأقساط المختارة غير موجود لهذا الطالب في هذه المدرسة');
    }
    const payable = installments.filter(
      (item: any) => this.decimalToNumber(item.balance) > 0 && !item.invoice.isLocked,
    );
    if (!payable.length) {
      throw new BadRequestException('لا توجد أقساط قابلة للسداد في الاختيار');
    }
    const totalPayable = this.toMoney(
      payable.reduce((sum: number, item: any) => sum + this.decimalToNumber(item.balance), 0),
    );
    if (amount > totalPayable) {
      throw new BadRequestException('مبلغ السداد أكبر من رصيد الأقساط المختارة');
    }
    const plan: Array<{ invoiceId: string; installmentId: string; amount: number }> = [];
    let remaining = this.toMoney(amount);
    for (const installment of payable) {
      if (remaining <= 0) break;
      const take = Math.min(this.decimalToNumber(installment.balance), remaining);
      if (take <= 0) continue;
      plan.push({
        invoiceId: installment.invoiceId,
        installmentId: installment.id,
        amount: this.toMoney(take),
      });
      remaining = this.toMoney(remaining - take);
    }
    if (remaining > 0) {
      throw new BadRequestException('تعذر تخصيص مبلغ السداد على الأقساط المختارة');
    }
    return {
      invoiceId: plan[0].invoiceId,
      invoiceIds: Array.from(new Set(plan.map((item) => item.invoiceId))),
      installmentIds: plan.map((item) => item.installmentId),
      plan,
    };
  }
  parseAllocationPlan(value: any) {
    if (!Array.isArray(value)) return [];
    const normalized: Array<{ invoiceId?: string; installmentId?: string; amount: number }> = [];
    for (const item of value) {
      if (!item || (typeof item.installmentId !== 'string' && typeof item.invoiceId !== 'string'))
        continue;
      const amount = this.toMoney(Number(item.amount || 0));
      if (amount <= 0) continue;
      normalized.push({
        invoiceId: typeof item.invoiceId === 'string' ? item.invoiceId : undefined,
        installmentId: typeof item.installmentId === 'string' ? item.installmentId : undefined,
        amount,
      });
    }
    return normalized;
  }
  toAudiencePaymentIntentReadModel(intent) {
    const invoiceIds = Array.isArray(intent.invoiceIds) ? intent.invoiceIds.filter(Boolean) : [];
    const confirmedPaymentIds = Array.isArray(intent.confirmedPaymentIds)
      ? intent.confirmedPaymentIds.filter(Boolean)
      : [];
    return {
      id: intent.id,
      schoolId: intent.schoolId,
      studentId: intent.studentId,
      invoiceId: intent.invoiceId,
      invoiceIds,
      amount: this.decimalToNumber(intent.amount),
      method: intent.method,
      status: intent.status,
      allocationPlan: this.parseAllocationPlan(intent.allocationPlan),
      note: intent.note || null,
      providerReference: intent.providerReference || null,
      createIdempotencyKey: intent.createIdempotencyKey,
      confirmIdempotencyKey: intent.confirmIdempotencyKey || null,
      confirmedPaymentId: intent.confirmedPaymentId || null,
      confirmedPaymentIds,
      confirmedAt: intent.confirmedAt ? intent.confirmedAt.toISOString() : null,
      expiresAt: intent.expiresAt ? intent.expiresAt.toISOString() : null,
      failedReason: intent.failedReason || null,
      unappliedCreditAmount: (() => {
        const match = /^UNAPPLIED_CREDIT:([0-9.]+):/.exec(intent.failedReason || '');
        return match ? Number(match[1]) : 0;
      })(),
      statusLabelAr:
        intent.status === 'UNAPPLIED'
          ? 'دفعة مؤكدة محفوظة رصيدًا دائنًا للطالب — لم تُطبق على فاتورة'
          : intent.status === 'CONFIRMED'
            ? 'مسددة ومطبقة على الفواتير'
            : intent.status === 'EXPIRED'
              ? 'انتهى رابط الدفع'
              : intent.status === 'FAILED'
                ? 'فشلت عملية الدفع'
                : 'بانتظار إتمام الدفع',
      createdAt: intent.createdAt ? intent.createdAt.toISOString() : null,
      updatedAt: intent.updatedAt ? intent.updatedAt.toISOString() : null,
    };
  }
  async assertParentChildLink(parentUserId: string, studentId: string, schoolId: string) {
    const link = await this.prisma.parentStudents.findFirst({
      where: { parentId: parentUserId, studentId, schoolId },
      select: { id: true },
    });
    if (!link) {
      throw new ForbiddenException('You are not allowed to access this student finance account');
    }
  }
  hashText(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
  async buildDayCloseSummary(schoolId, date, cashierUserId) {
    const timeZone = await resolveSchoolTimeZone(this.prisma, schoolId);
    const dateStr =
      typeof date === 'string' ? date.slice(0, 10) : this.dateOnly(date);
    const win = schoolWindowForDate(dateStr, timeZone);
    const from = win.startUtc;
    const to = win.endUtc;
    const currency = await reportCurrency(this.prisma, schoolId);
    const collected = await collectedInPeriod(this.prisma, schoolId, from, to, {
      cashierUserId: cashierUserId || undefined,
      currency,
    });
    // Cash out of the drawer today: cash reversals that happened today
    // (including reversals of earlier payments) + posted cash expenses.
    const cashReversals = await this.prisma.feePaymentReversals.findMany({
      where: {
        schoolId,
        ...(currency ? { currency } : {}),
        createdAt: { gte: from, lt: to },
        payment: { method: 'Cash' },
      },
      include: { payment: { select: { receivedByUserId: true } } },
    });
    const cashReversalRows = cashierUserId
      ? cashReversals.filter(
          (r: any) => (r.reversedBy || r.payment?.receivedByUserId) === cashierUserId,
        )
      : cashReversals;
    const cashReversalsTotal = this.toMoney(
      cashReversalRows.reduce((sum: number, r: any) => sum + this.decimalToNumber(r.amount), 0),
    );
    let cashExpensesTotal = 0;
    let cashExpensesCount = 0;
    if (this.prisma.financeExpense?.findMany) {
      const expenses = await this.prisma.financeExpense.findMany({
        where: {
          schoolId,
          ...(currency ? { currency } : {}),
          status: 'POSTED',
          date: win.dateOnly,
          paymentMethod: { in: ['Cash', 'cash', 'CASH'] },
          ...(cashierUserId ? { createdBy: cashierUserId } : {}),
        },
        select: { amount: true },
      });
      cashExpensesCount = expenses.length;
      cashExpensesTotal = this.toMoney(
        expenses.reduce((sum: number, e: any) => sum + this.decimalToNumber(e.amount), 0),
      );
    }
    const adjustments = await this.prisma.feeAdjustments.findMany({
      where: { schoolId, ...(currency ? { currency } : {}), effectiveDate: win.dateOnly },
    });
    const creditAdjustments = this.toMoney(
      adjustments
        // Applying held student credit is a settlement, not a discount.
        .filter((a: any) => a.type === 'Credit' && a.auditMeta?.action !== 'STUDENT_CREDIT_APPLIED')
        .reduce((sum: number, a: any) => sum + this.decimalToNumber(a.amount), 0),
    );
    const debitAdjustments = this.toMoney(
      adjustments
        .filter((a: any) => a.type === 'Debit')
        .reduce((sum: number, a: any) => sum + this.decimalToNumber(a.amount), 0),
    );
    const cashCollected = this.toMoney(
      collected.byMethod
        .filter((r) => r.method === 'Cash')
        .reduce((sum, r) => sum + r.gross, 0),
    );
    // What the drawer should hold from today's movement (before opening
    // float): cash in - cash reversals out - cash expenses out. It may be
    // negative when a reversal/expense exceeds today's cash receipts;
    // clamping it to zero would hide a real shortage.
    const expectedCashTotal = this.toMoney(
      cashCollected - cashReversalsTotal - cashExpensesTotal,
    );
    return {
      date: win.date,
      timeZone,
      currency,
      cashierUserId: cashierUserId || null,
      scopeLabelAr: cashierUserId ? 'إغلاق كاشير واحد' : 'إغلاق المدرسة كلها',
      paymentsCount: collected.paymentsCount,
      paymentsTotal: collected.gross,
      paymentsTotalLabelAr: FINANCE_DEFINITIONS.grossCollectedPeriod.labelAr,
      reversalsCount: collected.reversalsCount,
      reversalsTotal: collected.reversals,
      reversalsTotalLabelAr: FINANCE_DEFINITIONS.reversalsPeriod.labelAr,
      adjustmentsCount: adjustments.length,
      creditAdjustmentsTotal: creditAdjustments,
      debitAdjustmentsTotal: debitAdjustments,
      // Non-cash adjustments never enter net movement.
      nonCashAdjustmentsNet: this.toMoney(debitAdjustments - creditAdjustments),
      netMovement: collected.net,
      netMovementLabelAr: FINANCE_DEFINITIONS.netCollectedPeriod.labelAr,
      cashCollectedTotal: cashCollected,
      cashReversalsTotal,
      cashExpensesTotal,
      cashExpensesCount,
      cashOutTotal: this.toMoney(cashReversalsTotal + cashExpensesTotal),
      expectedCashTotal,
      expectedCashLabelAr:
        'النقدي المتوقع في الدرج من حركة اليوم (نقدي داخل − عكس نقدي اليوم − مصروفات نقدية)، قبل رصيد أول اليوم',
      byMethod: collected.byMethod.map((r) => ({
        method: r.method,
        channel: r.channel,
        count: r.count,
        total: r.gross,
        reversedTotal: r.reversals,
        netTotal: r.net,
      })),
    };
  }
  async assertDateNotClosed(date, schoolId, tx = null, cashierUserId = null) {
    const prisma = tx || this.prisma;
    const closeDate = this.startOfDay(date);
    const snapshots = await prisma.feeDayCloseSnapshots.findMany({
      where: { schoolId, closeDate },
      select: { id: true, cashierUserId: true, cashierKey: true },
    });
    const schoolWide = snapshots.some(
      (row: any) => !row.cashierUserId && !(row.cashierKey || ''),
    );
    const ownClose = cashierUserId
      ? snapshots.some(
          (row: any) =>
            row.cashierUserId === cashierUserId || row.cashierKey === cashierUserId,
        )
      : false;
    if (schoolWide || ownClose) {
      throw new BadRequestException(
        `اليوم ${closeDate.toISOString().slice(0, 10)} مغلق${ownClose && !schoolWide ? ' لهذا الكاشير' : ''} ولا يقبل عمليات جديدة`,
      );
    }
  }
  normalizeAllocations(allocations) {
    if (!allocations?.length) {
      throw new BadRequestException('At least one allocation is required');
    }
    const map = new Map<string, number>();
    for (const allocation of allocations) {
      if (!allocation.installmentId) {
        throw new BadRequestException('Allocation installmentId is required');
      }
      if (!allocation.amount || allocation.amount <= 0) {
        throw new BadRequestException('Allocation amount must be greater than zero');
      }
      const current = map.get(allocation.installmentId) || 0;
      map.set(allocation.installmentId, this.toMoney(current + this.toMoney(allocation.amount)));
    }
    return [...map.entries()].map(([installmentId, amount]) => ({
      installmentId,
      amount,
    }));
  }
  async applyPaymentAllocations(tx, invoiceId, paymentId, paymentAmount, allocations, schoolId) {
    const payment = await tx.feePayments.findFirst({
      where: { id: paymentId, schoolId },
      select: { currency: true },
    });
    const invoice = await tx.feeInvoices.findFirst({
      where: { id: invoiceId, schoolId },
      select: { currency: true },
    });
    const currency =
      payment?.currency || invoice?.currency || (await resolveSchoolCurrency(tx, schoolId));
    const installments = await tx.feeInstallments.findMany({
      where: { schoolId, invoiceId },
      orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }],
    });
    if (!installments.length) {
      if (allocations.length) {
        throw new BadRequestException('هذه الفاتورة بلا أقساط، لا يمكن تخصيص الدفعة لقسط');
      }
      return;
    }
    // Duplicate rows for the same installment are summed BEFORE the cap
    // check, so two rows of 600 can never slip past a 1000 balance.
    const normalizedAllocations = allocations.length
      ? this.normalizeAllocations(allocations)
      : this.autoAllocate(installments, paymentAmount);
    const totalAllocated = normalizedAllocations.reduce((sum, item) => sum + item.amount, 0);
    if (Number(totalAllocated.toFixed(2)) !== Number(paymentAmount.toFixed(2))) {
      throw new BadRequestException('مجموع التخصيصات يجب أن يساوي مبلغ الدفعة تمامًا');
    }
    const win = await schoolWindowFor(tx, schoolId);
    for (const allocation of normalizedAllocations) {
      const installment = installments.find((i) => i.id === allocation.installmentId);
      if (!installment) {
        throw new BadRequestException(
          'أحد الأقساط المختارة لا ينتمي لهذه الفاتورة في هذه المدرسة',
        );
      }
      const remaining = this.decimalToNumber(installment.balance);
      if (allocation.amount > remaining) {
        throw new BadRequestException('التخصيص أكبر من رصيد القسط المستحق');
      }
      const nextPaid = this.toMoney(this.decimalToNumber(installment.paidAmount) + allocation.amount);
      const nextBalance = this.toMoney(remaining - allocation.amount);
      await tx.feeInstallments.update({
        where: { id: installment.id },
        data: {
          paidAmount: this.toDecimal(nextPaid),
          balance: this.toDecimal(nextBalance),
          status: this.determineInstallmentStatus(
            nextBalance,
            nextPaid,
            installment.dueDate,
            win.dateOnly,
          ),
        },
      });
      await tx.feePaymentAllocations.create({
        data: {
          schoolId,
          paymentId,
          installmentId: installment.id,
          amount: this.toDecimal(allocation.amount),
          currency,
        },
      });
    }
  }
  autoAllocate(installments, paymentAmount) {
    let remaining = paymentAmount;
    const output: Array<{ installmentId: string; amount: number }> = [];
    for (const installment of installments) {
      if (remaining <= 0) break;
      const installmentBalance = this.decimalToNumber(installment.balance);
      if (installmentBalance <= 0) continue;
      const allocated = Math.min(installmentBalance, remaining);
      output.push({
        installmentId: installment.id,
        amount: this.toMoney(allocated),
      });
      remaining = this.toMoney(remaining - allocated);
    }
    if (remaining > 0) {
      throw new BadRequestException('Payment amount exceeds all installment balances');
    }
    return output;
  }
  async recomputeInvoiceState(tx, invoiceId, schoolId) {
    const [invoice, installments, payments, adjustments] = await Promise.all([
      tx.feeInvoices.findFirst({ where: { id: invoiceId, schoolId } }),
      tx.feeInstallments.findMany({ where: { invoiceId, schoolId } }),
      tx.feePayments.findMany({ where: { invoiceId, schoolId } }),
      tx.feeAdjustments.findMany({ where: { invoiceId, schoolId } }),
    ]);
    if (!invoice) throw new NotFoundException('Invoice not found');
    const installmentsTotal = installments.reduce(
      (sum, item) => sum.plus(item.amount), new Prisma.Decimal(0),
    );
    const paid = payments.reduce(
      (sum, item) => sum.plus(new Prisma.Decimal(item.amount ?? 0).minus(item.reversedAmount ?? 0)),
      new Prisma.Decimal(0),
    );
    // Only the part of a credit adjustment that was applied to this
    // invoice reduces its total; any excess lives as a visible student
    // credit and must not drive the invoice balance negative.
    const appliedAmount = (a: any) => {
      const meta = a.auditMeta && typeof a.auditMeta === 'object' ? a.auditMeta : null;
      const applied = meta?.appliedToInvoiceAmount;
      return typeof applied === 'number' && Number.isFinite(applied)
        ? new Prisma.Decimal(applied)
        : new Prisma.Decimal(a.amount);
    };
    const credits = adjustments
      .filter((a) => a.type === 'Credit')
      .reduce((sum, item) => sum.plus(appliedAmount(item)), new Prisma.Decimal(0));
    const debits = adjustments
      .filter((a) => a.type === 'Debit')
      .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
    const snapshot = invoice.financialIdentitySnapshot;
    const gross = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
      ? snapshot.grossAmount
      : undefined;
    const snapshotGross = typeof gross === 'string' || typeof gross === 'number' ? Number(gross) : NaN;
    const baseTotal = Number.isFinite(snapshotGross) && snapshotGross >= 0
      ? snapshotGross
      : installments.length
        ? installmentsTotal.minus(debits).plus(credits)
        : new Prisma.Decimal(invoice.totalAmount).plus(credits).minus(debits);
    const total = new Prisma.Decimal(baseTotal).plus(debits).minus(credits);
    const rawBalance = total.minus(paid);
    const balance = rawBalance.lt(0) ? new Prisma.Decimal(0) : rawBalance;
    const win = await schoolWindowFor(tx, schoolId);
    const status = this.determineInvoiceStatus(
      balance.toNumber(),
      paid.toNumber(),
      invoice.dueDate,
      win.dateOnly,
    );
    await tx.feeInvoices.update({
      where: { id: invoiceId },
      data: {
        totalAmount: total.lt(paid) ? paid : total,
        paidAmount: paid,
        balanceAmount: balance,
        status,
        isClosed: status === FeeInvoiceStatus.Paid || invoice.isVoided,
      },
    });
    return { totalAmount: total, paidAmount: paid, balanceAmount: balance, status };
  }
  async getStudentIdentityMap(studentIds, schoolId) {
    if (!studentIds.length) return new Map();
    const rows = await this.prisma.students.findMany({
      where: { id: { in: [...new Set(studentIds)] }, schoolId },
      select: { id: true, studentCode: true, users: { select: { nameAr: true } } },
    });
    return new Map(rows.map((row) => [row.id, { studentCode: row.studentCode, studentNameAr: row.users?.nameAr || null }]));
  }
  toInvoiceReadModel(invoice, studentName, currency: string, identity?: { studentCode: string; studentNameAr: string | null }) {
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      studentId: invoice.studentId,
      studentName: studentName || 'Unknown Student',
      studentCode: identity?.studentCode,
      studentNameAr: identity?.studentNameAr,
      title: invoice.title,
      structureId: invoice.structureId || null,
      academicYearId: invoice.academicYearId || null,
      termId: invoice.termId || null,
      termName: invoice.term?.name || null,
      termNameAr: invoice.term?.nameAr || null,
      totalAmount: this.decimalToNumber(invoice.totalAmount),
      paidAmount: this.decimalToNumber(invoice.paidAmount),
      balanceAmount: this.decimalToNumber(invoice.balanceAmount),
      status: invoice.status,
      issueDate: invoice.issueDate.toISOString(),
      dueDate: invoice.dueDate.toISOString(),
      currency,
      lifecycle: {
        isLocked: invoice.isLocked,
        lockedAt: invoice.lockedAt ? invoice.lockedAt.toISOString() : null,
        isVoided: invoice.isVoided,
        voidedAt: invoice.voidedAt ? invoice.voidedAt.toISOString() : null,
        voidReason: invoice.voidReason || null,
      },
      installments: (invoice.installments || []).map((ins) => ({
        id: ins.id,
        sequenceNo: ins.sequenceNo,
        amount: this.decimalToNumber(ins.amount),
        paidAmount: this.decimalToNumber(ins.paidAmount),
        balance: this.decimalToNumber(ins.balance),
        dueDate: ins.dueDate.toISOString(),
        status: ins.status,
      })),
      payments: (invoice.payments || []).map((p) => ({
        id: p.id,
        amount: this.decimalToNumber(p.amount),
        reversedAmount: this.decimalToNumber(p.reversedAmount || 0),
        paymentDate: p.paymentDate.toISOString(),
        method: p.method,
        receiptNumber: p.receiptNumber,
        allocations: (p.allocations || []).map((allocation) => ({
          installmentId: allocation.installmentId,
          amount: this.decimalToNumber(allocation.amount),
        })),
      })),
    };
  }
  async getStudentNameMap(studentIds, schoolId) {
    if (!studentIds.length) return new Map();
    const rows = await this.prisma.students.findMany({
      where: {
        id: { in: [...new Set(studentIds)] },
        schoolId,
      },
      include: {
        users: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });
    return new Map(
      rows.map((row) => [row.id, row.users?.fullName || row.users?.email || 'Unknown Student']),
    );
  }
  ensureInvoiceWritable(invoice) {
    if (invoice.isVoided) {
      throw new BadRequestException('Voided invoice does not accept writes');
    }
    if (invoice.isLocked) {
      throw new BadRequestException('Locked invoice does not accept writes');
    }
    if (invoice.isClosed || invoice.status === FeeInvoiceStatus.Paid) {
      throw new BadRequestException('Closed/paid invoice does not accept writes');
    }
  }
  ensureInstallmentPending(installment) {
    const paidAmount = this.decimalToNumber(installment.paidAmount);
    if (
      paidAmount > 0 ||
      installment.status === FeeInstallmentStatus.Paid ||
      this.decimalToNumber(installment.balance) <= 0
    ) {
      throw new BadRequestException('Only pending unpaid installments can be changed');
    }
  }
  async requireStructure(id, schoolId) {
    const structure = await this.prisma.feeStructures.findFirst({ where: { id, schoolId } });
    if (!structure) throw new NotFoundException('Fee structure not found');
    return structure;
  }
  async requireInvoice(invoiceId, studentId, schoolId) {
    const invoice = await this.prisma.feeInvoices.findFirst({
      where: { id: invoiceId, studentId, schoolId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found for selected student');
    return invoice;
  }
  async requireInvoiceById(invoiceId, schoolId) {
    const invoice = await this.prisma.feeInvoices.findFirst({ where: { id: invoiceId, schoolId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }
  async assertStudentInSchool(studentId: string, schoolId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
  }
  async getValidatedStructure(id: string, schoolId: string, academicYearId?: string) {
    const structure = await this.prisma.feeStructures.findFirst({
      where: { id, schoolId, isActive: true },
    });
    if (!structure) throw new NotFoundException('Active fee structure not found');
    await this.validateStructureRecord(structure, schoolId, academicYearId);
    return structure;
  }

  async validateStructureScope(
    dto: CreateFeeStructureDto,
    schoolId: string,
  ): Promise<{ gradeLevelId: string | null; classId: string | null }> {
    if (!dto.academicYearId) {
      throw new BadRequestException('academicYearId is required for a fee structure');
    }
    if (dto.scope === FeeStructureScopeDto.School && (dto.gradeLevelId || dto.classId)) {
      throw new BadRequestException('School fee structures cannot target a grade or class');
    }
    if (dto.scope === FeeStructureScopeDto.Grade && (!dto.gradeLevelId || dto.classId)) {
      throw new BadRequestException('Grade fee structures require only gradeLevelId');
    }
    if (dto.scope === FeeStructureScopeDto.Class && !dto.classId) {
      throw new BadRequestException('Class fee structures require classId');
    }

    const year = await this.prisma.academicYears.findFirst({
      where: { id: dto.academicYearId, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!year) throw new BadRequestException('Academic year is not available for this school');

    let gradeLevelId = dto.gradeLevelId || null;
    if (gradeLevelId) {
      const grade = await this.prisma.gradeLevels.findFirst({
        where: { id: gradeLevelId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!grade) throw new BadRequestException('Grade level does not belong to this school');
    }

    const classId = dto.classId || null;
    if (classId) {
      const classRow = await this.prisma.classes.findFirst({
        where: { id: classId, schoolId, isDeleted: false },
        select: { id: true, gradeLevelId: true },
      });
      if (!classRow) throw new BadRequestException('Class does not belong to this school');
      if (gradeLevelId && gradeLevelId !== classRow.gradeLevelId) {
        throw new BadRequestException('Class does not belong to the selected grade level');
      }
      gradeLevelId = classRow.gradeLevelId;
    }
    return { gradeLevelId, classId };
  }

  private async validateStructureRecord(structure: any, schoolId: string, academicYearId?: string) {
    if (!structure.academicYearId) {
      throw new BadRequestException('Fee structure must belong to an academic year');
    }
    if (academicYearId && structure.academicYearId !== academicYearId) {
      throw new BadRequestException('Fee structure does not belong to the selected academic year');
    }
    const year = await this.prisma.academicYears.findFirst({
      where: { id: structure.academicYearId, schoolId, deletedAt: null },
      select: { id: true },
    });
    if (!year) throw new BadRequestException('Fee structure academic year is not available');

    if (structure.scope === 'School') {
      if (structure.gradeLevelId || structure.classId) {
        throw new BadRequestException('School fee structure has an invalid academic scope');
      }
      return;
    }
    if (structure.scope === 'Grade' && (!structure.gradeLevelId || structure.classId)) {
      throw new BadRequestException('Grade fee structure has an invalid academic scope');
    }
    if (structure.scope === 'Class' && !structure.classId) {
      throw new BadRequestException('Class fee structure has an invalid academic scope');
    }
    if (structure.gradeLevelId) {
      const grade = await this.prisma.gradeLevels.findFirst({
        where: { id: structure.gradeLevelId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!grade)
        throw new BadRequestException('Fee structure grade is not available for this school');
    }
    if (structure.classId) {
      const classRow = await this.prisma.classes.findFirst({
        where: { id: structure.classId, schoolId, isDeleted: false },
        select: { id: true, gradeLevelId: true },
      });
      if (!classRow)
        throw new BadRequestException('Fee structure class is not available for this school');
      if (structure.gradeLevelId && structure.gradeLevelId !== classRow.gradeLevelId) {
        throw new BadRequestException('Fee structure class does not belong to its grade level');
      }
    }
  }
  resolveSchoolScope(user, currentSchoolId) {
    const schoolId = currentSchoolId || user?.schoolId;
    if (!schoolId) throw new BadRequestException('School scope is required');
    const roles = this.toRoleList(user);
    if (!roles.some((role) => FINANCE_ACCESS_ROLES.includes(role))) {
      throw new ForbiddenException('You are not allowed to access finance operations');
    }
    return schoolId;
  }
  requireControlRole(user) {
    const roles = this.toRoleList(user);
    if (!roles.some((role) => FINANCE_CONTROL_ROLES.includes(role))) {
      throw new ForbiddenException('You are not allowed to perform finance control actions');
    }
  }
  determineInstallmentStatus(balance, paidAmount, dueDate, referenceDate) {
    if (balance <= 0) return FeeInstallmentStatus.Paid;
    if (paidAmount > 0) return FeeInstallmentStatus.Partial;
    if (this.startOfDay(referenceDate) > this.startOfDay(dueDate)) {
      return FeeInstallmentStatus.Overdue;
    }
    return FeeInstallmentStatus.Open;
  }
  determineInvoiceStatus(balance, paidAmount, dueDate, referenceDate) {
    if (balance <= 0) return FeeInvoiceStatus.Paid;
    if (paidAmount > 0) return FeeInvoiceStatus.Partial;
    if (this.startOfDay(referenceDate) > this.startOfDay(dueDate)) {
      return FeeInvoiceStatus.Overdue;
    }
    return FeeInvoiceStatus.Open;
  }
  /** Overdue = due date strictly before school-today (due today is not overdue). */
  isOverdueDate(dueDate: Date, schoolTodayOnly?: Date) {
    const today = schoolTodayOnly || this.startOfDay(new Date());
    return this.startOfDay(new Date(dueDate)).getTime() < today.getTime();
  }
  async ensureNoDuplicatePayment(schoolId, dto, user, tx = null) {
    const db = tx || this.prisma;
    const referenceNo = dto.referenceNo?.trim() || null;
    if (referenceNo) {
      const byReference = await db.feePayments.findFirst({
        where: { schoolId, invoiceId: dto.invoiceId, referenceNo },
      });
      // A fully reversed payment frees its reference for a legitimate
      // re-collection; an active one blocks a true duplicate.
      if (
        byReference &&
        this.decimalToNumber(byReference.amount) >
          this.decimalToNumber(byReference.reversedAmount)
      ) {
        throw new BadRequestException(
          'يوجد تحصيل سابق بنفس المرجع على هذه الفاتورة ولم يُعكس',
        );
      }
      // A different reference is a different legitimate payment: the
      // signature guard below must not block it.
      return;
    }
    const recentWindowStart = new Date(Date.now() - 2 * 60 * 1000);
    const candidates = await db.feePayments.findMany({
      where: {
        schoolId,
        invoiceId: dto.invoiceId,
        studentId: dto.studentId,
        amount: this.toDecimal(dto.amount),
        method: dto.method,
        receivedByUserId: user?.id,
        paymentDate: { gte: recentWindowStart },
      },
    });
    const active = candidates.find(
      (c: any) =>
        this.decimalToNumber(c.amount) > this.decimalToNumber(c.reversedAmount),
    );
    if (active) {
      throw new BadRequestException(
        'يبدو أن هذه الدفعة سُجلت قبل لحظات بنفس المبلغ والطريقة؛ راجع الإيصال السابق أو أضف مرجعًا مختلفًا إن كانت دفعة جديدة',
      );
    }
  }
  private buildGenerationKey(input: {
    schoolId: string;
    structureId: string;
    academicYearId: string;
    studentId: string;
    termId: string | null;
  }) {
    return createHash('sha256').update(JSON.stringify(input)).digest('hex');
  }

  private setRequestedCompatibilityContext(
    target: Map<string, InvoiceGenerationCompatibilityContext>,
    generationKey: string,
    context: InvoiceGenerationCompatibilityContext,
  ) {
    target.set(generationKey, context);
  }

  private resolveExpectedInstallmentCount(paymentPlan: any, legacyInstallments: number | null) {
    if (paymentPlan) return paymentPlan.isFullPayment ? 0 : paymentPlan.dueDates.length;
    return Math.max(1, legacyInstallments || 1);
  }

  private resolveInvoiceDueDate(
    paymentPlan: any,
    term: { endDate: Date } | null,
    issueDate: Date,
    requestedDueDate: Date | null,
  ) {
    const scheduledDueDates = paymentPlan?.dueDates || [];
    const scheduledDueDate = scheduledDueDates[scheduledDueDates.length - 1];
    if (paymentPlan && !paymentPlan.isFullPayment && scheduledDueDate) {
      return this.startOfDay(scheduledDueDate);
    }
    return requestedDueDate || (term ? this.startOfDay(term.endDate) : this.addDays(issueDate, 14));
  }

  private resolveExpectedInstallmentDueDates(
    paymentPlan: any,
    issueDate: Date,
    dueDate: Date,
    installmentCount: number,
  ) {
    if (paymentPlan) {
      return paymentPlan.isFullPayment
        ? []
        : paymentPlan.dueDates.map((date: Date) => this.dateOnly(date));
    }
    return this.buildLegacyInstallmentDueDates(issueDate, dueDate, installmentCount);
  }

  private buildLegacyInstallmentDueDates(
    issueDate: Date,
    dueDate: Date,
    installmentCount: number,
  ): string[] {
    if (installmentCount <= 0) return [];
    const start = this.startOfDay(issueDate).getTime();
    const span = Math.max(0, this.startOfDay(dueDate).getTime() - start);
    return Array.from({ length: installmentCount }, (_, index) =>
      this.dateOnly(new Date(start + (span * (index + 1)) / installmentCount)),
    );
  }

  private buildInstallmentPlanRows(
    netBalance: number,
    paymentPlan: any,
    issueDate: Date,
    dueDate: Date,
    installmentCount: number,
  ): InstallmentPlanRow[] {
    if (installmentCount <= 0) return [];
    const installmentAmount = this.toMoney(netBalance / installmentCount);
    let remainingAmount = this.toMoney(netBalance);
    const dueDates = this.resolveExpectedInstallmentDueDates(
      paymentPlan,
      issueDate,
      dueDate,
      installmentCount,
    );
    return dueDates.map((dueDateValue, index) => {
      const rowAmount = index === installmentCount - 1 ? remainingAmount : installmentAmount;
      remainingAmount = this.toMoney(remainingAmount - rowAmount);
      return { sequenceNo: index + 1, amount: rowAmount, dueDate: dueDateValue };
    });
  }

  private buildFinancialIdentitySnapshot(input: {
    schoolId: string;
    studentId: string;
    structureId: string;
    academicYearId: string;
    termId: string | null;
    generationKey: string;
    currency: string;
    grossAmount: number;
    netAmount: number;
    applySiblingDiscounts: boolean;
    siblingEvaluation: any;
    paymentPlan: any;
    paymentScheduleSnapshot: Record<string, unknown> | null;
    effectiveIssueDate: Date;
    effectiveDueDate: Date;
    explicitIssueDate: string | null;
    explicitDueDate: string | null;
    installments: InstallmentPlanRow[];
  }) {
    const siblingApplied = Boolean(
      input.siblingEvaluation?.isEligible && input.siblingEvaluation.discountAmount > 0,
    );
    return {
      schemaVersion: 1,
      schoolId: input.schoolId,
      studentId: input.studentId,
      structureId: input.structureId,
      academicYearId: input.academicYearId,
      termId: input.termId,
      generationKey: input.generationKey,
      currency: input.currency,
      grossAmount: input.grossAmount.toFixed(2),
      netAmount: input.netAmount.toFixed(2),
      applySiblingDiscounts: input.applySiblingDiscounts,
      sibling: {
        applied: siblingApplied,
        discountAmount: this.toMoney(input.siblingEvaluation?.discountAmount || 0).toFixed(2),
        discountPercent: input.siblingEvaluation?.discountPercent || 0,
        siblingRank: input.siblingEvaluation?.siblingRank || 1,
        siblingStudentIds: input.siblingEvaluation?.siblingStudentIds || [input.studentId],
      },
      payment: {
        policyId: input.paymentPlan?.policyId || null,
        optionId: input.paymentPlan?.optionId || null,
        isFullPayment: input.paymentPlan ? Boolean(input.paymentPlan.isFullPayment) : true,
        schedule: this.paymentScheduleFingerprint(input.paymentScheduleSnapshot),
        scheduleSnapshot: input.paymentScheduleSnapshot,
      },
      request: {
        explicitIssueDate: input.explicitIssueDate,
        explicitDueDate: input.explicitDueDate,
        effectiveIssueDate: this.dateOnly(input.effectiveIssueDate),
        effectiveDueDate: this.dateOnly(input.effectiveDueDate),
      },
      installments: input.installments,
    };
  }

  private paymentScheduleFingerprint(snapshot: Record<string, unknown> | null) {
    if (!snapshot) return null;
    const installments = Array.isArray(snapshot.installments)
      ? snapshot.installments.map((row: any) => ({
          sequenceNo: Number(row.sequenceNo),
          dueDate: String(row.dueDate),
        }))
      : [];
    return {
      isFullPayment: Boolean(snapshot.isFullPayment),
      installmentCount: Number(snapshot.installmentCount || installments.length),
      installments,
    };
  }

  private paymentScheduleMatches(left: any, right: any) {
    if (!left || !right) return left === right;
    if (
      Boolean(left.isFullPayment) !== Boolean(right.isFullPayment) ||
      Number(left.installmentCount || 0) !== Number(right.installmentCount || 0)
    ) {
      return false;
    }
    const leftInstallments = Array.isArray(left.installments) ? left.installments : [];
    const rightInstallments = Array.isArray(right.installments) ? right.installments : [];
    return (
      leftInstallments.length === rightInstallments.length &&
      leftInstallments.every(
        (row: any, index: number) =>
          Number(row.sequenceNo) === Number(rightInstallments[index]?.sequenceNo) &&
          String(row.dueDate) === String(rightInstallments[index]?.dueDate),
      )
    );
  }

  private assertInvoiceGenerationCompatibility(
    invoice: {
      generationKey?: string | null;
      studentId: string;
      academicYearId: string | null;
      termId: string | null;
      structureId: string | null;
      totalAmount: Prisma.Decimal | number | string;
      financialIdentitySnapshot?: unknown;
      currency?: string | null;
      paymentPolicyId?: string | null;
      paymentOptionId?: string | null;
      paymentScheduleSnapshot?: unknown;
      issueDate?: Date;
      dueDate?: Date;
      installments?: Array<{
        sequenceNo: number;
        amount: Prisma.Decimal | number | string;
        dueDate: Date;
      }>;
      adjustments?: Array<{
        type: string;
        amount: Prisma.Decimal | number | string;
        reason: string;
        auditMeta: unknown;
      }>;
    },
    expected?: InvoiceGenerationExpectation,
    context?: InvoiceGenerationCompatibilityContext,
  ) {
    if (!expected) {
      throw new ConflictException(
        'Invoice generation key is not part of the requested obligation set',
      );
    }
    // Compare against the ORIGINAL gross before sibling discount and any
    // later adjustments: totalAmount is a mutable projection, so a
    // discounted/waived invoice must still regenerate as "existing".
    const persistedAmount = this.decimalToNumber(originalInvoiceAmount(invoice as any));
    if (
      invoice.generationKey !== expected.generationKey ||
      invoice.studentId !== expected.studentId ||
      invoice.academicYearId !== expected.academicYearId ||
      invoice.termId !== expected.termId ||
      invoice.structureId !== expected.structureId ||
      persistedAmount !== expected.totalAmount
    ) {
      throw new ConflictException(
        'An existing invoice conflicts with the requested academic-year or financial obligation',
      );
    }
    const snapshot = invoice.financialIdentitySnapshot as any;
    if (!snapshot || snapshot.schemaVersion !== 1) {
      throw new ConflictException(
        'Existing invoice lacks financial identity evidence; retry cannot be proven safe',
      );
    }
    if (!context) {
      throw new ConflictException(
        'Financial retry context is unavailable; the existing invoice was not changed',
      );
    }
    if (
      snapshot.generationKey !== expected.generationKey ||
      snapshot.schoolId === undefined ||
      snapshot.studentId !== expected.studentId ||
      snapshot.academicYearId !== expected.academicYearId ||
      snapshot.structureId !== expected.structureId ||
      snapshot.termId !== expected.termId ||
      snapshot.currency !== invoice.currency ||
      snapshot.currency !== context.currency ||
      snapshot.grossAmount !== expected.totalAmount.toFixed(2) ||
      snapshot.applySiblingDiscounts !== context.applySiblingDiscounts
    ) {
      throw new ConflictException(
        'An existing invoice conflicts with the requested financial identity',
      );
    }
    const payment = snapshot.payment || {};
    const requestedPayment = context.paymentPlan;
    const paymentIdentityMismatch =
      payment.policyId !== (requestedPayment?.policyId || null) ||
      payment.optionId !== (requestedPayment?.optionId || null) ||
      Boolean(payment.isFullPayment) !==
        (requestedPayment ? Boolean(requestedPayment.isFullPayment) : true) ||
      !this.paymentScheduleMatches(
        payment.schedule,
        this.paymentScheduleFingerprint(context.paymentScheduleSnapshot),
      ) ||
      invoice.paymentPolicyId !== (requestedPayment?.policyId || null) ||
      invoice.paymentOptionId !== (requestedPayment?.optionId || null) ||
      !this.paymentScheduleMatches(
        this.paymentScheduleFingerprint(invoice.paymentScheduleSnapshot as any),
        payment.schedule,
      );
    if (paymentIdentityMismatch) {
      throw new ConflictException(
        'An existing invoice conflicts with the requested payment option or schedule',
      );
    }
    const request = snapshot.request || {};
    if (
      (context.explicitIssueDate && request.explicitIssueDate !== context.explicitIssueDate) ||
      (context.explicitDueDate && request.explicitDueDate !== context.explicitDueDate)
    ) {
      throw new ConflictException('An existing invoice conflicts with the requested invoice dates');
    }
    const persistedInstallments = (invoice.installments || []).map((row) => ({
      sequenceNo: row.sequenceNo,
      amount: this.decimalToNumber(row.amount).toFixed(2),
      dueDate: this.dateOnly(row.dueDate),
    }));
    const snapshotInstallments = Array.isArray(snapshot.installments)
      ? snapshot.installments.map((row: any) => ({
          sequenceNo: Number(row.sequenceNo),
          amount: Number(row.amount).toFixed(2),
          dueDate: String(row.dueDate),
        }))
      : [];
    // Installment amounts legitimately change after adjustments are
    // distributed over them (and a debit on a paid invoice may add one),
    // so amounts are checked in aggregate against the snapshot schedule
    // plus/minus applied adjustments, while the original schedule shape
    // (count and due dates) must still match the request.
    const adjustments = invoice.adjustments || [];
    const appliedOf = (a: any) => {
      const meta = a.auditMeta && typeof a.auditMeta === 'object' ? a.auditMeta : null;
      return typeof meta?.appliedToInvoiceAmount === 'number'
        ? meta.appliedToInvoiceAmount
        : this.decimalToNumber(a.amount);
    };
    const nonSiblingCredits = adjustments
      .filter((a: any) => a.type === 'Credit' && !a.reason.startsWith('SIBLING_DISCOUNT'))
      .reduce((sum: number, a: any) => sum + appliedOf(a), 0);
    const debitTotal = adjustments
      .filter((a: any) => a.type === 'Debit')
      .reduce((sum: number, a: any) => sum + this.decimalToNumber(a.amount), 0);
    const snapshotScheduleTotal = snapshotInstallments.reduce(
      (sum: number, row: any) => sum + Number(row.amount),
      0,
    );
    const persistedScheduleTotal = persistedInstallments.reduce(
      (sum: number, row: any) => sum + Number(row.amount),
      0,
    );
    const expectedScheduleTotal = this.toMoney(
      snapshotScheduleTotal - nonSiblingCredits + debitTotal,
    );
    const originalShapeMatches =
      persistedInstallments.length >= snapshotInstallments.length &&
      snapshotInstallments.every(
        (row: any, index: number) =>
          persistedInstallments[index]?.dueDate === row.dueDate ||
          // A debit installment appended after the original schedule, or
          // a regenerated schedule, may shift later due dates; the count
          // and aggregate checks above still guard the obligation.
          adjustments.length > 0,
      );
    if (
      snapshotInstallments.length !== context.expectedInstallmentCount ||
      JSON.stringify(snapshotInstallments.map((row: any) => row.dueDate)) !==
        JSON.stringify(context.expectedInstallmentDueDates) ||
      !originalShapeMatches ||
      (snapshotInstallments.length > 0 &&
        this.toMoney(persistedScheduleTotal) !== expectedScheduleTotal)
    ) {
      throw new ConflictException(
        'An existing invoice conflicts with the requested installment schedule',
      );
    }
    const siblingApplied = Boolean(snapshot.sibling?.applied);
    const siblingAdjustments = (invoice.adjustments || []).filter((adjustment) =>
      adjustment.reason.startsWith('SIBLING_DISCOUNT'),
    );
    if (
      siblingApplied !== Boolean(snapshot.applySiblingDiscounts && snapshot.sibling?.applied) ||
      siblingAdjustments.length !== (siblingApplied ? 1 : 0) ||
      (siblingApplied &&
        this.decimalToNumber(siblingAdjustments[0].amount).toFixed(2) !==
          String(snapshot.sibling.discountAmount))
    ) {
      throw new ConflictException(
        'Existing sibling discount evidence is inconsistent; retry cannot be proven safe',
      );
    }
  }

  private async findAndValidateGeneratedInvoices(
    schoolId: string,
    generationKeys: string[],
    expectedByKey: Map<string, InvoiceGenerationExpectation>,
    requestedCompatibilityByKey: Map<string, InvoiceGenerationCompatibilityContext>,
  ) {
    const rows = await this.prisma.feeInvoices.findMany({
      where: { schoolId, generationKey: { in: generationKeys } },
      select: {
        id: true,
        generationKey: true,
        studentId: true,
        academicYearId: true,
        termId: true,
        structureId: true,
        totalAmount: true,
        financialIdentitySnapshot: true,
        currency: true,
        paymentPolicyId: true,
        paymentOptionId: true,
        paymentScheduleSnapshot: true,
        issueDate: true,
        dueDate: true,
        installments: {
          select: { sequenceNo: true, amount: true, dueDate: true },
          orderBy: { sequenceNo: 'asc' },
        },
        adjustments: {
          select: { type: true, amount: true, reason: true, auditMeta: true },
        },
      },
    });
    for (const row of rows) {
      this.assertInvoiceGenerationCompatibility(
        row,
        expectedByKey.get(row.generationKey || ''),
        requestedCompatibilityByKey.get(row.generationKey || ''),
      );
    }
    return rows;
  }

  async generateInvoiceNumber(tx, schoolId) {
    const prefix = `INV-${this.formatDateCompact(new Date())}`;
    // Serialize number allocation per school for the rest of this
    // transaction, so concurrent generations cannot pick the same number.
    // Uniqueness is (schoolId, invoiceNumber): two schools may legitimately
    // hold the same daily number without colliding.
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fee-invoice-number:${schoolId}:${prefix}`}, 0))`;
    }
    const existing = await tx.feeInvoices.findMany({
      where: {
        schoolId,
        invoiceNumber: { startsWith: `${prefix}-` },
      },
      select: { invoiceNumber: true },
    });
    let maxSuffix = 0;
    for (const row of existing) {
      const suffix = Number(String(row.invoiceNumber).slice(prefix.length + 1));
      if (Number.isFinite(suffix) && suffix > maxSuffix) maxSuffix = suffix;
    }
    return `${prefix}-${String(maxSuffix + 1).padStart(6, '0')}`;
  }
  private async isFullAccounting(tx: Prisma.TransactionClient, schoolId: string): Promise<boolean> {
    const settingsDelegate = (tx as any).schoolSettings;
    if (!settingsDelegate?.findUnique) return false;
    const settings = await settingsDelegate.findUnique({
      where: { schoolId },
      select: { financeMode: true },
    });
    return settings?.financeMode === FinanceOperatingMode.FullAccounting;
  }

  private async resolveMappedLedgerCode(
    tx: Prisma.TransactionClient,
    schoolId: string,
    mappingKey: string,
    billingOnlyFallback: string,
    reason: string,
  ): Promise<string> {
    const mapping = await (tx as any).financeAccountMappings?.findFirst({
      where: { schoolId, mappingKey, isActive: true },
      include: { account: true },
    });
    if (mapping?.account?.isActive) return mapping.account.code;
    if (await this.isFullAccounting(tx, schoolId)) {
      throw new ConflictException({
        code: 'FINANCE_ACCOUNT_MAPPING_MISSING',
        message: reason,
        mappingKey,
      });
    }
    return billingOnlyFallback;
  }
  /**
   * Create the default ledger accounts this school is missing, inside the
   * same transaction, so a fee operation posts its journal instead of
   * silently skipping it (the old BillingOnly behavior). An existing
   * account that is inactive or of the wrong type stops the operation
   * with a clear Arabic message — never a silent skip.
   */
  private async ensureLedgerAccounts(
    tx: Prisma.TransactionClient,
    schoolId: string,
    codes: string[],
  ): Promise<void> {
    const blueprints = new Map(
      this.ledgerService.getDefaultAccountBlueprints().map((b) => [b.code, b]),
    );
    const ordered: string[] = [];
    const visit = (code: string) => {
      const blueprint = blueprints.get(code);
      if (!blueprint || ordered.includes(code)) return;
      if (blueprint.parentCode) visit(blueprint.parentCode);
      ordered.push(code);
    };
    codes.forEach(visit);
    if (!ordered.length) return;

    const existing = await tx.ledgerAccount.findMany({
      where: { schoolId, code: { in: ordered } },
      select: { id: true, code: true, type: true, isActive: true },
    });
    const byCode = new Map(existing.map((a) => [a.code, a]));
    const idByCode = new Map(existing.map((a) => [a.code, a.id]));

    for (const code of ordered) {
      const blueprint = blueprints.get(code)!;
      const account = byCode.get(code);
      if (account) {
        if (account.type !== blueprint.type) {
          throw new ConflictException(
            `حساب الأستاذ ${code} (${blueprint.nameAr ?? blueprint.name}) موجود بنوع مختلف (${account.type})، صحّحه من شجرة الحسابات قبل تسجيل العملية المالية`,
          );
        }
        if (!account.isActive) {
          throw new ConflictException(
            `حساب الأستاذ ${code} (${blueprint.nameAr ?? blueprint.name}) موقوف، فعّله من شجرة الحسابات قبل تسجيل العملية المالية`,
          );
        }
        continue;
      }
      const created = await tx.ledgerAccount.create({
        data: {
          schoolId,
          code: blueprint.code,
          name: blueprint.name,
          nameAr: blueprint.nameAr ?? null,
          type: blueprint.type,
          normalBalance: blueprint.normalBalance,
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

  /**
   * No silent skip in any finance mode: if the journal cannot be posted,
   * the whole fee operation stops atomically and says why, in Arabic.
   */
  private async handleLedgerUnavailable(
    _tx: Prisma.TransactionClient,
    _schoolId: string,
    reason: string,
  ): Promise<void> {
    throw new ConflictException(
      `توقفت العملية المالية ولم تُحفظ، لأن القيد المحاسبي لا يمكن ترحيله: ${reason}. راجع إعدادات الحسابات وربطها ثم أعد المحاولة.`,
    );
  }

  private async handleLedgerFailure(
    _tx: Prisma.TransactionClient,
    _schoolId: string,
    reason: string,
    error: unknown,
  ): Promise<void> {
    this.logger.error(
      `${reason}: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw new ConflictException(
      `توقفت العملية المالية ولم تُحفظ، لأن القيد المحاسبي فشل ترحيله: ${reason}. راجع إعدادات الحسابات ثم أعد المحاولة.`,
    );
  }
  async generateReceiptNumber(tx, schoolId) {
    const win = await schoolWindowFor(tx, schoolId);
    const prefix = `RCPT-${win.date.replace(/-/g, '')}`;
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fee-receipt-number:${schoolId}:${prefix}`}, 0))`;
    }
    const existing = await tx.feePayments.findMany({
      where: { schoolId, receiptNumber: { startsWith: `${prefix}-` } },
      select: { receiptNumber: true },
    });
    let maxSuffix = 0;
    for (const row of existing) {
      const suffix = Number(String(row.receiptNumber).slice(prefix.length + 1));
      if (Number.isFinite(suffix) && suffix > maxSuffix) maxSuffix = suffix;
    }
    return `${prefix}-${String(maxSuffix + 1).padStart(6, '0')}`;
  }
  formatDateCompact(date) {
    const year = date.getUTCFullYear();
    const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
    const day = `${date.getUTCDate()}`.padStart(2, '0');
    return `${year}${month}${day}`;
  }
  dateOnly(date: Date) {
    return this.startOfDay(date).toISOString().slice(0, 10);
  }
  calculateDaysOverdue(dueDate) {
    const now = this.startOfDay(new Date());
    const due = this.startOfDay(dueDate);
    const diffMs = now.getTime() - due.getTime();
    return diffMs > 0 ? Math.floor(diffMs / (24 * 60 * 60 * 1000)) : 0;
  }
  toRoleList(user) {
    return Array.isArray(user?.roles) ? user.roles : [];
  }
  toMoney(value) {
    return Number(value.toFixed(2));
  }
  toDecimal(value) {
    return new Prisma.Decimal(this.toMoney(value));
  }
  decimalToNumber(value) {
    if (value === null || value === undefined) return 0;
    return typeof value === 'number' ? value : Number(value.toString());
  }
  startOfDay(date) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }
  endOfDay(date) {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }
  addDays(date, days) {
    const copy = new Date(date);
    copy.setUTCDate(copy.getUTCDate() + days);
    return copy;
  }
  buildPhoneSearchVariants(raw: string) {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return [raw];
    const variants = new Set<string>([raw, digits]);
    if (digits.startsWith('20')) variants.add(`0${digits.slice(2)}`);
    if (digits.startsWith('0')) variants.add(`20${digits.slice(1)}`);
    if (digits.startsWith('20')) variants.add(`+${digits}`);
    if (digits.startsWith('0')) variants.add(`+20${digits.slice(1)}`);
    return [...variants];
  }
  isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.trim(),
    );
  }
  isUniqueConflict(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
  async findStudentIdsForInvoiceSearch(schoolId: string, search: string) {
    const phoneVariants = this.buildPhoneSearchVariants(search);
    const students = await this.prisma.students.findMany({
      where: {
        schoolId,
        OR: [
          { studentCode: { contains: search, mode: 'insensitive' } },
          { users: { fullName: { contains: search, mode: 'insensitive' } } },
          { users: { nameAr: { contains: search, mode: 'insensitive' } } },
          { users: { email: { contains: search, mode: 'insensitive' } } },
          ...phoneVariants.map((variant) => ({
            users: { phone: { contains: variant, mode: 'insensitive' } },
          })),
        ],
      },
      select: { id: true },
      take: 200,
    });
    return students.map((item) => item.id);
  }
}
