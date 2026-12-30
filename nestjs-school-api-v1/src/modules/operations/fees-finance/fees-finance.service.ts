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
                await tx.feeInvoices.update({
                  where: { id: invoice.id },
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
          return { generated: created, existing, structureId: structure.id };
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
          return { generated: 0, existing: expectedCount, structureId: structure.id };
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
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${id}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const invoice = await tx.feeInvoices.findFirst({ where: { id, schoolId: scopedSchoolId } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      this.ensureInvoiceWritable(invoice);
      const waiveAmount = this.toMoney(dto.amount);
      const invoiceBalance = this.decimalToNumber(invoice.balanceAmount);
      if (waiveAmount > invoiceBalance) {
        throw new BadRequestException('Waive amount cannot exceed invoice outstanding balance');
      }
      const adjustment = await tx.feeAdjustments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: id,
          studentId: invoice.studentId,
          type: 'Credit',
          amount: this.toDecimal(waiveAmount),
          currency,
          reason: dto.reason,
          effectiveDate: this.startOfDay(new Date()),
          createdBy: user?.id,
          auditMeta: {
            action: 'INVOICE_WAIVE',
            reason: dto.reason,
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            at: new Date().toISOString(),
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
      return { ...adjustment, currency };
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
    await this.assertDateNotClosed(this.startOfDay(new Date()), scopedSchoolId);
    const existing = await this.prisma.feePayments.findFirst({
      where: { schoolId: scopedSchoolId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) return { ...existing, currency };
    await this.ensureNoDuplicatePayment(scopedSchoolId, dto, user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${dto.invoiceId}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: dto.invoiceId, studentId: dto.studentId, schoolId: scopedSchoolId },
      });
      if (!invoice) throw new NotFoundException('Invoice not found for selected student');
      this.ensureInvoiceWritable(invoice);
      const paymentAmount = this.toMoney(dto.amount);
      const currentBalance = this.decimalToNumber(invoice.balanceAmount);
      if (paymentAmount > currentBalance) {
        throw new BadRequestException('Payment amount exceeds invoice outstanding balance');
      }
      const receiptNumber = await this.generateReceiptNumber(tx, scopedSchoolId);
      const payment = await tx.feePayments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          studentId: dto.studentId,
          paymentDate: new Date(),
          receiptNumber,
          amount: this.toDecimal(paymentAmount),
          currency,
          method: dto.method,
          referenceNo: dto.referenceNo,
          note: dto.note,
          idempotencyKey: dto.idempotencyKey,
          receivedByUserId: user?.id,
          auditMeta: {
            action: 'PAYMENT_POSTED',
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            referenceNo: dto.referenceNo || null,
            idempotencyKey: dto.idempotencyKey,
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
        paymentAmount,
        dto.allocations || [],
        scopedSchoolId,
      );
      await this.recomputeInvoiceState(tx, invoice.id, scopedSchoolId);
      return { ...payment, currency };
    });
  }
  async getReceipt(paymentId, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const payment = await this.prisma.feePayments.findFirst({
      where: { id: paymentId, schoolId: scopedSchoolId },
      include: {
        invoice: true,
        allocations: {
          include: { installment: true },
          orderBy: { installment: { sequenceNo: 'asc' } },
        },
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
    return {
      schoolName: school?.nameAr || school?.name || null,
      schoolNameEn: school?.name || null,
      schoolLogo: school?.logo || null,
      schoolPhone: school?.phone || null,
      schoolAddress: school?.address || null,
      studentCode: identity?.studentCode || null,
      studentNameAr: identity?.studentNameAr || null,
      invoiceTitle: payment.invoice.title,
      invoiceTotalAmount: this.decimalToNumber(payment.invoice.totalAmount),
      invoicePaidAmount: this.decimalToNumber(payment.invoice.paidAmount),
      invoiceBalanceAfter: this.decimalToNumber(payment.invoice.balanceAmount),
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      schoolId: payment.schoolId,
      invoiceId: payment.invoiceId,
      invoiceNumber: payment.invoice.invoiceNumber,
      studentId: payment.studentId,
      studentName: studentNameMap.get(payment.studentId) || 'Unknown Student',
      paymentDate: payment.paymentDate.toISOString(),
      amount: this.decimalToNumber(payment.amount),
      currency: await resolveSchoolCurrency(this.prisma, scopedSchoolId),
      method: payment.method,
      referenceNo: payment.referenceNo,
      note: payment.note,
      allocations: payment.allocations.map((item) => ({
        installmentId: item.installmentId,
        sequenceNo: item.installment.sequenceNo,
        amount: this.decimalToNumber(item.amount),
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
      'TUITION_REVENUE',
      '3100',
      `Tuition revenue mapping is missing for fee invoice ${context.invoice.invoiceNumber}`,
    );
    const requiredCodes = [receivableCode, revenueCode];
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
              amount: this.decimalToNumber(context.invoice.totalAmount),
              studentId: context.invoice.studentId,
              invoiceId: context.invoice.id ?? null,
              termId: context.invoice.termId ?? null,
              classId: context.structure.classId ?? null,
              memo: `Invoice ${context.invoice.invoiceNumber}`,
            },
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
    const requiredCodes = isCredit ? [offsetCode, receivableCode] : [receivableCode, offsetCode];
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
                  amount: this.decimalToNumber(context.adjustment.amount),
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
                {
                  accountCode: receivableCode,
                  direction: 'CREDIT',
                  amount: this.decimalToNumber(context.adjustment.amount),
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
                  amount: this.decimalToNumber(context.adjustment.amount),
                  studentId: context.adjustment.studentId,
                  invoiceId: context.adjustment.invoiceId,
                  adjustmentId: context.adjustment.id,
                  termId: context.invoice.termId ?? null,
                  classId,
                  memo: context.adjustment.reason,
                },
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
      await this.assertDateNotClosed(this.startOfDay(payment.paymentDate), scopedSchoolId, tx);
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
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.feePayments.findFirst({
        where: { id: paymentId, schoolId: scopedSchoolId },
        include: {
          invoice: true,
          allocations: true,
        },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      await this.assertDateNotClosed(this.startOfDay(payment.paymentDate), scopedSchoolId, tx);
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
        throw new BadRequestException('Allocation total must exactly match active payment amount');
      }
      const installments = await tx.feeInstallments.findMany({
        where: { schoolId: scopedSchoolId, invoiceId: payment.invoiceId },
      });
      const currentMap = new Map<string, number>(
        payment.allocations.map((item) => [item.installmentId, this.decimalToNumber(item.amount)]),
      );
      const requestedMap = new Map<string, number>(
        normalized.map((item) => [item.installmentId, this.toMoney(item.amount)]),
      );
      for (const installment of installments) {
        const currentAlloc = currentMap.get(installment.id) || 0;
        const requestedAlloc = requestedMap.get(installment.id) || 0;
        const currentPaid = this.decimalToNumber(installment.paidAmount);
        const nextPaid = this.toMoney(currentPaid - currentAlloc + requestedAlloc);
        if (nextPaid < 0 || nextPaid > this.decimalToNumber(installment.amount)) {
          throw new BadRequestException(
            'Invalid reallocation would produce invalid installment paid amount',
          );
        }
        const nextBalance = this.toMoney(this.decimalToNumber(installment.amount) - nextPaid);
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
      }
      await tx.feePaymentAllocations.deleteMany({ where: { paymentId: payment.id } });
      for (const allocation of normalized) {
        await tx.feePaymentAllocations.create({
          data: {
            schoolId: scopedSchoolId,
            paymentId: payment.id,
            installmentId: allocation.installmentId,
            amount: this.toDecimal(allocation.amount),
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
        currency,
        allocations: normalized,
      };
    });
  }
  async createAdjustment(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    const currency = await resolveSchoolCurrency(this.prisma, scopedSchoolId);
    await this.assertDateNotClosed(
      dto.effectiveDate
        ? this.startOfDay(new Date(dto.effectiveDate))
        : this.startOfDay(new Date()),
      scopedSchoolId,
    );
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "_id" FROM "fee_invoices" WHERE "_id" = ${dto.invoiceId}::uuid AND "schoolId" = ${scopedSchoolId}::uuid FOR UPDATE`;
      const invoice = await tx.feeInvoices.findFirst({ where: { id: dto.invoiceId, studentId: dto.studentId, schoolId: scopedSchoolId } });
      if (!invoice) throw new NotFoundException('Invoice not found for selected student');
      this.ensureInvoiceWritable(invoice);
      const adjustment = await tx.feeAdjustments.create({
        data: {
          schoolId: scopedSchoolId,
          invoiceId: dto.invoiceId,
          studentId: dto.studentId,
          type: dto.type,
          amount: this.toDecimal(dto.amount),
          currency,
          reason: dto.reason,
          effectiveDate: dto.effectiveDate
            ? new Date(dto.effectiveDate)
            : this.startOfDay(new Date()),
          createdBy: user?.id,
          auditMeta: {
            action: 'ADJUSTMENT_CREATED',
            byUserId: user?.id || null,
            roles: this.toRoleList(user),
            type: dto.type,
            reason: dto.reason,
            createdAt: new Date().toISOString(),
          },
        },
      });
      await this.tryCreateAdjustmentLedgerJournal(tx, {
        adjustment,
        invoice,
        user,
        schoolId: scopedSchoolId,
      });
      await this.recomputeInvoiceState(tx, invoice.id, scopedSchoolId);
      return { ...adjustment, currency };
    });
  }
  async recalculateOverdue(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const referenceDate = dto.referenceDate
      ? this.startOfDay(new Date(dto.referenceDate))
      : this.startOfDay(new Date());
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
    const thresholdDate = this.addDays(this.startOfDay(new Date()), -minDays);
    const where = {
      schoolId: scopedSchoolId,
      isVoided: false,
      balanceAmount: { gt: this.toDecimal(0) },
      dueDate: { lt: thresholdDate },
    };
    const [total, invoices] = await Promise.all([
      this.prisma.feeInvoices.count({ where }),
      this.prisma.feeInvoices.findMany({
        where,
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const invoiceStudentIds = invoices.map((item) => item.studentId);
    const [studentNameMap, studentIdentityMap] = await Promise.all([
      this.getStudentNameMap(invoiceStudentIds, scopedSchoolId),
      this.getStudentIdentityMap(invoiceStudentIds, scopedSchoolId),
    ]);
    const data = invoices.map((item) => ({
      invoiceId: item.id,
      invoiceNumber: item.invoiceNumber,
      studentId: item.studentId,
      studentName: studentNameMap.get(item.studentId) || 'Unknown Student',
      ...studentIdentityMap.get(item.studentId),
      dueDate: item.dueDate.toISOString().slice(0, 10),
      balanceAmount: this.decimalToNumber(item.balanceAmount),
      daysOverdue: this.calculateDaysOverdue(item.dueDate),
      status: item.status,
    }));
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      data,
    };
  }
  async getDayCloseSummary(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const date = this.startOfDay(new Date(query.date));
    return this.buildDayCloseSummary(scopedSchoolId, date, query.cashierUserId);
  }
  async closeDay(dto, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const date = this.startOfDay(new Date(dto.date));
    const summary = await this.buildDayCloseSummary(scopedSchoolId, date, dto.cashierUserId);
    const snapshot = await this.prisma.feeDayCloseSnapshots.upsert({
      where: {
        schoolId_closeDate: {
          schoolId: scopedSchoolId,
          closeDate: date,
        },
      },
      update: {
        cashierUserId: dto.cashierUserId || null,
        closedBy: user?.id || null,
        paymentsCount: summary.paymentsCount,
        paymentsTotal: this.toDecimal(summary.paymentsTotal),
        reversalsCount: summary.reversalsCount,
        reversalsTotal: this.toDecimal(summary.reversalsTotal),
        adjustmentsCount: summary.adjustmentsCount,
        netMovement: this.toDecimal(summary.netMovement),
        meta: {
          byMethod: summary.byMethod,
          closedAt: new Date().toISOString(),
        },
      },
      create: {
        schoolId: scopedSchoolId,
        closeDate: date,
        cashierUserId: dto.cashierUserId || null,
        closedBy: user?.id || null,
        paymentsCount: summary.paymentsCount,
        paymentsTotal: this.toDecimal(summary.paymentsTotal),
        reversalsCount: summary.reversalsCount,
        reversalsTotal: this.toDecimal(summary.reversalsTotal),
        adjustmentsCount: summary.adjustmentsCount,
        netMovement: this.toDecimal(summary.netMovement),
        meta: {
          byMethod: summary.byMethod,
          closedAt: new Date().toISOString(),
        },
      },
    });
    return {
      closeDate: date.toISOString().slice(0, 10),
      snapshotId: snapshot.id,
      ...summary,
    };
  }
  async getExceptions(query, user, schoolId) {
    const scopedSchoolId = this.resolveSchoolScope(user, schoolId);
    this.requireControlRole(user);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const today = this.startOfDay(new Date());
    const [overdueInvoices, lockedWithBalance, recentReversals, payments] = await Promise.all([
      this.prisma.feeInvoices.findMany({
        where: {
          schoolId: scopedSchoolId,
          isVoided: false,
          balanceAmount: { gt: this.toDecimal(0) },
          dueDate: { lt: today },
        },
        orderBy: [{ dueDate: 'asc' }],
        take: 100,
      }),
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
      ...overdueInvoices.map((item) => ({
        type: 'OVERDUE_BALANCE',
        severity: 'High',
        referenceId: item.id,
        invoiceId: item.id,
        studentId: item.studentId,
        createdAt: item.dueDate.toISOString(),
        message: `Invoice ${item.invoiceNumber} overdue with outstanding balance`,
        meta: {
          invoiceNumber: item.invoiceNumber,
          dueDate: item.dueDate.toISOString().slice(0, 10),
          balance: this.decimalToNumber(item.balanceAmount),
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
        const amount = new Prisma.Decimal(a.amount);
        invoicedTotal = a.type === 'Credit' ? invoicedTotal.minus(amount) : invoicedTotal.plus(amount);
        entries.push({
          id: `adj-${a.id}`,
          date: a.effectiveDate,
          entryType: 'ADJUSTMENT',
          direction: a.type === 'Credit' ? 'CREDIT' : 'DEBIT',
          amount,
          balanceAfter: 0,
          reference: a.type,
          note: a.reason,
        });
      }
    }
    const order = { INVOICE: 0, ADJUSTMENT: 1, PAYMENT: 2, REVERSAL: 3 };
    entries.sort((a, b) => a.date.getTime() - b.date.getTime() || order[a.entryType] - order[b.entryType] || a.id.localeCompare(b.id));
    for (const entry of entries) {
      runningBalance = entry.direction === 'DEBIT' ? runningBalance.plus(entry.amount) : runningBalance.minus(entry.amount);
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
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      balance: runningBalance.toNumber(),
      totalInvoiced: invoicedTotal.toNumber(),
      totalPaid: paidTotal.toNumber(),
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
    const today = this.startOfDay(new Date());
    const children = await Promise.all(
      links
        .filter((link) => Boolean(link.studentId && link.students))
        .map(async (link) => {
          const studentId = link.studentId as string;
          const [invoiceAgg, overdueCount, invoicesCount] = await Promise.all([
            this.prisma.feeInvoices.aggregate({
              where: { schoolId, studentId, isVoided: false },
              _sum: { balanceAmount: true, paidAmount: true, totalAmount: true },
            }),
            this.prisma.feeInvoices.count({
              where: {
                schoolId,
                studentId,
                isVoided: false,
                dueDate: { lt: today },
                balanceAmount: { gt: this.toDecimal(0) },
              },
            }),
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
            overdueCount,
            totalAmount: this.decimalToNumber(invoiceAgg._sum.totalAmount || 0),
            paidAmount: this.decimalToNumber(invoiceAgg._sum.paidAmount || 0),
            balanceAmount: this.decimalToNumber(invoiceAgg._sum.balanceAmount || 0),
          };
        }),
    );
    return {
      totalChildren: children.length,
      children,
    };
  }
  async getAudienceFinanceSummary(studentId: string, schoolId: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    const today = this.startOfDay(new Date());
    const [invoiceAgg, overdueCount, openCount, installmentsAgg] = await Promise.all([
      this.prisma.feeInvoices.aggregate({
        where: { schoolId, studentId, isVoided: false },
        _sum: { totalAmount: true, paidAmount: true, balanceAmount: true },
        _count: { _all: true },
      }),
      this.prisma.feeInvoices.count({
        where: {
          schoolId,
          studentId,
          isVoided: false,
          dueDate: { lt: today },
          balanceAmount: { gt: this.toDecimal(0) },
        },
      }),
      this.prisma.feeInvoices.count({
        where: {
          schoolId,
          studentId,
          isVoided: false,
          status: {
            in: [FeeInvoiceStatus.Open, FeeInvoiceStatus.Partial, FeeInvoiceStatus.Overdue],
          },
        },
      }),
      this.prisma.feeInstallments.aggregate({
        where: {
          schoolId,
          invoice: { studentId, isVoided: false },
        },
        _sum: { balance: true },
        _count: { _all: true },
      }),
    ]);
    return {
      invoicesCount: invoiceAgg._count._all,
      openInvoicesCount: openCount,
      overdueInvoicesCount: overdueCount,
      installmentsCount: installmentsAgg._count._all,
      totalAmount: this.decimalToNumber(invoiceAgg._sum.totalAmount || 0),
      paidAmount: this.decimalToNumber(invoiceAgg._sum.paidAmount || 0),
      balanceAmount: this.decimalToNumber(invoiceAgg._sum.balanceAmount || 0),
      installmentsBalanceAmount: this.decimalToNumber(installmentsAgg._sum.balance || 0),
    };
  }
  async listAudienceInvoices(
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
        overdue: row.dueDate < new Date() && this.decimalToNumber(row.balanceAmount) > 0,
      })),
    };
  }
  async getAudienceInvoiceDetails(studentId: string, invoiceId: string, schoolId: string) {
    await this.assertStudentInSchool(studentId, schoolId);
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
        overdue: item.dueDate < new Date() && this.decimalToNumber(item.balance) > 0,
      })),
    };
  }
  async listAudienceInstallments(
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
        overdue: row.dueDate < new Date() && this.decimalToNumber(row.balance) > 0,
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
    await this.assertDateNotClosed(this.startOfDay(new Date()), schoolId);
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
    dto: ConfirmAudiencePaymentIntentDto,
  ) {
    const confirmIdempotencyKey = dto.idempotencyKey.trim();
    if (!confirmIdempotencyKey) {
      throw new BadRequestException('Confirm idempotency key is required');
    }
    const existingByConfirmKey = await this.prisma.feePaymentIntents.findFirst({
      where: { schoolId, confirmIdempotencyKey },
    });
    if (existingByConfirmKey) {
      if (existingByConfirmKey.id !== intentId) {
        throw new ConflictException('Confirm idempotency key already used for another intent');
      }
      if (existingByConfirmKey.status === FeePaymentIntentStatus.CONFIRMED) {
        return this.toAudiencePaymentIntentReadModel(existingByConfirmKey);
      }
    }
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const intent = await tx.feePaymentIntents.findFirst({
        where: { id: intentId, schoolId, studentId },
      });
      if (!intent) {
        throw new NotFoundException('Payment intent not found');
      }
      if (intent.status === FeePaymentIntentStatus.CONFIRMED) {
        return intent;
      }
      if (intent.status !== FeePaymentIntentStatus.PENDING) {
        throw new BadRequestException('Only pending payment intents can be confirmed');
      }
      if (intent.expiresAt && intent.expiresAt.getTime() <= now.getTime()) {
        return tx.feePaymentIntents.update({
          where: { id: intent.id },
          data: { status: FeePaymentIntentStatus.EXPIRED },
        });
      }
      if (intent.confirmIdempotencyKey && intent.confirmIdempotencyKey !== confirmIdempotencyKey) {
        throw new ConflictException(
          'Payment intent already confirmed with different idempotency key',
        );
      }
      await this.assertDateNotClosed(this.startOfDay(now), schoolId, tx);
      const allocationPlan = this.parseAllocationPlan(intent.allocationPlan);
      if (!allocationPlan.length) {
        throw new BadRequestException('Payment intent allocation plan is invalid');
      }
      const paymentIds: string[] = [];
      if (allocationPlan.some((item) => Boolean(item.invoiceId))) {
        const invoiceIds = Array.from(
          new Set(allocationPlan.map((item) => item.invoiceId).filter(Boolean)),
        );
        const invoices: any[] = await tx.feeInvoices.findMany({
          where: { schoolId, studentId, id: { in: invoiceIds }, isVoided: false },
          include: { installments: { orderBy: { sequenceNo: 'asc' } } },
        });
        if (invoices.length !== invoiceIds.length) {
          throw new BadRequestException(
            'Some invoices from payment intent are no longer available',
          );
        }
        const invoiceMap = new Map(invoices.map((item) => [item.id, item]));
        let planTotal = 0;
        for (const item of allocationPlan) {
          if (!item.invoiceId) {
            throw new BadRequestException('Payment intent allocation plan is invalid');
          }
          const invoice: any = invoiceMap.get(item.invoiceId);
          if (!invoice) {
            throw new BadRequestException('Invalid invoice allocation in payment intent');
          }
          this.ensureInvoiceWritable(invoice);
          const invoiceBalance = this.decimalToNumber(invoice.balanceAmount);
          if (item.amount <= 0 || item.amount > invoiceBalance) {
            throw new BadRequestException(
              'Payment intent can no longer be confirmed because invoice balances changed',
            );
          }
          planTotal += item.amount;
        }
        const intentAmount = this.decimalToNumber(intent.amount);
        if (this.toMoney(planTotal) !== this.toMoney(intentAmount)) {
          throw new BadRequestException(
            'Payment intent amount no longer matches selected invoices',
          );
        }
        for (const item of allocationPlan) {
          const invoice = invoiceMap.get(item.invoiceId as string);
          const paymentIdempotencyKey = `aud-${this.hashText(
            `${schoolId}:${intent.id}:${confirmIdempotencyKey}:${invoice.id}`,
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
                amount: this.toDecimal(this.toMoney(item.amount)),
                method: intent.method,
                channel: (intent as any).channel ?? null,
                note: dto.note || intent.note,
                idempotencyKey: paymentIdempotencyKey,
                referenceNo: dto.providerReference || intent.providerReference,
                receivedByUserId: requestedByUserId,
                auditMeta: {
                  action: 'AUDIENCE_PAYMENT_CONFIRMED',
                  intentId: intent.id,
                  byUserId: requestedByUserId,
                  confirmIdempotencyKey,
                  providerReference: dto.providerReference || null,
                  confirmedAt: now.toISOString(),
                  invoiceId: invoice.id,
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
            await this.recomputeInvoiceState(tx, invoice.id, schoolId);
          }
          paymentIds.push(payment.id);
        }
        const updatedIntent = await tx.feePaymentIntents.update({
          where: { id: intent.id },
          data: {
            status: FeePaymentIntentStatus.CONFIRMED,
            confirmIdempotencyKey,
            confirmedPaymentId: paymentIds[0] || null,
            confirmedPaymentIds: Array.from(new Set(paymentIds)),
            confirmedAt: now,
            providerReference: dto.providerReference || intent.providerReference,
            note: dto.note || intent.note,
            failedReason: null,
          },
        });
        return updatedIntent;
      }
      const invoice = await tx.feeInvoices.findFirst({
        where: { id: intent.invoiceId, schoolId, studentId, isVoided: false },
      });
      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }
      this.ensureInvoiceWritable(invoice);
      const installments = await tx.feeInstallments.findMany({
        where: {
          schoolId,
          invoiceId: invoice.id,
          id: { in: allocationPlan.map((item) => item.installmentId) },
        },
      });
      if (installments.length !== allocationPlan.length) {
        throw new BadRequestException(
          'Some installments from payment intent are no longer available',
        );
      }
      const installmentMap = new Map(installments.map((item) => [item.id, item]));
      let planTotal = 0;
      for (const item of allocationPlan) {
        const installment: any = installmentMap.get(item.installmentId);
        if (!installment) {
          throw new BadRequestException('Invalid installment allocation in payment intent');
        }
        const installmentBalance = this.decimalToNumber(installment.balance);
        if (item.amount <= 0 || item.amount > installmentBalance) {
          throw new BadRequestException(
            'Payment intent can no longer be confirmed because installment balances changed',
          );
        }
        planTotal += item.amount;
      }
      const invoiceBalance = this.decimalToNumber(invoice.balanceAmount);
      if (planTotal > invoiceBalance) {
        throw new BadRequestException(
          'Payment intent amount exceeds current invoice outstanding balance',
        );
      }
      const paymentIdempotencyKey = `aud-${this.hashText(
        `${schoolId}:${intent.id}:${confirmIdempotencyKey}`,
      ).slice(0, 40)}`;
      const existingPayment = await tx.feePayments.findFirst({
        where: { schoolId, idempotencyKey: paymentIdempotencyKey },
      });
      let payment = existingPayment;
      if (!payment) {
        const receiptNumber = await this.generateReceiptNumber(tx, schoolId);
        payment = await tx.feePayments.create({
          data: {
            schoolId,
            invoiceId: invoice.id,
            studentId,
            paymentDate: now,
            receiptNumber,
            amount: this.toDecimal(this.toMoney(planTotal)),
            method: intent.method,
            channel: (intent as any).channel ?? null,
            note: dto.note || intent.note,
            idempotencyKey: paymentIdempotencyKey,
            referenceNo: dto.providerReference || intent.providerReference,
            receivedByUserId: requestedByUserId,
            auditMeta: {
              action: 'AUDIENCE_PAYMENT_CONFIRMED',
              intentId: intent.id,
              byUserId: requestedByUserId,
              confirmIdempotencyKey,
              providerReference: dto.providerReference || null,
              confirmedAt: now.toISOString(),
            },
          },
        });
        await this.applyPaymentAllocations(
          tx,
          invoice.id,
          payment.id,
          this.toMoney(planTotal),
          allocationPlan,
          schoolId,
        );
      }
      await this.tryCreatePaymentLedgerJournal(tx, {
        payment,
        invoice,
        user: { id: requestedByUserId },
        schoolId,
        sourceEventType: 'CONFIRMED',
      });
      await this.recomputeInvoiceState(tx, invoice.id, schoolId);
      return tx.feePaymentIntents.update({
        where: { id: intent.id },
        data: {
          status: FeePaymentIntentStatus.CONFIRMED,
          confirmIdempotencyKey,
          confirmedPaymentId: payment.id,
          confirmedPaymentIds: [payment.id],
          confirmedAt: now,
          providerReference: dto.providerReference || intent.providerReference,
          note: dto.note || intent.note,
          failedReason: null,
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
        orderBy: [{ issueDate: 'asc' }, { createdAt: 'asc' }],
      });
      if (invoices.length !== selectedInvoiceIds.length) {
        throw new NotFoundException('Invoice not found for selected student');
      }
      invoices.forEach((invoice) => this.ensureInvoiceWritable(invoice));
      const totalPayable = this.toMoney(
        invoices.reduce((sum, item) => sum + this.decimalToNumber(item.balanceAmount), 0),
      );
      if (this.toMoney(amount) !== totalPayable) {
        throw new BadRequestException('Payment amount must match selected invoice balances');
      }
      return {
        invoiceId: invoices[0].id,
        invoiceIds: invoices.map((item) => item.id),
        installmentIds: [],
        plan: invoices.map((invoice) => ({
          invoiceId: invoice.id,
          amount: this.toMoney(this.decimalToNumber(invoice.balanceAmount)),
        })),
      };
    }
    const invoice: any = await this.prisma.feeInvoices.findFirst({
      where: {
        schoolId,
        studentId,
        isVoided: false,
      },
      orderBy: [{ issueDate: 'asc' }, { createdAt: 'asc' }],
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found for selected student');
    }
    this.ensureInvoiceWritable(invoice);
    let installments = await this.prisma.feeInstallments.findMany({
      where: {
        schoolId,
        invoiceId: invoice.id,
        ...(installmentIds.length ? { id: { in: installmentIds } } : {}),
      },
      orderBy: [{ dueDate: 'asc' }, { sequenceNo: 'asc' }],
    });
    if (!installments.length) {
      throw new BadRequestException('No payable installments found for selected target');
    }
    const payableStatuses = new Set([
      FeeInstallmentStatus.Open,
      FeeInstallmentStatus.Partial,
      FeeInstallmentStatus.Overdue,
    ]);
    installments = installments.filter(
      (item) => payableStatuses.has(item.status) && this.decimalToNumber(item.balance) > 0,
    );
    if (!installments.length) {
      throw new BadRequestException('Selected target has no payable installments');
    }
    const totalPayable = this.toMoney(
      installments.reduce((sum, item) => sum + this.decimalToNumber(item.balance), 0),
    );
    if (amount > totalPayable) {
      throw new BadRequestException('Payment amount exceeds payable balance for selected target');
    }
    const plan: Array<{ installmentId: string; amount: number }> = [];
    let remaining = amount;
    for (const installment of installments) {
      if (remaining <= 0) break;
      const balance = this.decimalToNumber(installment.balance);
      const allocated = this.toMoney(Math.min(balance, remaining));
      if (allocated <= 0) continue;
      plan.push({ installmentId: installment.id, amount: allocated });
      remaining = this.toMoney(remaining - allocated);
    }
    if (remaining > 0) {
      throw new BadRequestException('Unable to allocate payment amount to selected installments');
    }
    return {
      invoiceId: invoice.id,
      invoiceIds: [invoice.id],
      installmentIds: installments.map((item) => item.id),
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
    const from = this.startOfDay(date);
    const to = this.endOfDay(date);
    const paymentWhere = {
      schoolId,
      paymentDate: { gte: from, lte: to },
      ...(cashierUserId ? { receivedByUserId: cashierUserId } : {}),
    };
    const adjustmentWhere = {
      schoolId,
      effectiveDate: { gte: from, lte: to },
    };
    const reversalWhere = {
      schoolId,
      createdAt: { gte: from, lte: to },
    };
    const [payments, byMethod, adjustments, reversals] = await Promise.all([
      this.prisma.feePayments.findMany({ where: paymentWhere }),
      this.prisma.feePayments.groupBy({
        by: ['method'],
        where: paymentWhere,
        _sum: { amount: true, reversedAmount: true },
        _count: { _all: true },
      }),
      this.prisma.feeAdjustments.findMany({ where: adjustmentWhere }),
      this.prisma.feePaymentReversals.findMany({ where: reversalWhere }),
    ]);
    const totalPayments = payments.reduce(
      (sum, item) => sum + this.decimalToNumber(item.amount),
      0,
    );
    const totalReversals = reversals.reduce(
      (sum, item) => sum + this.decimalToNumber(item.amount),
      0,
    );
    const creditAdjustments = adjustments
      .filter((item) => item.type === 'Credit')
      .reduce((sum, item) => sum + this.decimalToNumber(item.amount), 0);
    const debitAdjustments = adjustments
      .filter((item) => item.type === 'Debit')
      .reduce((sum, item) => sum + this.decimalToNumber(item.amount), 0);
    const netMovement = this.toMoney(
      totalPayments - totalReversals + debitAdjustments - creditAdjustments,
    );
    const byMethodRows = byMethod.map((row) => ({
      method: row.method,
      count: row._count._all,
      total: this.toMoney(this.decimalToNumber(row._sum.amount || 0)),
      reversedTotal: this.toMoney(this.decimalToNumber(row._sum.reversedAmount || 0)),
    }));
    const cashRow = byMethodRows.find((row) => row.method === 'Cash');
    // What the drawer should hold for this cashier/day: cash received
    // minus cash payments already reversed. Card/online never touch it.
    const expectedCashTotal = this.toMoney(
      Math.max(0, (cashRow?.total || 0) - (cashRow?.reversedTotal || 0)),
    );
    return {
      date: from.toISOString().slice(0, 10),
      cashierUserId: cashierUserId || null,
      paymentsCount: payments.length,
      paymentsTotal: this.toMoney(totalPayments),
      reversalsCount: reversals.length,
      reversalsTotal: this.toMoney(totalReversals),
      adjustmentsCount: adjustments.length,
      creditAdjustmentsTotal: this.toMoney(creditAdjustments),
      debitAdjustmentsTotal: this.toMoney(debitAdjustments),
      netMovement,
      expectedCashTotal,
      byMethod: byMethodRows,
    };
  }
  async assertDateNotClosed(date, schoolId, tx = null) {
    const prisma = tx || this.prisma;
    const closeDate = this.startOfDay(date);
    const snapshot = await prisma.feeDayCloseSnapshots.findFirst({
      where: {
        schoolId,
        closeDate,
      },
      select: { id: true },
    });
    if (snapshot) {
      throw new BadRequestException(
        `Operations are locked after day-close for ${closeDate.toISOString().slice(0, 10)}`,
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
    const installments = await tx.feeInstallments.findMany({
      where: { schoolId, invoiceId },
      orderBy: { sequenceNo: 'asc' },
    });
    if (!installments.length) {
      if (allocations.length) {
        throw new BadRequestException('Invoice has no installments');
      }
      return;
    }
    const normalizedAllocations = allocations.length
      ? allocations.map((a) => ({
          installmentId: a.installmentId,
          amount: this.toMoney(a.amount),
        }))
      : this.autoAllocate(installments, paymentAmount);
    const totalAllocated = normalizedAllocations.reduce((sum, item) => sum + item.amount, 0);
    if (Number(totalAllocated.toFixed(2)) !== Number(paymentAmount.toFixed(2))) {
      throw new BadRequestException('Allocated amount must exactly match payment amount');
    }
    for (const allocation of normalizedAllocations) {
      const installment = installments.find((i) => i.id === allocation.installmentId);
      if (!installment) {
        throw new BadRequestException('Invalid installment allocation');
      }
      const remaining = this.decimalToNumber(installment.balance);
      if (allocation.amount > remaining) {
        throw new BadRequestException('Allocation exceeds installment outstanding balance');
      }
      const nextPaid = this.decimalToNumber(installment.paidAmount) + allocation.amount;
      const nextBalance = remaining - allocation.amount;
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
      await tx.feePaymentAllocations.create({
        data: {
          schoolId,
          paymentId,
          installmentId: installment.id,
          amount: this.toDecimal(allocation.amount),
          currency: payment?.currency ?? null,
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
    const credits = adjustments
      .filter((a) => a.type === 'Credit')
      .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
    const debits = adjustments
      .filter((a) => a.type === 'Debit')
      .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
    const snapshot = invoice.financialIdentitySnapshot;
    const gross = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
      ? snapshot.grossAmount
      : undefined;
    const snapshotGross = typeof gross === 'string' || typeof gross === 'number' ? Number(gross) : NaN;
    // The installment schedule can already include the sibling discount, and
    // totalAmount is updated after adjustments. Generated invoices therefore
    // need their immutable original gross, not either mutable projection.
    const baseTotal = Number.isFinite(snapshotGross) && snapshotGross >= 0
      ? snapshotGross
      : installments.length ? installmentsTotal : invoice.totalAmount;
    const total = new Prisma.Decimal(baseTotal).plus(debits).minus(credits);
    const balance = total.minus(paid);
    const status = this.determineInvoiceStatus(
      balance.toNumber(),
      paid.toNumber(),
      invoice.dueDate,
      this.startOfDay(new Date()),
    );
    await tx.feeInvoices.update({
      where: { id: invoiceId },
      data: {
        totalAmount: total,
        paidAmount: paid,
        balanceAmount: balance,
        status,
        isClosed: status === FeeInvoiceStatus.Paid || invoice.isVoided,
      },
    });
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
  async ensureNoDuplicatePayment(schoolId, dto, user) {
    const recentWindowStart = new Date(Date.now() - 2 * 60 * 1000);
    if (dto.referenceNo) {
      const byReference = await this.prisma.feePayments.findFirst({
        where: {
          schoolId,
          invoiceId: dto.invoiceId,
          referenceNo: dto.referenceNo,
        },
      });
      if (byReference) {
        throw new BadRequestException('Duplicate payment reference is not allowed');
      }
    }
    const bySignature = await this.prisma.feePayments.findFirst({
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
    if (bySignature) {
      throw new BadRequestException('Potential duplicate payment detected in recent window');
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
    const persistedAmount = this.decimalToNumber(invoice.totalAmount);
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
    if (
      JSON.stringify(persistedInstallments) !== JSON.stringify(snapshotInstallments) ||
      snapshotInstallments.length !== context.expectedInstallmentCount ||
      JSON.stringify(snapshotInstallments.map((row: any) => row.dueDate)) !==
        JSON.stringify(context.expectedInstallmentDueDates)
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
    const prefix = `RCPT-${this.formatDateCompact(new Date())}`;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const countToday = await tx.feePayments.count({
        where: { schoolId, receiptNumber: { startsWith: `${prefix}-` } },
      });
      const candidate = `${prefix}-${String(countToday + attempt + 1).padStart(6, '0')}`;
      const exists = await tx.feePayments.findFirst({
        where: { schoolId, receiptNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
    }
    return `${prefix}-${Date.now()}`;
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
