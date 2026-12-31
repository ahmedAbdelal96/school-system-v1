import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceOperatingMode,
  FinancialPeriodStatus,
  LedgerAccountType,
  LedgerJournalStatus,
  LedgerNormalBalance,
  Prisma,
} from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { FINANCE_DEFINITIONS, schoolWindowFor } from '../../../common/finance/finance-definitions';
import { detectSaudiNationality, splitVatInclusive, TaxTreatment } from '../../platform/printing/services/tax-calc';
import { originalInvoiceAmount } from '../fees-finance/finance-invoice-amount';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import {
  ApplyLedgerBackfillDto,
  ApplyReconciliationSafeDto,
  QueryFinanceCurrencyResolutionDto,
  QueryLedgerDto,
  ResolveFinanceCurrencyDto,
} from './dto';
import {
  CreateManualJournalDto,
  CreateOpeningBalanceDto,
  QueryLedgerAccountsDto,
} from './dto';
import {
  LedgerBackfillApplyResponseEntity,
  LedgerBackfillApplyResultEntity,
  LedgerAccountEntity,
  LedgerAccountTreeEntity,
  LedgerJournalEntity,
  LedgerBackfillDryRunBucketEntity,
  LedgerBackfillDryRunDetailEntity,
  LedgerBackfillDryRunResponseEntity,
  LedgerPostingEntity,
  LedgerSeedAccountsResponseEntity,
  LedgerStatementEntryEntity,
  LedgerStudentStatementResponseEntity,
  LedgerStudentStatementSummaryEntity,
  LedgerReconciliationBucketEntity,
  LedgerReconciliationSummaryEntity,
  LedgerTrialBalanceResponseEntity,
  LedgerTrialBalanceRowEntity,
  LedgerTrialBalanceSummaryEntity,
  FinanceCurrencyResolutionDryRunEntity,
  FinanceCurrencyResolutionRowEntity,
  FinanceReconciliationApplySafeEntity,
  FinanceReconciliationDryRunEntity,
} from './entities';

type PrismaDecimalLike = { toNumber: () => number } | number | string | null | undefined;
type LedgerDbClient = Prisma.TransactionClient | PrismaService;
type BackfillAccountCodes = { receivable: string; revenue: string; cash: string; bank: string; clearing: string; discount: string };

export type LedgerJournalLineInput = {
  accountCode?: string;
  accountId?: string;
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  studentId?: string | null;
  invoiceId?: string | null;
  paymentId?: string | null;
  adjustmentId?: string | null;
  reversalId?: string | null;
  walletId?: string | null;
  cafeteriaOrderId?: string | null;
  termId?: string | null;
  classId?: string | null;
  memo?: string | null;
  dimensionMeta?: Prisma.InputJsonValue | null;
};

export type CreateLedgerJournalInput = {
  schoolId: string;
  journalDate: Date;
  sourceType: string;
  sourceId?: string | null;
  sourceEventType: string;
  description?: string | null;
  currency?: string;
  sourceIdempotencyKey?: string | null;
  requestHash?: string | null;
  createdBy?: string | null;
  reversalOfJournalId?: string | null;
  financialPeriodId?: string | null;
  lines: LedgerJournalLineInput[];
};

export const FINANCE_MAPPING_KEYS = [
  'STUDENT_RECEIVABLE',
  'TUITION_REVENUE',
  'CASH',
  'BANK',
  'PAYMENT_CLEARING',
  'DISCOUNTS_WAIVERS',
  'WALLET_LIABILITY',
  'WALLET_CLEARING',
  'PARTNER_PAYABLE',
  'PARTNER_PAYMENT',
  'PARTNER_RECEIVABLE',
  'PARTNER_SETTLEMENT_RECEIPT',
  'OPENING_BALANCE_EQUITY',
  'RETAINED_EARNINGS',
  'STUDENT_CREDIT',
  'ACTIVITY_REVENUE',
  'CAFETERIA_REVENUE',
  'VAT_PAYABLE',
  'SUPPLIER_PAYABLE',
  'PAYROLL_PAYABLE',
  'PAYROLL_DEDUCTIONS_PAYABLE',
  'OPERATING_EXPENSE',
  'SALARIES_EXPENSE',
  'PURCHASES_EXPENSE',
  'CARD_CLEARING',
] as const;

/** Account type each mapping key must point at (checked when mapping). */
export const FINANCE_MAPPING_ACCOUNT_TYPES: Record<string, LedgerAccountType[]> = {
  STUDENT_RECEIVABLE: [LedgerAccountType.RECEIVABLE, LedgerAccountType.ASSET],
  TUITION_REVENUE: [LedgerAccountType.REVENUE],
  CASH: [LedgerAccountType.ASSET],
  BANK: [LedgerAccountType.ASSET],
  PAYMENT_CLEARING: [LedgerAccountType.CLEARING, LedgerAccountType.ASSET],
  DISCOUNTS_WAIVERS: [LedgerAccountType.EXPENSE],
  WALLET_LIABILITY: [LedgerAccountType.LIABILITY],
  WALLET_CLEARING: [LedgerAccountType.CLEARING],
  PARTNER_PAYABLE: [LedgerAccountType.LIABILITY],
  PARTNER_PAYMENT: [LedgerAccountType.ASSET, LedgerAccountType.CLEARING],
  PARTNER_RECEIVABLE: [LedgerAccountType.RECEIVABLE, LedgerAccountType.ASSET],
  PARTNER_SETTLEMENT_RECEIPT: [LedgerAccountType.ASSET, LedgerAccountType.CLEARING],
  OPENING_BALANCE_EQUITY: [LedgerAccountType.EQUITY],
  RETAINED_EARNINGS: [LedgerAccountType.EQUITY],
  STUDENT_CREDIT: [LedgerAccountType.LIABILITY],
  ACTIVITY_REVENUE: [LedgerAccountType.REVENUE],
  CAFETERIA_REVENUE: [LedgerAccountType.REVENUE],
  VAT_PAYABLE: [LedgerAccountType.LIABILITY],
  SUPPLIER_PAYABLE: [LedgerAccountType.LIABILITY],
  PAYROLL_PAYABLE: [LedgerAccountType.LIABILITY],
  PAYROLL_DEDUCTIONS_PAYABLE: [LedgerAccountType.LIABILITY],
  OPERATING_EXPENSE: [LedgerAccountType.EXPENSE],
  SALARIES_EXPENSE: [LedgerAccountType.EXPENSE],
  PURCHASES_EXPENSE: [LedgerAccountType.EXPENSE],
  CARD_CLEARING: [LedgerAccountType.CLEARING, LedgerAccountType.ASSET],
};
export type FinanceMappingKey = (typeof FINANCE_MAPPING_KEYS)[number];

export type ReverseLedgerJournalOptions = {
  sourceType?: string;
  sourceId?: string | null;
  sourceEventType?: string;
  sourceIdempotencyKey?: string | null;
  description?: string | null;
};

type LedgerBackfillDryRunStatus =
  | 'ALREADY_JOURNALED'
  | 'WOULD_CREATE'
  | 'SKIPPED_MISSING_ACCOUNT'
  | 'SKIPPED_UNSUPPORTED_METHOD'
  | 'SKIPPED_INVALID_STATE';

type LedgerBackfillApplyStatus =
  | 'CREATED'
  | 'SKIPPED_ALREADY_JOURNALED'
  | 'SKIPPED_MISSING_ACCOUNT'
  | 'SKIPPED_UNSUPPORTED_METHOD'
  | 'SKIPPED_INVALID_STATE'
  | 'FAILED';

type LedgerAccountBlueprint = {
  code: string;
  name: string;
  nameAr?: string | null;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE' | 'RECEIVABLE' | 'CLEARING';
  normalBalance: 'DEBIT' | 'CREDIT';
  parentCode?: string | null;
};

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  getDefaultAccountBlueprints(): LedgerAccountBlueprint[] {
    return [
      { code: '1000', name: 'Assets', nameAr: 'الأصول', type: 'ASSET', normalBalance: 'DEBIT' },
      {
        code: '1100',
        name: 'Cash on Hand',
        nameAr: 'النقدية بالصندوق',
        type: 'ASSET',
        normalBalance: 'DEBIT',
        parentCode: '1000',
      },
      {
        code: '1200',
        name: 'Cash in Bank',
        nameAr: 'النقدية بالبنك',
        type: 'ASSET',
        normalBalance: 'DEBIT',
        parentCode: '1000',
      },
      {
        code: '1300',
        name: 'Payment Gateway Clearing',
        nameAr: 'تسوية بوابة الدفع',
        type: 'CLEARING',
        normalBalance: 'DEBIT',
        parentCode: '1000',
      },
      {
        code: '1400',
        name: 'Student Receivables',
        nameAr: 'مستحقات الطلاب',
        type: 'RECEIVABLE',
        normalBalance: 'DEBIT',
        parentCode: '1000',
      },
      { code: '2000', name: 'Liabilities', nameAr: 'الالتزامات', type: 'LIABILITY', normalBalance: 'CREDIT' },
      {
        code: '2300',
        name: 'Partner Payables',
        nameAr: 'مستحقات الشركاء',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2400',
        name: 'Partner Receivables',
        nameAr: 'مستحقات المدرسة لدى الشركاء',
        type: 'RECEIVABLE',
        normalBalance: 'DEBIT',
        parentCode: '1000',
      },
      {
        code: '2100',
        name: 'Wallet Liability',
        nameAr: 'التزام المحفظة',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2150',
        name: 'Student Credit Balances',
        nameAr: 'أرصدة الطلاب الدائنة',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2200',
        name: 'VAT Payable',
        nameAr: 'ضريبة القيمة المضافة المستحقة',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2250',
        name: 'Supplier Payables',
        nameAr: 'مستحقات الموردين',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2260',
        name: 'Payroll Payable',
        nameAr: 'رواتب مستحقة للموظفين',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      {
        code: '2270',
        name: 'Payroll Deductions Payable',
        nameAr: 'استقطاعات رواتب مستحقة',
        type: 'LIABILITY',
        normalBalance: 'CREDIT',
        parentCode: '2000',
      },
      { code: '3000', name: 'Revenue', nameAr: 'الإيرادات', type: 'REVENUE', normalBalance: 'CREDIT' },
      {
        code: '3100',
        name: 'Tuition Revenue',
        nameAr: 'إيراد الرسوم الدراسية',
        type: 'REVENUE',
        normalBalance: 'CREDIT',
        parentCode: '3000',
      },
      { code: '6000', name: 'Equity', nameAr: 'حقوق الملكية', type: 'EQUITY', normalBalance: 'CREDIT' },
      {
        code: '6100',
        name: 'Opening Balance Equity',
        nameAr: 'حقوق ملكية الأرصدة الافتتاحية',
        type: 'EQUITY',
        normalBalance: 'CREDIT',
        parentCode: '6000',
      },
      {
        code: '6200',
        name: 'Retained Earnings',
        nameAr: 'الأرباح المحتجزة',
        type: 'EQUITY',
        normalBalance: 'CREDIT',
        parentCode: '6000',
      },
      {
        code: '3300',
        name: 'Activity Revenue',
        nameAr: 'إيراد الأنشطة',
        type: 'REVENUE',
        normalBalance: 'CREDIT',
        parentCode: '3000',
      },
      {
        code: '3200',
        name: 'Cafeteria Revenue',
        nameAr: 'إيراد الكافتيريا',
        type: 'REVENUE',
        normalBalance: 'CREDIT',
        parentCode: '3000',
      },
      { code: '4000', name: 'Expenses', nameAr: 'المصروفات', type: 'EXPENSE', normalBalance: 'DEBIT' },
      {
        code: '4100',
        name: 'Discounts / Waivers',
        nameAr: 'الخصومات / الإعفاءات',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      {
        code: '4200',
        name: 'Refunds / Reversals',
        nameAr: 'الاستردادات / الإعكاسات',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      {
        code: '4300',
        name: 'Gateway Fees',
        nameAr: 'رسوم بوابة الدفع',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      {
        code: '4400',
        name: 'Operating Expenses',
        nameAr: 'مصروفات تشغيلية',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      {
        code: '4500',
        name: 'Salaries and Wages',
        nameAr: 'رواتب وأجور',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      {
        code: '4600',
        name: 'Purchases',
        nameAr: 'مشتريات',
        type: 'EXPENSE',
        normalBalance: 'DEBIT',
        parentCode: '4000',
      },
      { code: '5000', name: 'Clearing', nameAr: 'التسويات', type: 'CLEARING', normalBalance: 'DEBIT' },
      {
        code: '5100',
        name: 'POS Clearing',
        nameAr: 'تسوية نقاط البيع',
        type: 'CLEARING',
        normalBalance: 'DEBIT',
        parentCode: '5000',
      },
      {
        code: '5200',
        name: 'Wallet Clearing',
        nameAr: 'تسوية المحفظة',
        type: 'CLEARING',
        normalBalance: 'DEBIT',
        parentCode: '5000',
      },
    ];
  }

  private async backfillAccountCodes(client: LedgerDbClient, schoolId: string): Promise<BackfillAccountCodes> {
    const [mappings, settings] = await Promise.all([
      client.financeAccountMappings.findMany({ where: { schoolId, isActive: true }, include: { account: true } }),
      client.schoolSettings.findUnique({ where: { schoolId }, select: { financeMode: true } }),
    ]);
    const definitions = [
      ['receivable', 'STUDENT_RECEIVABLE', '1400'], ['revenue', 'TUITION_REVENUE', '3100'],
      ['cash', 'CASH', '1100'], ['bank', 'BANK', '1200'],
      ['clearing', 'PAYMENT_CLEARING', '1300'], ['discount', 'DISCOUNTS_WAIVERS', '4100'],
    ] as const;
    const result = {} as BackfillAccountCodes;
    for (const [field, key, fallback] of definitions) {
      const mapping = mappings.find((row) => row.mappingKey === key);
      if (mapping && (!mapping.account.isActive || mapping.account.schoolId !== schoolId)) {
        throw new ConflictException(`Invalid account mapping: ${key}`);
      }
      result[field] = mapping?.account.code ??
        (settings?.financeMode === FinanceOperatingMode.FullAccounting ? `missing-mapping:${key}` : fallback);
    }
    return result;
  }

  private backfillPaymentCode(method: string, codes: BackfillAccountCodes): string | null {
    const fallback = this.resolveBackfillPaymentDebitAccountCode(method);
    return fallback === '1100' ? codes.cash : fallback === '1200' ? codes.bank : fallback === '1300' ? codes.clearing : null;
  }

  private async createBackfillInvoiceJournal(
    tx: Prisma.TransactionClient,
    context: {
      invoice: {
        id: string;
        invoiceNumber: string;
        studentId: string;
        termId?: string | null;
        totalAmount: any;
        financialIdentitySnapshot?: Prisma.JsonValue | null;
        adjustments?: Array<{ type: string; amount: Prisma.Decimal }>;
        issueDate: Date;
        structureId?: string | null;
      };
      schoolId: string;
      userId?: string | null;
    },
  ): Promise<LedgerJournalEntity | null> {
    const codes = await this.backfillAccountCodes(tx, context.schoolId);
    const requiredCodes = [codes.receivable, codes.revenue];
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
      this.logger.warn(
        `Skipping backfill invoice journal for ${context.invoice.invoiceNumber} in school ${context.schoolId}: missing required ledger accounts ${missingCodes.join(', ')}`,
      );
      return null;
    }

    let classId: string | null = null;
    if (context.invoice.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    const gross = originalInvoiceAmount(context.invoice);
    const split = await this.invoiceVatSplit(tx, context.schoolId, context.invoice.studentId, gross);
    if (split.vatAmount > 0) {
      await this.ensureBlueprintAccounts(tx, context.schoolId, ['2200']);
    }
    return this.createJournal(
      {
        schoolId: context.schoolId,
        journalDate: context.invoice.issueDate,
        sourceType: 'FeeInvoice',
        sourceId: context.invoice.id,
        sourceEventType: 'CREATED',
        description: `Fee invoice created: ${context.invoice.invoiceNumber}`,
        sourceIdempotencyKey: `ledger:fee-invoice-created:${context.invoice.id}`,
        createdBy: context.userId ?? null,
        lines: [
          {
            accountCode: codes.receivable,
            direction: 'DEBIT',
            amount: gross.toNumber(),
            studentId: context.invoice.studentId,
            invoiceId: context.invoice.id,
            termId: context.invoice.termId ?? null,
            classId,
            memo: `Invoice ${context.invoice.invoiceNumber}`,
          },
          {
            accountCode: codes.revenue,
            direction: 'CREDIT',
            amount: split.subtotal,
            studentId: context.invoice.studentId,
            invoiceId: context.invoice.id,
            termId: context.invoice.termId ?? null,
            classId,
            memo: `Invoice ${context.invoice.invoiceNumber} (إيراد صافي من الضريبة)`,
          },
          ...(split.vatAmount > 0
            ? [{
                accountCode: '2200',
                direction: 'CREDIT' as const,
                amount: split.vatAmount,
                studentId: context.invoice.studentId,
                invoiceId: context.invoice.id,
                termId: context.invoice.termId ?? null,
                classId,
                memo: `Invoice ${context.invoice.invoiceNumber} (ضريبة قيمة مضافة مستحقة)`,
              }]
            : []),
        ],
      },
      tx,
    );
  }

  private async createBackfillPaymentJournal(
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
        termId?: string | null;
        structureId?: string | null;
      };
      schoolId: string;
      userId?: string | null;
      sourceEventType: 'RECEIVED' | 'CONFIRMED';
    },
  ): Promise<LedgerJournalEntity | null> {
    const codes = await this.backfillAccountCodes(tx, context.schoolId);
    const debitAccountCode = this.backfillPaymentCode(context.payment.method, codes);
    if (!debitAccountCode) {
      this.logger.warn(
        `Skipping backfill payment journal for ${context.payment.id} in school ${context.schoolId}: unsupported payment method "${context.payment.method}"`,
      );
      return null;
    }

    const requiredCodes = [debitAccountCode, codes.receivable];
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
      this.logger.warn(
        `Skipping backfill payment journal for ${context.payment.id} in school ${context.schoolId}: missing required ledger accounts ${missingCodes.join(', ')}`,
      );
      return null;
    }

    let classId: string | null = null;
    if (context.invoice.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    return this.createJournal(
      {
        schoolId: context.schoolId,
        journalDate: context.payment.paymentDate,
        sourceType: 'FeePayment',
        sourceId: context.payment.id,
        sourceEventType: context.sourceEventType,
        description: `Fee payment ${context.sourceEventType.toLowerCase()}: ${context.payment.receiptNumber}`,
        sourceIdempotencyKey: `ledger:fee-payment-${context.sourceEventType.toLowerCase()}:${context.payment.id}`,
        createdBy: context.userId ?? null,
        lines: [
          {
            accountCode: debitAccountCode,
            direction: 'DEBIT',
            amount: this.toNumber(context.payment.amount),
            studentId: context.payment.studentId,
            invoiceId: context.payment.invoiceId,
            paymentId: context.payment.id,
            termId: context.invoice.termId ?? null,
            classId,
            memo: `Payment ${context.payment.receiptNumber}`,
          },
          {
            accountCode: codes.receivable,
            direction: 'CREDIT',
            amount: this.toNumber(context.payment.amount),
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
  }

  private async createBackfillAdjustmentJournal(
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
        termId?: string | null;
        structureId?: string | null;
      };
      schoolId: string;
      userId?: string | null;
    },
  ): Promise<LedgerJournalEntity | null> {
    const isCredit = context.adjustment.type === 'Credit';
    const codes = await this.backfillAccountCodes(tx, context.schoolId);
    const requiredCodes = isCredit ? [codes.discount, codes.receivable] : [codes.receivable, codes.revenue];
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
      this.logger.warn(
        `Skipping backfill adjustment journal for ${context.adjustment.id} in school ${context.schoolId}: missing required ledger accounts ${missingCodes.join(', ')}`,
      );
      return null;
    }

    let classId: string | null = null;
    if (context.invoice.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    return this.createJournal(
      {
        schoolId: context.schoolId,
        journalDate: context.adjustment.effectiveDate,
        sourceType: 'FeeAdjustment',
        sourceId: context.adjustment.id,
        sourceEventType: 'CREATED',
        description: `Fee adjustment created: ${context.adjustment.reason}`,
        sourceIdempotencyKey: `ledger:fee-adjustment-created:${context.adjustment.id}`,
        createdBy: context.userId ?? null,
        lines: isCredit
          ? [
              {
                accountCode: codes.discount,
                direction: 'DEBIT',
                amount: this.toNumber(context.adjustment.amount),
                studentId: context.adjustment.studentId,
                invoiceId: context.adjustment.invoiceId,
                adjustmentId: context.adjustment.id,
                termId: context.invoice.termId ?? null,
                classId,
                memo: context.adjustment.reason,
              },
              {
                accountCode: codes.receivable,
                direction: 'CREDIT',
                amount: this.toNumber(context.adjustment.amount),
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
                accountCode: codes.receivable,
                direction: 'DEBIT',
                amount: this.toNumber(context.adjustment.amount),
                studentId: context.adjustment.studentId,
                invoiceId: context.adjustment.invoiceId,
                adjustmentId: context.adjustment.id,
                termId: context.invoice.termId ?? null,
                classId,
                memo: context.adjustment.reason,
              },
              {
                accountCode: codes.revenue,
                direction: 'CREDIT',
                amount: this.toNumber(context.adjustment.amount),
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
  }

  private async createBackfillPaymentReversalJournal(
    tx: Prisma.TransactionClient,
    context: {
      reversal: {
        id: string;
        amount: any;
        reason: string;
        createdAt?: Date;
      };
      payment: {
        id: string;
        invoiceId: string;
        studentId: string;
        amount: any;
        method: string;
        receiptNumber: string;
        invoice?: {
          termId?: string | null;
          structureId?: string | null;
        } | null;
      };
      originalJournalId?: string | null;
      schoolId: string;
      userId?: string | null;
    },
  ): Promise<LedgerJournalEntity | null> {
    if (context.originalJournalId) {
      return this.createPaymentReversalJournal({
        schoolId: context.schoolId, paymentId: context.payment.id, originalJournalId: context.originalJournalId,
        reversalId: context.reversal.id, amount: this.toNumber(context.reversal.amount), reason: context.reversal.reason,
        receiptNumber: context.payment.receiptNumber, createdBy: context.userId, journalDate: context.reversal.createdAt,
      }, tx);
    }

    const debitAccountCode = this.resolveBackfillPaymentDebitAccountCode(context.payment.method);
    if (!debitAccountCode) {
      this.logger.warn(
        `Skipping backfill payment reversal journal for ${context.reversal.id} in school ${context.schoolId}: unsupported payment method "${context.payment.method}"`,
      );
      return null;
    }

    const requiredCodes = [debitAccountCode, '1400'];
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
      this.logger.warn(
        `Skipping backfill payment reversal journal for ${context.reversal.id} in school ${context.schoolId}: missing required ledger accounts ${missingCodes.join(', ')}`,
      );
      return null;
    }

    let classId: string | null = null;
    if (context.payment.invoice?.structureId) {
      const structure = await tx.feeStructures.findFirst({
        where: { id: context.payment.invoice.structureId, schoolId: context.schoolId },
        select: { classId: true },
      });
      classId = structure?.classId ?? null;
    }

    return this.createJournal(
      {
        schoolId: context.schoolId,
        journalDate: context.reversal.createdAt ?? new Date(),
        sourceType: 'FeePaymentReversal',
        sourceId: context.reversal.id,
        sourceEventType: 'CREATED',
        description: `Payment reversal: ${context.payment.receiptNumber}`,
        sourceIdempotencyKey: `ledger:fee-payment-reversal-created:${context.reversal.id}`,
        createdBy: context.userId ?? null,
        lines: [
          {
            accountCode: '1400',
            direction: 'DEBIT',
            amount: this.toNumber(context.reversal.amount),
            studentId: context.payment.studentId,
            invoiceId: context.payment.invoiceId,
            paymentId: context.payment.id,
            reversalId: context.reversal.id,
            termId: context.payment.invoice?.termId ?? null,
            classId,
            memo: context.reversal.reason,
          },
          {
            accountCode: debitAccountCode,
            direction: 'CREDIT',
            amount: this.toNumber(context.reversal.amount),
            studentId: context.payment.studentId,
            invoiceId: context.payment.invoiceId,
            paymentId: context.payment.id,
            reversalId: context.reversal.id,
            termId: context.payment.invoice?.termId ?? null,
            classId,
            memo: context.reversal.reason,
          },
        ],
      },
      tx,
    );
  }

  /**
   * VAT split of a VAT-inclusive fee total by the student's nationality
   * treatment. Revenue is recognised net; the tax part is a liability
   * (2200), never revenue. No tax settings -> no split (rate 0).
   */
  async invoiceVatSplit(
    client: LedgerDbClient,
    schoolId: string,
    studentId: string,
    gross: Prisma.Decimal,
  ): Promise<{ subtotal: number; vatAmount: number; vatRate: number; treatment: TaxTreatment; isSaudi: boolean | null }> {
    const db = client as any;
    const settings = await db.schoolTaxSettings?.findFirst?.({ where: { schoolId } });
    if (!settings || !(Number(settings.vatRate) > 0)) {
      return { subtotal: gross.toNumber(), vatAmount: 0, vatRate: 0, treatment: 'exempt', isSaudi: null };
    }
    const student = await db.students?.findFirst?.({
      where: { id: studentId, schoolId },
      select: { nationality: true },
    });
    const detected = detectSaudiNationality(student?.nationality);
    const isSaudi = detected ?? settings.country === 'SA';
    const treatment = (isSaudi ? settings.saudiTreatment : settings.nonSaudiTreatment) as TaxTreatment;
    const split = splitVatInclusive(gross.toNumber(), treatment, Number(settings.vatRate));
    return { ...split, treatment, isSaudi: detected };
  }

  /** Create missing default-blueprint accounts inside the transaction. */
  async ensureBlueprintAccounts(client: LedgerDbClient, schoolId: string, codes: string[]): Promise<void> {
    const blueprints = new Map(this.getDefaultAccountBlueprints().map((b) => [b.code, b]));
    const ordered: string[] = [];
    const visit = (code: string) => {
      const bp = blueprints.get(code);
      if (!bp || ordered.includes(code)) return;
      if (bp.parentCode) visit(bp.parentCode);
      ordered.push(code);
    };
    codes.forEach(visit);
    if (!ordered.length) return;
    const existing = await client.ledgerAccount.findMany({
      where: { schoolId, code: { in: ordered } },
      select: { id: true, code: true, type: true, isActive: true },
    });
    const byCode = new Map(existing.map((a) => [a.code, a]));
    const idByCode = new Map(existing.map((a) => [a.code, a.id]));
    for (const code of ordered) {
      const bp = blueprints.get(code)!;
      const account = byCode.get(code);
      if (account) {
        if (account.type !== bp.type || !account.isActive) {
          throw new ConflictException(
            `حساب الأستاذ ${code} (${bp.nameAr ?? bp.name}) موجود بنوع مختلف أو موقوف، صحّحه من شجرة الحسابات قبل المتابعة`,
          );
        }
        continue;
      }
      const created = await client.ledgerAccount.create({
        data: {
          schoolId, code: bp.code, name: bp.name, nameAr: bp.nameAr ?? null,
          type: bp.type, normalBalance: bp.normalBalance,
          parentAccountId: bp.parentCode ? (idByCode.get(bp.parentCode) ?? null) : null,
          isActive: true,
        },
        select: { id: true, code: true },
      });
      idByCode.set(created.code, created.id);
    }
  }

  /** Mapped account code for a key, type-checked; fallback when unmapped. */
  async resolveMappedCode(
    client: LedgerDbClient,
    schoolId: string,
    mappingKey: string,
    fallbackCode: string,
  ): Promise<string> {
    const mapping = await (client as any).financeAccountMappings?.findFirst?.({
      where: { schoolId, mappingKey, isActive: true },
      include: { account: true },
    });
    if (!mapping) return fallbackCode;
    const allowed = FINANCE_MAPPING_ACCOUNT_TYPES[mappingKey];
    if (!mapping.account?.isActive || mapping.account.schoolId !== schoolId ||
        (allowed && !allowed.includes(mapping.account.type))) {
      throw new ConflictException(`ربط الحساب ${mappingKey} غير صالح (نوع الحساب أو حالته)، صحّحه من ربط الحسابات`);
    }
    return mapping.account.code;
  }

  async seedDefaultAccountsForSchool(
    schoolId: string,
    userId?: string,
  ): Promise<LedgerSeedAccountsResponseEntity> {
    const blueprints = this.getDefaultAccountBlueprints();
    const existingAccounts = await this.prisma.ledgerAccount.findMany({
      where: { schoolId, code: { in: blueprints.map((blueprint) => blueprint.code) } },
      select: {
        id: true,
        code: true,
        name: true,
        nameAr: true,
        type: true,
        normalBalance: true,
        parentAccountId: true,
        isActive: true,
      },
    });

    const existingByCode = new Map(existingAccounts.map((account) => [account.code, account]));
    const createdCodes: string[] = [];
    const updatedCodes: string[] = [];
    const skippedCodes: string[] = [];
    const resolvedAccountIds = new Map<string, string>();

    await this.prisma.$transaction(async (tx) => {
      for (const blueprint of blueprints) {
        const existing = existingByCode.get(blueprint.code);
        const parentAccountId = blueprint.parentCode
          ? resolvedAccountIds.get(blueprint.parentCode) ??
            existingByCode.get(blueprint.parentCode)?.id ??
            null
          : null;

        if (!existing) {
          const created = await tx.ledgerAccount.create({
            data: {
              schoolId,
              code: blueprint.code,
              name: blueprint.name,
              nameAr: blueprint.nameAr ?? null,
              type: blueprint.type,
              normalBalance: blueprint.normalBalance,
              parentAccountId,
              isActive: true,
              createdBy: userId ?? null,
            },
          });

          createdCodes.push(created.code);
          resolvedAccountIds.set(created.code, created.id);
          continue;
        }

        const structuralMismatch =
          existing.type !== blueprint.type ||
          (existing.parentAccountId ?? null) !== (parentAccountId ?? null);

        if (structuralMismatch) {
          skippedCodes.push(existing.code);
          resolvedAccountIds.set(existing.code, existing.id);
          continue;
        }

        const safeUpdates: Record<string, unknown> = {};
        if (existing.name !== blueprint.name) {
          safeUpdates.name = blueprint.name;
        }
        if ((existing.nameAr ?? null) !== (blueprint.nameAr ?? null)) {
          safeUpdates.nameAr = blueprint.nameAr ?? null;
        }
        if (existing.normalBalance !== blueprint.normalBalance) {
          safeUpdates.normalBalance = blueprint.normalBalance;
        }
        if (!existing.isActive) {
          safeUpdates.isActive = true;
        }

        if (Object.keys(safeUpdates).length > 0) {
          await tx.ledgerAccount.update({
            where: { id: existing.id },
            data: safeUpdates,
          });
          updatedCodes.push(existing.code);
        } else {
          skippedCodes.push(existing.code);
        }

        resolvedAccountIds.set(existing.code, existing.id);
      }
    });

    const affectedCodes = Array.from(new Set([...createdCodes, ...updatedCodes, ...skippedCodes]));

    return {
      createdCount: createdCodes.length,
      updatedCount: updatedCodes.length,
      skippedCount: skippedCodes.length,
      affectedCodes,
      createdCodes,
      updatedCodes,
      skippedCodes,
    };
  }

  /**
   * Internal write path only.
   * Creates a balanced journal and its postings atomically.
   */
  async createJournal(input: CreateLedgerJournalInput, tx?: LedgerDbClient): Promise<LedgerJournalEntity> {
    const client = tx ?? this.prisma;
    const schoolCurrency = await resolveSchoolCurrency(client, input.schoolId);
    const normalizedInput = {
      ...input,
      currency: assertCurrencyMatches(schoolCurrency, input.currency),
    };

    if (tx) {
      return this.createJournalWithRetry(client, normalizedInput);
    }

    return this.prisma.$transaction(async (transaction) =>
      this.createJournalWithRetry(transaction, normalizedInput),
    );
  }

  /** Posts only the reversed portion against the accounts used by the original payment. */
  async createPaymentReversalJournal(input: {
    schoolId: string; paymentId: string; originalJournalId: string; reversalId: string;
    amount: number; reason: string; receiptNumber: string; createdBy?: string | null; journalDate?: Date;
  }, tx: Prisma.TransactionClient): Promise<LedgerJournalEntity> {
    await this.lockJournalNumberGeneration(tx, input.schoolId);
    const existing = await tx.ledgerJournal.findFirst({
      where: { schoolId: input.schoolId, sourceType: 'FeePaymentReversal', sourceId: input.reversalId, sourceEventType: 'CREATED' },
      include: { _count: { select: { postings: true } } },
    });
    if (existing) {
      if (existing.reversalOfJournalId !== input.originalJournalId || !new Prisma.Decimal(existing.totalDebit).eq(input.amount)) {
        throw new ConflictException('Payment reversal key was reused with different details');
      }
      return this.mapJournal(existing);
    }
    const original = await tx.ledgerJournal.findFirst({
      where: { id: input.originalJournalId, schoolId: input.schoolId, sourceType: 'FeePayment', sourceId: input.paymentId },
      include: { postings: { orderBy: { lineNo: 'asc' } } },
    });
    if (!original || original.status !== LedgerJournalStatus.POSTED || original.postings.length !== 2) {
      throw new ConflictException('Original payment journal is unavailable or cannot be partially reversed');
    }
    const debit = original.postings.find((line) => line.direction === 'DEBIT');
    const credit = original.postings.find((line) => line.direction === 'CREDIT');
    const amount = new Prisma.Decimal(input.amount);
    if (!debit || !credit || !new Prisma.Decimal(debit.amount).eq(credit.amount) || amount.lte(0)) {
      throw new ConflictException('Original payment journal cannot be safely reversed');
    }
    const prior = await tx.ledgerJournal.aggregate({
      where: { schoolId: input.schoolId, sourceType: 'FeePaymentReversal', reversalOfJournalId: original.id, status: LedgerJournalStatus.POSTED },
      _sum: { totalDebit: true },
    });
    if (new Prisma.Decimal(prior._sum.totalDebit ?? 0).plus(amount).gt(debit.amount)) {
      throw new ConflictException('Payment reversal would exceed the original journal amount');
    }
    return this.createJournal({
      schoolId: input.schoolId, journalDate: input.journalDate ?? new Date(),
      sourceType: 'FeePaymentReversal', sourceId: input.reversalId, sourceEventType: 'CREATED',
      sourceIdempotencyKey: `ledger:fee-payment-reversal-created:${input.reversalId}`,
      currency: original.currency,
      reversalOfJournalId: original.id, description: `Payment reversal: ${input.receiptNumber}`,
      createdBy: input.createdBy ?? null,
      lines: original.postings.map((line) => ({
        accountId: line.accountId, direction: line.direction === 'DEBIT' ? 'CREDIT' : 'DEBIT',
        amount: amount.toNumber(), studentId: line.studentId, invoiceId: line.invoiceId,
        paymentId: line.paymentId, reversalId: input.reversalId, termId: line.termId,
        classId: line.classId, memo: input.reason,
      })),
    }, tx);
  }

  async listFinancialPeriods(schoolId: string) {
    return this.prisma.financialPeriods.findMany({
      where: { schoolId },
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createFinancialPeriod(
    schoolId: string,
    input: { name: string; startDate: string; endDate: string },
    userId?: string,
  ) {
    const startDate = this.dateOnlyUtc(new Date(input.startDate));
    const endDate = this.dateOnlyUtc(new Date(input.endDate));
    this.assertValidDateRange(startDate, endDate);
    if (endDate.getTime() - startDate.getTime() > 5 * 366 * 86400000) {
      throw new BadRequestException('الفترة المالية أطول من خمس سنوات — قسّمها إلى فترات سنوية');
    }
    const overlap = await this.prisma.financialPeriods.findFirst({
      where: {
        schoolId,
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      select: { id: true },
    });
    if (overlap) throw new ConflictException('Financial period overlaps an existing period');
    return this.prisma.financialPeriods.create({
      data: { schoolId, name: input.name.trim(), startDate, endDate, createdBy: userId ?? null },
    });
  }

  async closeFinancialPeriod(schoolId: string, periodId: string, userId: string) {
    const period = await this.prisma.financialPeriods.findFirst({ where: { id: periodId, schoolId } });
    if (!period) throw new NotFoundException('Financial period not found');
    if (period.status === FinancialPeriodStatus.CLOSED) return period;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.financialPeriods.updateMany({
        where: { id: periodId, schoolId, status: FinancialPeriodStatus.OPEN },
        data: { status: FinancialPeriodStatus.CLOSED, closedAt: new Date(), closedBy: userId },
      });
      if (updated.count !== 1) throw new ConflictException('Financial period changed during close');
      await tx.auditLogs.create({
        data: {
          userId,
          action: 'FINANCIAL_PERIOD_CLOSED',
          category: 'FINANCE',
          resourceType: 'FinancialPeriod',
          resourceId: periodId,
          details: { schoolId, name: period.name },
          severity: 'info',
        },
      });
      return tx.financialPeriods.findUniqueOrThrow({ where: { id: periodId } });
    });
  }

  async reopenFinancialPeriod(schoolId: string, periodId: string, userId: string) {
    const period = await this.prisma.financialPeriods.findFirst({ where: { id: periodId, schoolId } });
    if (!period) throw new NotFoundException('Financial period not found');
    if (period.status === FinancialPeriodStatus.OPEN) return period;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.financialPeriods.updateMany({
        where: { id: periodId, schoolId, status: FinancialPeriodStatus.CLOSED },
        data: { status: FinancialPeriodStatus.OPEN, reopenedAt: new Date(), reopenedBy: userId },
      });
      if (updated.count !== 1) throw new ConflictException('Financial period changed during reopen');
      await tx.auditLogs.create({
        data: {
          userId,
          action: 'FINANCIAL_PERIOD_REOPENED',
          category: 'FINANCE',
          resourceType: 'FinancialPeriod',
          resourceId: periodId,
          details: { schoolId, name: period.name },
          severity: 'warning',
        },
      });
      return tx.financialPeriods.findUniqueOrThrow({ where: { id: periodId } });
    });
  }

  async listAccountMappings(schoolId: string) {
    return this.prisma.financeAccountMappings.findMany({
      where: { schoolId },
      include: { account: true },
      orderBy: { mappingKey: 'asc' },
    });
  }

  private async assertJournalDateReasonable(schoolId: string, journalDate: Date): Promise<void> {
    if (Number.isNaN(journalDate.getTime())) throw new BadRequestException('تاريخ القيد غير صالح');
    const win = await schoolWindowFor(this.prisma, schoolId);
    const d = this.dateOnlyUtc(journalDate);
    if (d.getTime() > win.dateOnly.getTime()) {
      throw new BadRequestException('تاريخ القيد في المستقبل بتوقيت المدرسة — القيود اليدوية والافتتاحية لا تُرحَّل بتاريخ قادم');
    }
    if (d.getTime() < win.dateOnly.getTime() - 10 * 366 * 86400000) {
      throw new BadRequestException('تاريخ القيد أقدم من عشر سنوات — راجع التاريخ قبل الترحيل');
    }
  }

  async postManualJournal(schoolId: string, input: CreateManualJournalDto, userId?: string) {
    await this.assertJournalDateReasonable(schoolId, new Date(input.journalDate));
    const settings = await this.prisma.schoolSettings.findUnique({
      where: { schoolId },
      select: { financeMode: true },
    });
    if (settings?.financeMode !== FinanceOperatingMode.FullAccounting) {
      throw new ConflictException('Manual journals require FullAccounting mode');
    }
    if (input.lines.length < 2) {
      throw new BadRequestException('A manual journal requires at least two lines');
    }

    return this.prisma.$transaction(async (tx) => {
      const journal = await this.createJournal(
        {
          schoolId,
          journalDate: new Date(input.journalDate),
          sourceType: 'ManualJournal',
          sourceId: null,
          sourceEventType: 'POSTED',
          sourceIdempotencyKey: input.idempotencyKey,
          description: input.description.trim(),
          createdBy: userId ?? null,
          lines: input.lines.map((line) => ({
            accountId: line.accountId,
            direction: line.direction,
            amount: line.amount,
            memo: line.memo?.trim() || null,
          })),
        },
        tx,
      );
      await tx.auditLogs.create({
        data: {
          userId: userId ?? null,
          action: 'MANUAL_JOURNAL_POSTED',
          category: 'FINANCE',
          resourceType: 'LedgerJournal',
          resourceId: journal.id,
          details: { schoolId, idempotencyKey: input.idempotencyKey },
          severity: 'warning',
        },
      });
      return journal;
    });
  }

  async postOpeningBalance(schoolId: string, input: CreateOpeningBalanceDto, userId?: string) {
    await this.assertJournalDateReasonable(schoolId, new Date(input.journalDate));
    const settings = await this.prisma.schoolSettings.findUnique({
      where: { schoolId },
      select: { financeMode: true },
    });
    if (settings?.financeMode !== FinanceOperatingMode.FullAccounting) {
      throw new ConflictException('Opening balances require FullAccounting mode');
    }

    const openingEquity = await this.prisma.financeAccountMappings.findFirst({
      where: { schoolId, mappingKey: 'OPENING_BALANCE_EQUITY', isActive: true },
      include: { account: true },
    });
    if (!openingEquity || openingEquity.account.type !== LedgerAccountType.EQUITY) {
      throw new ConflictException('Opening Balance Equity mapping is required');
    }

    if (input.lines.length < 2) {
      throw new BadRequestException('An opening balance requires at least two lines');
    }

    return this.prisma.$transaction(async (tx) => {
      const journal = await this.createJournal(
        {
          schoolId,
          journalDate: new Date(input.journalDate),
          sourceType: 'OpeningBalance',
          sourceId: null,
          sourceEventType: 'POSTED',
          sourceIdempotencyKey: input.idempotencyKey,
          description: input.description.trim(),
          createdBy: userId ?? null,
          lines: input.lines.map((line) => ({
            accountId: line.accountId,
            direction: line.direction,
            amount: line.amount,
            memo: line.memo?.trim() || null,
          })),
        },
        tx,
      );
      await tx.auditLogs.create({
        data: {
          userId: userId ?? null,
          action: 'OPENING_BALANCE_POSTED',
          category: 'FINANCE',
          resourceType: 'LedgerJournal',
          resourceId: journal.id,
          details: { schoolId, idempotencyKey: input.idempotencyKey, openingEquityAccountId: openingEquity.accountId },
          severity: 'warning',
        },
      });
      return journal;
    });
  }

  async getProfitAndLoss(schoolId: string, query: QueryLedgerDto) {
    const trialBalance = await this.getTrialBalance(schoolId, query);
    const revenue = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.REVENUE)
      .reduce((sum, row) => sum + row.creditTotal - row.debitTotal, 0);
    const expenses = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.EXPENSE)
      .reduce((sum, row) => sum + row.debitTotal - row.creditTotal, 0);
    return {
      currency: await resolveSchoolCurrency(this.prisma, schoolId),
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      basis: 'ACCRUAL_LEDGER' as const,
      basisLabelAr: FINANCE_DEFINITIONS.accrualLedgerNet.labelAr,
      revenue,
      expenses,
      netProfitLoss: revenue - expenses,
      netProfitLossLabelAr: FINANCE_DEFINITIONS.accrualLedgerNet.labelAr,
      balancedTrialBalance: Math.abs(trialBalance.summary.difference) < 0.005,
      rows: trialBalance.rows.filter((row) => row.type === LedgerAccountType.REVENUE || row.type === LedgerAccountType.EXPENSE),
    };
  }

  async getBalanceSheet(schoolId: string, query: QueryLedgerDto) {
    const trialBalance = await this.getTrialBalance(schoolId, query);
    // CLEARING accounts (gateway/card/wallet settlement) are assets in
    // substance: excluding them unbalanced the sheet by their balance.
    const assets = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.ASSET || row.type === LedgerAccountType.RECEIVABLE || row.type === LedgerAccountType.CLEARING)
      .reduce((sum, row) => sum + row.debitTotal - row.creditTotal, 0);
    const liabilities = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.LIABILITY)
      .reduce((sum, row) => sum + row.creditTotal - row.debitTotal, 0);
    const explicitEquity = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.EQUITY)
      .reduce((sum, row) => sum + row.creditTotal - row.debitTotal, 0);
    const revenue = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.REVENUE)
      .reduce((sum, row) => sum + row.creditTotal - row.debitTotal, 0);
    const expenses = trialBalance.rows
      .filter((row) => row.type === LedgerAccountType.EXPENSE)
      .reduce((sum, row) => sum + row.debitTotal - row.creditTotal, 0);
    const currentPeriodResult = revenue - expenses;
    const totalEquity = explicitEquity + currentPeriodResult;
    return {
      currency: await resolveSchoolCurrency(this.prisma, schoolId),
      basis: 'ACCRUAL_LEDGER' as const,
      basisLabelAr: 'ميزانية استحقاقية دفترية (تشمل حسابات المقاصة ضمن الأصول)',
      asOfDate: query.dateTo ?? (await schoolWindowFor(this.prisma, schoolId)).date,
      assets,
      liabilities,
      equity: explicitEquity,
      currentPeriodResult,
      totalEquity,
      difference: assets - liabilities - totalEquity,
      balanced: Math.abs(assets - liabilities - totalEquity) < 0.005 && Math.abs(trialBalance.summary.difference) < 0.005,
      rows: trialBalance.rows.filter((row) =>
        new Set<LedgerAccountType>([
          LedgerAccountType.ASSET,
          LedgerAccountType.RECEIVABLE,
          LedgerAccountType.CLEARING,
          LedgerAccountType.LIABILITY,
          LedgerAccountType.EQUITY,
        ]).has(row.type as LedgerAccountType),
      ),
    };
  }

  async upsertAccountMapping(
    schoolId: string,
    mappingKey: string,
    accountId: string,
    userId?: string,
  ) {
    if (!FINANCE_MAPPING_KEYS.includes(mappingKey as FinanceMappingKey)) {
      throw new BadRequestException('Unsupported finance account mapping');
    }
    const account = await this.prisma.ledgerAccount.findFirst({ where: { id: accountId, schoolId } });
    if (!account) throw new NotFoundException('Ledger account not found in this school');
    this.assertAccountClassification(account.type, account.normalBalance);
    const allowedTypes = FINANCE_MAPPING_ACCOUNT_TYPES[mappingKey];
    if (allowedTypes && !allowedTypes.includes(account.type)) {
      throw new BadRequestException(
        `حساب الربط ${mappingKey} يجب أن يكون من نوع ${allowedTypes.join(' أو ')}، والحساب المختار من نوع ${account.type}`,
      );
    }
    if (!account.isActive) {
      throw new BadRequestException('لا يمكن ربط حساب موقوف — فعّل الحساب أولًا');
    }
    const existing = await this.prisma.financeAccountMappings.findFirst({
      where: { schoolId, mappingKey },
    });
    if (existing) {
      await this.prisma.financeAccountMappings.updateMany({
        where: { id: existing.id, schoolId },
        data: { accountId, isActive: true, updatedBy: userId ?? null },
      });
    } else {
      await this.prisma.financeAccountMappings.create({
        data: { schoolId, mappingKey, accountId, createdBy: userId ?? null, updatedBy: userId ?? null },
      });
    }
    return this.prisma.financeAccountMappings.findFirstOrThrow({
      where: { schoolId, mappingKey },
      include: { account: true },
    });
  }

  async getFinanceReadiness(schoolId: string, options: { ignoreMode?: boolean } = {}) {
    const [settings, mappings, accounts, openPeriods, integrity, historicalResolution] = await Promise.all([
      this.prisma.schoolSettings.findUnique({ where: { schoolId }, select: { financeMode: true, currency: true } }),
      this.prisma.financeAccountMappings.findMany({ where: { schoolId, isActive: true }, include: { account: true } }),
      this.prisma.ledgerAccount.count({ where: { schoolId, isActive: true } }),
      this.prisma.financialPeriods.count({ where: { schoolId, status: FinancialPeriodStatus.OPEN } }),
      this.getReconciliationSummary(schoolId, {} as QueryLedgerDto),
      this.getHistoricalCurrencyDryRun(schoolId, { includeDetails: true }),
    ]);
    const school = await this.prisma.schools.findUnique({ where: { id: schoolId }, select: { currency: true } });
    const mappedKeys = new Set(mappings.map((m) => m.mappingKey));
    const required = [
      'STUDENT_RECEIVABLE',
      'TUITION_REVENUE',
      'CASH',
      'BANK',
      'PAYMENT_CLEARING',
      'OPENING_BALANCE_EQUITY',
      'RETAINED_EARNINGS',
    ];
    const unresolvedRows = historicalResolution.rows.filter((row) => row.status !== 'RESOLVED');
    const legacyCurrencyGaps = [
      unresolvedRows.filter((row) => row.entityType === 'FeeInvoice').length,
      unresolvedRows.filter((row) => row.entityType === 'FeePayment').length,
      unresolvedRows.filter((row) => row.entityType === 'FeePaymentAllocation').length,
      unresolvedRows.filter((row) => row.entityType === 'FeeAdjustment').length,
      unresolvedRows.filter((row) => row.entityType === 'FeePaymentReversal').length,
    ];
    const historicalCurrencyGaps = {
      invoices: legacyCurrencyGaps[0],
      payments: legacyCurrencyGaps[1],
      allocations: legacyCurrencyGaps[2],
      adjustments: legacyCurrencyGaps[3],
      reversals: legacyCurrencyGaps[4],
      total: legacyCurrencyGaps.reduce((sum, value) => sum + value, 0),
    };
    const missingMappings = required.filter((key) => !mappedKeys.has(key));
    const criticalIssues: string[] = [];
    if (!settings?.currency) criticalIssues.push('BASE_CURRENCY_MISSING');
    if (school?.currency && settings?.currency && school.currency !== settings.currency) {
      criticalIssues.push('SCHOOL_CURRENCY_MISMATCH');
    }
    if (missingMappings.length > 0) criticalIssues.push('REQUIRED_MAPPING_MISSING');
    if (historicalCurrencyGaps.total > 0) criticalIssues.push('HISTORICAL_CURRENCY_GAPS');
    if (integrity.missingLedgerJournalsCount > 0 || integrity.duplicateConflictingJournalCount > 0) {
      criticalIssues.push('LEDGER_RECONCILIATION_ISSUE');
    }
    return {
      mode: settings?.financeMode ?? FinanceOperatingMode.BillingOnly,
      currency: settings?.currency ?? null,
      accountCount: accounts,
      openPeriodCount: openPeriods,
      missingMappings,
      criticalIssues,
      currencyMismatch: Boolean(school?.currency && settings?.currency && school.currency !== settings.currency),
      reconciliation: integrity,
      ready:
        (options.ignoreMode || settings?.financeMode === FinanceOperatingMode.FullAccounting) &&
        Boolean(settings?.currency) &&
        accounts > 0 &&
        openPeriods > 0 &&
        missingMappings.length === 0 &&
        historicalCurrencyGaps.total === 0 &&
        integrity.missingLedgerJournalsCount === 0 &&
        integrity.duplicateConflictingJournalCount === 0 &&
        criticalIssues.length === 0,
      historicalCurrencyGaps,
      deterministicCurrencyResolutionsPending: historicalResolution.deterministicCount,
      ambiguousCurrencyResolutionsPending: historicalResolution.ambiguousCount,
    };
  }

  async assertFullAccountingReady(schoolId: string): Promise<void> {
    const readiness = await this.getFinanceReadiness(schoolId, { ignoreMode: true });
    if (!readiness.ready) {
      throw new ConflictException({
        message: 'School is not ready for Full Accounting',
        blockers: readiness.criticalIssues,
        missingMappings: readiness.missingMappings,
        historicalCurrencyGaps: readiness.historicalCurrencyGaps,
        reconciliation: readiness.reconciliation,
      });
    }
  }

  /**
   * Internal write path only.
   * Creates a reversing journal without mutating original postings.
   */
  async reverseJournal(
    journalId: string,
    reason: string,
    createdBy?: string | null,
    tx?: LedgerDbClient,
    options?: ReverseLedgerJournalOptions,
  ): Promise<LedgerJournalEntity> {
    const client = tx ?? this.prisma;

    if (tx) {
      return this.reverseJournalWithClient(client, journalId, reason, createdBy, options);
    }

    return this.prisma.$transaction(async (transaction) =>
      this.reverseJournalWithClient(transaction, journalId, reason, createdBy, options),
    );
  }

  async listAccounts(schoolId: string, query: QueryLedgerAccountsDto = {}): Promise<LedgerAccountEntity[]> {
    const accounts = await this.prisma.ledgerAccount.findMany({
      where: {
        schoolId,
        ...(query.type ? { type: query.type } : {}),
        ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
        ...(query.search?.trim()
          ? {
              OR: [
                { code: { contains: query.search.trim(), mode: 'insensitive' } },
                { name: { contains: query.search.trim(), mode: 'insensitive' } },
                { nameAr: { contains: query.search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });

    return accounts.map((account) => this.mapAccount(account));
  }

  async getAccountsTree(schoolId: string): Promise<LedgerAccountTreeEntity[]> {
    const accounts = await this.prisma.ledgerAccount.findMany({
      where: { schoolId },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });

    const byParent = new Map<string | null, LedgerAccountTreeEntity[]>();

    for (const account of accounts) {
      const node = this.mapAccountTreeNode(account);
      const parentKey = account.parentAccountId ?? null;
      const siblings = byParent.get(parentKey) ?? [];
      siblings.push(node);
      byParent.set(parentKey, siblings);
    }

    const attachChildren = (node: LedgerAccountTreeEntity): LedgerAccountTreeEntity => {
      const children = byParent.get(node.id) ?? [];
      return {
        ...node,
        children: children.map(attachChildren),
      };
    };

    return (byParent.get(null) ?? []).map(attachChildren);
  }

  async getAccountDetails(schoolId: string, accountId: string) {
    const account = await this.prisma.ledgerAccount.findFirst({
      where: { id: accountId, schoolId },
      include: { _count: { select: { postings: true, childAccounts: true, accountingMappings: true } } },
    });
    if (!account) throw new NotFoundException('Ledger account not found');
    return { ...this.mapAccount(account), usage: account._count };
  }

  async createAccount(
    schoolId: string,
    input: {
      code: string;
      name: string;
      nameAr?: string;
      type: LedgerAccountType;
      normalBalance: LedgerNormalBalance;
      parentAccountId?: string;
    },
    userId?: string,
  ) {
    this.assertAccountClassification(input.type, input.normalBalance);
    if (input.parentAccountId) {
      const parent = await this.prisma.ledgerAccount.findFirst({ where: { id: input.parentAccountId, schoolId } });
      if (!parent) throw new NotFoundException('Parent ledger account not found');
    }
    return this.prisma.ledgerAccount.create({
      data: {
        schoolId,
        code: input.code.trim(),
        name: input.name.trim(),
        nameAr: input.nameAr?.trim() || null,
        type: input.type,
        normalBalance: input.normalBalance,
        parentAccountId: input.parentAccountId ?? null,
        createdBy: userId ?? null,
      },
    });
  }

  async updateAccount(
    schoolId: string,
    accountId: string,
    input: { name?: string; nameAr?: string; parentAccountId?: string | null },
  ) {
    const account = await this.prisma.ledgerAccount.findFirst({
      where: { id: accountId, schoolId },
      include: { _count: { select: { postings: true } } },
    });
    if (!account) throw new NotFoundException('Ledger account not found');
    if (input.parentAccountId) {
      const parent = await this.prisma.ledgerAccount.findFirst({ where: { id: input.parentAccountId, schoolId } });
      if (!parent || parent.id === accountId) throw new BadRequestException('Invalid parent ledger account');
    }
    return this.prisma.ledgerAccount.update({
      where: { id: accountId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr.trim() } : {}),
        ...(input.parentAccountId !== undefined ? { parentAccountId: input.parentAccountId } : {}),
      },
    });
  }

  async setAccountActive(schoolId: string, accountId: string, isActive: boolean) {
    const account = await this.prisma.ledgerAccount.findFirst({ where: { id: accountId, schoolId } });
    if (!account) throw new NotFoundException('Ledger account not found');
    if (!isActive) {
      const [usage, activeMappings] = await Promise.all([
        this.prisma.ledgerPosting.count({ where: { schoolId, accountId } }),
        this.prisma.financeAccountMappings.count({ where: { schoolId, accountId, isActive: true } }),
      ]);
      if (activeMappings > 0) throw new ConflictException('Remove active mappings before deactivating this account');
      if (usage === 0) return this.prisma.ledgerAccount.update({ where: { id: accountId }, data: { isActive: false } });
    }
    return this.prisma.ledgerAccount.update({ where: { id: accountId }, data: { isActive } });
  }

  async listJournals(schoolId: string, query: QueryLedgerDto): Promise<LedgerJournalEntity[]> {
    const journals = await this.prisma.ledgerJournal.findMany({
      where: this.buildJournalWhere(schoolId, query),
      orderBy: [{ journalDate: 'desc' }, { createdAt: 'desc' }],
      include: { _count: { select: { postings: true } } },
    });

    return journals.map((journal) => this.mapJournal(journal));
  }

  async getJournal(schoolId: string, journalId: string): Promise<LedgerJournalEntity> {
    const journal = await this.prisma.ledgerJournal.findFirst({
      where: { id: journalId, schoolId },
      include: { _count: { select: { postings: true } } },
    });

    if (!journal) {
      throw new NotFoundException('Ledger journal not found');
    }

    return this.mapJournal(journal);
  }

  async getJournalPostings(schoolId: string, journalId: string): Promise<LedgerPostingEntity[]> {
    const journal = await this.prisma.ledgerJournal.findFirst({
      where: { id: journalId, schoolId },
      select: { id: true },
    });

    if (!journal) {
      throw new NotFoundException('Ledger journal not found');
    }

    const postings = await this.prisma.ledgerPosting.findMany({
      where: { schoolId, journalId },
      orderBy: [{ lineNo: 'asc' }, { createdAt: 'asc' }],
    });

    return postings.map((posting) => this.mapPosting(posting));
  }

  async getStudentStatement(
    schoolId: string,
    studentId: string,
    query: QueryLedgerDto,
  ): Promise<LedgerStudentStatementResponseEntity> {
    const journalIds = await this.getMatchingJournalIds(schoolId, query);
    const receivableAccount = {
      schoolId,
      OR: [
        { type: LedgerAccountType.RECEIVABLE },
        { accountingMappings: { some: { schoolId, mappingKey: 'STUDENT_RECEIVABLE', isActive: true } } },
      ],
    };
    const where: Record<string, unknown> = {
      schoolId,
      studentId,
      account: receivableAccount,
      ...(query.accountId ? { accountId: query.accountId } : {}),
      ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
      journal: { status: query.status ?? { in: [LedgerJournalStatus.POSTED, LedgerJournalStatus.REVERSED] } },
      ...(journalIds ? { journalId: { in: journalIds } } : {}),
    };

    const entries = await this.prisma.ledgerPosting.findMany({
      where,
      orderBy: [
        { journal: { journalDate: 'asc' } },
        { journal: { journalNo: 'asc' } },
        { lineNo: 'asc' },
      ],
      include: {
        journal: true,
        account: true,
      },
    });

    const mappedEntries: LedgerStatementEntryEntity[] = [];
    let openingBalance = new Prisma.Decimal(0);
    if (query.dateFrom) {
      const priorJournalWhere = this.buildJournalWhere(schoolId, { ...query, dateFrom: undefined, dateTo: undefined });
      const priorEntries = await this.prisma.ledgerPosting.findMany({
        where: {
          schoolId,
          studentId,
          account: receivableAccount,
          ...(query.accountId ? { accountId: query.accountId } : {}),
          ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
          journal: {
            ...priorJournalWhere,
            status: query.status ?? { in: [LedgerJournalStatus.POSTED, LedgerJournalStatus.REVERSED] },
            journalDate: { lt: new Date(query.dateFrom) },
          },
        },
        select: { amount: true, direction: true },
      });
      for (const entry of priorEntries) {
        const amount = new Prisma.Decimal(entry.amount);
        openingBalance = entry.direction === 'DEBIT' ? openingBalance.plus(amount) : openingBalance.minus(amount);
      }
    }
    let runningBalance = openingBalance;
    let debitTotal = new Prisma.Decimal(0);
    let creditTotal = new Prisma.Decimal(0);

    for (const entry of entries) {
      const amount = new Prisma.Decimal(entry.amount);
      if (entry.direction === 'DEBIT') {
        debitTotal = debitTotal.plus(amount);
        runningBalance = runningBalance.plus(amount);
      } else {
        creditTotal = creditTotal.plus(amount);
        runningBalance = runningBalance.minus(amount);
      }

      mappedEntries.push(this.mapStatementEntry(entry, runningBalance.toNumber()));
    }

    const summary: LedgerStudentStatementSummaryEntity = {
      openingBalance: openingBalance.toNumber(),
      debitTotal: debitTotal.toNumber(),
      creditTotal: creditTotal.toNumber(),
      closingBalance: runningBalance.toNumber(),
    };

    const schoolCurrency = await resolveSchoolCurrency(this.prisma, schoolId);

    return {
      studentId,
      currency: mappedEntries[0]?.currency ?? schoolCurrency,
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      summary,
      entries: mappedEntries,
    };
  }

  async getTrialBalance(
    schoolId: string,
    query: QueryLedgerDto,
  ): Promise<LedgerTrialBalanceResponseEntity> {
    const journalIds = await this.getMatchingJournalIds(schoolId, query);
    const accounts = await this.prisma.ledgerAccount.findMany({
      where: {
        schoolId,
        ...(query.accountId ? { id: query.accountId } : {}),
      },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });

    const currency = await resolveSchoolCurrency(this.prisma, schoolId).catch(() => null);
    const postings = await this.prisma.ledgerPosting.findMany({
      where: {
        schoolId,
        // Never sum mixed currencies into one trial balance.
        ...(currency ? { currency } : {}),
        ...(query.accountId ? { accountId: query.accountId } : {}),
        ...(query.studentId ? { studentId: query.studentId } : {}),
        ...(journalIds ? { journalId: { in: journalIds } } : {}),
      },
      include: {
        account: true,
      },
    });

    const totalsByAccount = new Map<
      string,
      { debitTotal: Prisma.Decimal; creditTotal: Prisma.Decimal; account: LedgerAccountEntity }
    >();
    for (const account of accounts) {
      totalsByAccount.set(account.id, {
        debitTotal: new Prisma.Decimal(0),
        creditTotal: new Prisma.Decimal(0),
        account: this.mapAccount(account),
      });
    }
    for (const posting of postings) {
      const bucket =
        totalsByAccount.get(posting.accountId) ??
        (() => {
          const account = this.mapAccount(posting.account);
          const fresh = { debitTotal: new Prisma.Decimal(0), creditTotal: new Prisma.Decimal(0), account };
          totalsByAccount.set(posting.accountId, fresh);
          return fresh;
        })();
      const amount = new Prisma.Decimal(posting.amount);
      if (posting.direction === 'DEBIT') bucket.debitTotal = bucket.debitTotal.plus(amount);
      else bucket.creditTotal = bucket.creditTotal.plus(amount);
    }
    const rows: LedgerTrialBalanceRowEntity[] = Array.from(totalsByAccount.values()).map(
      ({ account, debitTotal, creditTotal }) => ({
        accountId: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        normalBalance: account.normalBalance,
        debitTotal: debitTotal.toNumber(),
        creditTotal: creditTotal.toNumber(),
        balance: debitTotal.minus(creditTotal).toNumber(),
      }),
    );
    const totalDebit = rows.reduce((sum, row) => sum.plus(row.debitTotal), new Prisma.Decimal(0)).toNumber();
    const totalCredit = rows.reduce((sum, row) => sum.plus(row.creditTotal), new Prisma.Decimal(0)).toNumber();

    const summary: LedgerTrialBalanceSummaryEntity = {
      totalDebit,
      totalCredit,
      difference: totalDebit - totalCredit,
    };

    return {
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      currency,
      summary,
      rows,
    } as LedgerTrialBalanceResponseEntity;
  }

  async getReconciliationSummary(
    schoolId: string,
    query: QueryLedgerDto,
  ): Promise<LedgerReconciliationSummaryEntity> {
    const dateFrom = query.dateFrom ? this.startOfDayLocal(new Date(query.dateFrom)) : null;
    const dateTo = query.dateTo ? this.endOfDayLocal(new Date(query.dateTo)) : null;

    const buildDateWhere = (field: 'issueDate' | 'paymentDate' | 'effectiveDate' | 'createdAt' | 'journalDate') =>
      dateFrom || dateTo
        ? {
            [field]: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {};

    const [invoices, payments, adjustments, reversals, journals] = await Promise.all([
      this.prisma.feeInvoices.findMany({
        // Voided invoices are not revenue and never enter reconciliation
        // or backfill (their adjustments are excluded below too).
        where: { schoolId, isVoided: false, ...buildDateWhere('issueDate') },
        select: { id: true, totalAmount: true, issueDate: true, financialIdentitySnapshot: true, adjustments: { where: { schoolId }, select: { type: true, amount: true } } },
      }),
      this.prisma.feePayments.findMany({
        where: { schoolId, ...buildDateWhere('paymentDate') },
        select: { id: true, amount: true, paymentDate: true },
      }),
      this.prisma.feeAdjustments.findMany({
        where: { schoolId, invoice: { isVoided: false }, ...buildDateWhere('effectiveDate') },
        select: { id: true, amount: true, effectiveDate: true, type: true },
      }),
      this.prisma.feePaymentReversals.findMany({
        where: { schoolId, ...buildDateWhere('createdAt') },
        select: { id: true, amount: true, createdAt: true },
      }),
      this.prisma.ledgerJournal.findMany({
        where: {
          schoolId,
          ...(dateFrom || dateTo
            ? {
                journalDate: {
                  ...(dateFrom ? { gte: dateFrom } : {}),
                  ...(dateTo ? { lte: dateTo } : {}),
                },
              }
            : {}),
          sourceType: { in: ['FeeInvoice', 'FeePayment', 'FeeAdjustment', 'FeePaymentReversal'] },
        },
        select: {
          id: true,
          sourceType: true,
          sourceId: true,
          sourceEventType: true,
          totalDebit: true,
        },
      }),
    ]);

    const journalGroups = new Map<string, number>();
    for (const journal of journals) {
      if (!journal.sourceId) continue;
      const key = this.reconciliationKey(journal.sourceType, journal.sourceId, journal.sourceEventType);
      journalGroups.set(key, (journalGroups.get(key) ?? 0) + 1);
    }

    const bucket = (
      sourceRows: Array<{ id: string; amount: PrismaDecimalLike }>,
      sourceType: string,
      sourceEventTypes: string[],
    ): LedgerReconciliationBucketEntity => {
      let sourceTotal = 0;
      let ledgerTotal = 0;
      let missingJournalCount = 0;
      let duplicateJournalCount = 0;

      for (const row of sourceRows) {
        sourceTotal += this.toNumber(row.amount);
        const count = sourceEventTypes.reduce(
          (sum, eventType) => sum + (journalGroups.get(this.reconciliationKey(sourceType, row.id, eventType)) ?? 0),
          0,
        );
        if (count === 0) {
          missingJournalCount += 1;
        } else if (count > 1) {
          duplicateJournalCount += count - 1;
        }
      }

      const includedIds = new Set(sourceRows.map((row) => row.id));
      for (const journal of journals) {
        if (
          journal.sourceType === sourceType &&
          sourceEventTypes.includes(journal.sourceEventType) &&
          journal.sourceId && includedIds.has(journal.sourceId)
        ) {
          ledgerTotal += this.toNumber(journal.totalDebit);
        }
      }
      const difference = Math.round((sourceTotal - ledgerTotal) * 100) / 100;
      return {
        sourceCount: sourceRows.length,
        ledgerCount: journals.filter(
          (journal) =>
            journal.sourceType === sourceType &&
            sourceEventTypes.includes(journal.sourceEventType) &&
            journal.sourceId && includedIds.has(journal.sourceId),
        ).length,
        sourceTotal,
        ledgerTotal,
        difference,
        // Matched means counts AND net amounts agree; a matching count
        // with a wrong net is never reported as matched.
        matched: missingJournalCount === 0 && duplicateJournalCount === 0 && Math.abs(difference) < 0.005,
        missingJournalCount,
        duplicateJournalCount,
      } as LedgerReconciliationBucketEntity;
    };

    const invoiceSourceRows: Array<{ id: string; amount: PrismaDecimalLike }> = invoices.map(
      (invoice) => ({ id: invoice.id, amount: originalInvoiceAmount(invoice) }),
    );
    const invoiceBucket = bucket(invoiceSourceRows, 'FeeInvoice', ['CREATED']);
    const paymentBucket = bucket(payments, 'FeePayment', ['RECEIVED', 'CONFIRMED']);
    const adjustmentBucket = bucket(adjustments, 'FeeAdjustment', ['CREATED']);
    const reversalBucket = bucket(reversals, 'FeePaymentReversal', ['CREATED']);

    return {
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      invoices: invoiceBucket,
      payments: paymentBucket,
      adjustments: adjustmentBucket,
      reversals: reversalBucket,
      missingLedgerJournalsCount:
        invoiceBucket.missingJournalCount +
        paymentBucket.missingJournalCount +
        adjustmentBucket.missingJournalCount +
        reversalBucket.missingJournalCount,
      duplicateConflictingJournalCount:
        invoiceBucket.duplicateJournalCount +
        paymentBucket.duplicateJournalCount +
        adjustmentBucket.duplicateJournalCount +
        reversalBucket.duplicateJournalCount,
      matched:
        (invoiceBucket as any).matched && (paymentBucket as any).matched &&
        (adjustmentBucket as any).matched && (reversalBucket as any).matched,
    } as LedgerReconciliationSummaryEntity;
  }

  async getHistoricalCurrencyDryRun(
    schoolId: string,
    query: QueryFinanceCurrencyResolutionDto = {},
  ): Promise<FinanceCurrencyResolutionDryRunEntity> {
    const requestedTypes = query.entityType ? new Set([query.entityType]) : null;
    const resolutions = await this.prisma.financeCurrencyResolutions.findMany({
      where: { schoolId, ...(query.entityType ? { entityType: query.entityType } : {}) },
      select: { entityType: true, entityId: true, resolvedCurrency: true },
    });
    const resolutionMap = new Map(resolutions.map((row) => [`${row.entityType}:${row.entityId}`, row.resolvedCurrency]));
    const rows: FinanceCurrencyResolutionRowEntity[] = [];

    const addRows = (
      entityType: string,
      rawRows: Array<Record<string, unknown>>,
      getEvidence: (row: Record<string, unknown>) => { currencies: string[]; reason: string; evidence: Record<string, unknown> },
    ) => {
      if (requestedTypes && !requestedTypes.has(entityType)) return;
      for (const row of rawRows) {
        const entityId = String(row.id);
        const resolution = resolutionMap.get(`${entityType}:${entityId}`);
        const evidence = getEvidence(row);
        const currencies = [...new Set(evidence.currencies.filter((currency) => /^[A-Z]{3}$/.test(currency)))];
        rows.push({
          entityType,
          entityId,
          reference: row.reference == null ? null : String(row.reference),
          transactionDate: row.transactionDate instanceof Date ? row.transactionDate.toISOString() : null,
          amount: row.amount == null ? null : this.toNumber(row.amount as PrismaDecimalLike),
          status: resolution ? 'RESOLVED' : currencies.length === 1 ? 'DETERMINISTIC' : 'AMBIGUOUS',
          reason: resolution ? 'Already explicitly resolved' : currencies.length === 1 ? evidence.reason : 'No single authoritative historical currency can be proven',
          evidence: { ...evidence.evidence, relatedCurrencies: currencies, resolvedCurrency: resolution ?? null },
        });
      }
    };

    const [invoices, payments, allocations, adjustments, reversals] = await Promise.all([
      this.prisma.feeInvoices.findMany({ where: { schoolId, currency: null }, select: { id: true, invoiceNumber: true, issueDate: true, totalAmount: true, currency: true } }),
      this.prisma.feePayments.findMany({ where: { schoolId, currency: null }, select: { id: true, receiptNumber: true, paymentDate: true, amount: true, currency: true, invoice: { select: { currency: true } } } }),
      this.prisma.feePaymentAllocations.findMany({ where: { schoolId, currency: null }, select: { id: true, createdAt: true, amount: true, currency: true, payment: { select: { currency: true } }, installment: { select: { invoice: { select: { currency: true } } } } } }),
      this.prisma.feeAdjustments.findMany({ where: { schoolId, currency: null }, select: { id: true, effectiveDate: true, amount: true, currency: true, invoice: { select: { currency: true } } } }),
      this.prisma.feePaymentReversals.findMany({ where: { schoolId, currency: null }, select: { id: true, createdAt: true, amount: true, currency: true, payment: { select: { currency: true, invoice: { select: { currency: true } } } } } }),
    ]);

    addRows('FeeInvoice', invoices.map((row) => ({ id: row.id, reference: row.invoiceNumber, transactionDate: row.issueDate, amount: row.totalAmount, directCurrency: row.currency })), (row) => ({ currencies: row.directCurrency ? [String(row.directCurrency)] : [], reason: 'The source invoice has an explicit currency snapshot', evidence: { source: 'invoice.currency' } }));
    addRows('FeePayment', payments.map((row) => ({ id: row.id, reference: row.receiptNumber, transactionDate: row.paymentDate, amount: row.amount, relatedCurrency: row.invoice?.currency })), (row) => ({ currencies: row.relatedCurrency ? [String(row.relatedCurrency)] : [], reason: 'Payment currency is inherited from its invoice', evidence: { source: 'invoice.currency' } }));
    addRows('FeePaymentAllocation', allocations.map((row) => ({ id: row.id, transactionDate: row.createdAt, amount: row.amount, paymentCurrency: row.payment?.currency, invoiceCurrency: row.installment?.invoice?.currency })), (row) => ({ currencies: [row.paymentCurrency, row.invoiceCurrency].filter((value): value is string => typeof value === 'string'), reason: 'Allocation currency is inherited from one unambiguous related financial record', evidence: { source: 'payment.currency or installment.invoice.currency' } }));
    addRows('FeeAdjustment', adjustments.map((row) => ({ id: row.id, transactionDate: row.effectiveDate, amount: row.amount, relatedCurrency: row.invoice?.currency })), (row) => ({ currencies: row.relatedCurrency ? [String(row.relatedCurrency)] : [], reason: 'Adjustment currency is inherited from its invoice', evidence: { source: 'invoice.currency' } }));
    addRows('FeePaymentReversal', reversals.map((row) => ({ id: row.id, transactionDate: row.createdAt, amount: row.amount, paymentCurrency: row.payment?.currency, invoiceCurrency: row.payment?.invoice?.currency })), (row) => ({ currencies: [row.paymentCurrency, row.invoiceCurrency].filter((value): value is string => typeof value === 'string'), reason: 'Reversal currency is inherited from its payment or invoice', evidence: { source: 'payment.currency or invoice.currency' } }));

    const deterministicCount = rows.filter((row) => row.status === 'DETERMINISTIC').length;
    const ambiguousCount = rows.filter((row) => row.status === 'AMBIGUOUS').length;
    return {
      schoolId,
      generatedAt: new Date().toISOString(),
      unresolvedCount: deterministicCount + ambiguousCount,
      deterministicCount,
      ambiguousCount,
      resolvedCount: rows.filter((row) => row.status === 'RESOLVED').length,
      rows: query.includeDetails ? rows : [],
    };
  }

  async applyDeterministicCurrencyResolutions(schoolId: string, userId?: string) {
    const dryRun = await this.getHistoricalCurrencyDryRun(schoolId, { includeDetails: true });
    const candidates = dryRun.rows.filter((row) => row.status === 'DETERMINISTIC');
    if (!candidates.length) return { appliedCount: 0, ambiguousCount: dryRun.ambiguousCount, deterministicCount: 0 };
    const appliedCount = await this.prisma.$transaction(async (tx) => {
      const result = await tx.financeCurrencyResolutions.createMany({
        data: candidates.map((row) => ({
          schoolId,
          entityType: row.entityType,
          entityId: row.entityId,
          resolvedCurrency: String(row.evidence?.relatedCurrencies instanceof Array ? row.evidence.relatedCurrencies[0] : ''),
          resolutionType: 'INHERITED_DETERMINISTIC',
          reason: row.reason,
          evidence: row.evidence as Prisma.InputJsonValue,
          createdBy: userId ?? null,
        })),
        skipDuplicates: true,
      });
      await tx.auditLogs.create({ data: { userId: userId ?? null, action: 'HISTORICAL_CURRENCY_DETERMINISTIC_APPLIED', category: 'FINANCE', resourceType: 'FinanceCurrencyResolution', details: { schoolId, appliedCount: result.count }, severity: 'warning' } });
      return result.count;
    });
    return { appliedCount, ambiguousCount: dryRun.ambiguousCount, deterministicCount: candidates.length };
  }

  async resolveHistoricalCurrency(schoolId: string, input: ResolveFinanceCurrencyDto, userId?: string) {
    if (!/^[A-Z]{3}$/.test(input.resolvedCurrency)) throw new BadRequestException('Currency must be a three-letter ISO code');
    const existing = await this.prisma.financeCurrencyResolutions.findUnique({ where: { schoolId_entityType_entityId: { schoolId, entityType: input.entityType, entityId: input.entityId } } });
    if (existing) {
      if (existing.resolvedCurrency !== input.resolvedCurrency) throw new ConflictException('Historical currency resolution is immutable');
      return existing;
    }
    const source = await this.findHistoricalCurrencySource(schoolId, input.entityType, input.entityId);
    if (!source) throw new NotFoundException('Historical finance record not found in this school');
    const resolution = await this.prisma.$transaction(async (tx) => {
      const created = await tx.financeCurrencyResolutions.create({ data: { schoolId, entityType: input.entityType, entityId: input.entityId, previousCurrency: source.currency, resolvedCurrency: input.resolvedCurrency, resolutionType: 'HUMAN_EXPLICIT', reason: input.reason.trim(), createdBy: userId ?? null } });
      await tx.auditLogs.create({ data: { userId: userId ?? null, action: 'HISTORICAL_CURRENCY_HUMAN_RESOLVED', category: 'FINANCE', resourceType: 'FinanceCurrencyResolution', resourceId: created.id, details: { schoolId, entityType: input.entityType, entityId: input.entityId, resolvedCurrency: input.resolvedCurrency }, severity: 'warning' } });
      return created;
    });
    return resolution;
  }

  async getReconciliationDryRun(schoolId: string, query: QueryLedgerDto): Promise<FinanceReconciliationDryRunEntity> {
    const summary = await this.getReconciliationSummary(schoolId, query);
    const humanDecisionCount = summary.missingLedgerJournalsCount;
    const criticalBlockerCount = summary.duplicateConflictingJournalCount;
    return { summary, safeDeterministicRepairCount: 0, humanDecisionCount, criticalBlockerCount, policyNotes: ['Legacy records with missing journals are never auto-posted.', 'Duplicate source journals require investigation and are never auto-deleted.', 'No safe deterministic repair was identified in this dry run.'] };
  }

  async applySafeReconciliation(schoolId: string, input: ApplyReconciliationSafeDto, userId?: string): Promise<FinanceReconciliationApplySafeEntity> {
    if (!input.confirm) throw new BadRequestException('Explicit confirmation is required');
    const dryRun = await this.getReconciliationDryRun(schoolId, {} as QueryLedgerDto);
    if (dryRun.safeDeterministicRepairCount === 0) return { appliedCount: 0, skippedCount: dryRun.humanDecisionCount + dryRun.criticalBlockerCount, skippedReasons: dryRun.policyNotes };
    await this.prisma.auditLogs.create({ data: { userId: userId ?? null, action: 'FINANCE_RECONCILIATION_SAFE_APPLIED', category: 'FINANCE', details: { schoolId, appliedCount: dryRun.safeDeterministicRepairCount }, severity: 'warning' } });
    return { appliedCount: dryRun.safeDeterministicRepairCount, skippedCount: dryRun.humanDecisionCount + dryRun.criticalBlockerCount, skippedReasons: dryRun.policyNotes };
  }

  private async findHistoricalCurrencySource(schoolId: string, entityType: string, entityId: string): Promise<{ currency: string | null } | null> {
    switch (entityType) {
      case 'FeeInvoice': return this.prisma.feeInvoices.findFirst({ where: { id: entityId, schoolId }, select: { currency: true } });
      case 'FeePayment': return this.prisma.feePayments.findFirst({ where: { id: entityId, schoolId }, select: { currency: true } });
      case 'FeePaymentAllocation': return this.prisma.feePaymentAllocations.findFirst({ where: { id: entityId, schoolId }, select: { currency: true } });
      case 'FeeAdjustment': return this.prisma.feeAdjustments.findFirst({ where: { id: entityId, schoolId }, select: { currency: true } });
      case 'FeePaymentReversal': return this.prisma.feePaymentReversals.findFirst({ where: { id: entityId, schoolId }, select: { currency: true } });
      default: throw new BadRequestException('Unsupported historical finance entity type');
    }
  }

  async getBackfillDryRun(
    schoolId: string,
    query: QueryLedgerDto,
  ): Promise<LedgerBackfillDryRunResponseEntity> {
    const codes = await this.backfillAccountCodes(this.prisma, schoolId);
    const dateFrom = query.dateFrom ? this.startOfDayLocal(new Date(query.dateFrom)) : null;
    const dateTo = query.dateTo ? this.endOfDayLocal(new Date(query.dateTo)) : null;
    const includeDetails = query.includeDetails === true;

    const buildDateWhere = (field: 'issueDate' | 'paymentDate' | 'effectiveDate' | 'createdAt') =>
      dateFrom || dateTo
        ? {
            [field]: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {};

    const [invoices, payments, adjustments, reversals, journals, accounts] = await Promise.all([
      this.prisma.feeInvoices.findMany({
        where: {
          schoolId,
          isVoided: false,
          ...buildDateWhere('issueDate'),
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.invoiceId ? { id: query.invoiceId } : {}),
        },
        select: {
          id: true,
          totalAmount: true,
          financialIdentitySnapshot: true,
          adjustments: { where: { schoolId }, select: { type: true, amount: true } },
          issueDate: true,
          studentId: true,
          termId: true,
          structureId: true,
          isVoided: true,
        },
      }),
      this.prisma.feePayments.findMany({
        where: {
          schoolId,
          ...buildDateWhere('paymentDate'),
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          paymentDate: true,
          studentId: true,
          invoiceId: true,
          method: true,
          receivedByUserId: true,
          auditMeta: true,
          invoice: {
            select: {
              termId: true,
              structureId: true,
            },
          },
        },
      }),
      this.prisma.feeAdjustments.findMany({
        where: {
          schoolId,
          invoice: { isVoided: false },
          ...buildDateWhere('effectiveDate'),
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          effectiveDate: true,
          studentId: true,
          invoiceId: true,
          type: true,
          reason: true,
          invoice: {
            select: {
              termId: true,
              structureId: true,
            },
          },
        },
      }),
      this.prisma.feePaymentReversals.findMany({
        where: {
          schoolId,
          ...buildDateWhere('createdAt'),
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          createdAt: true,
          studentId: true,
          invoiceId: true,
          reason: true,
          paymentId: true,
          payment: {
            select: {
              method: true,
              invoice: {
                select: {
                  termId: true,
                  structureId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.ledgerJournal.findMany({
        where: {
          schoolId,
          sourceType: { in: ['FeeInvoice', 'FeePayment', 'FeeAdjustment', 'FeePaymentReversal'] },
        },
        select: {
          sourceType: true,
          sourceId: true,
          sourceEventType: true,
        },
      }),
      this.prisma.ledgerAccount.findMany({
        where: {
          schoolId,
        },
        select: {
          code: true,
          isActive: true,
        },
      }),
    ]);

    const activeAccountCodes = new Set(
      accounts.filter((account) => account.isActive).map((account) => account.code),
    );
    const journalGroups = new Map<string, number>();
    for (const journal of journals) {
      if (!journal.sourceId) continue;
      const key = this.reconciliationKey(journal.sourceType, journal.sourceId, journal.sourceEventType);
      journalGroups.set(key, (journalGroups.get(key) ?? 0) + 1);
    }

    const buildBucket = <T extends { id: string; amount: PrismaDecimalLike }>(
      sourceType: string,
      sourceRows: T[],
      evaluator: (row: T) => {
        eventType: string;
        status: LedgerBackfillDryRunStatus;
        reason: string;
        debitTotal: number;
        creditTotal: number;
      },
    ): LedgerBackfillDryRunBucketEntity => {
      const details: LedgerBackfillDryRunDetailEntity[] = [];
      let alreadyJournaledCount = 0;
      let wouldCreateCount = 0;
      let missingAccountCount = 0;
      let unsupportedMethodCount = 0;
      let estimatedDebitTotal = 0;
      let estimatedCreditTotal = 0;

      for (const row of sourceRows) {
        const evaluation = evaluator(row);
        const amount = this.toNumber(row.amount);
        if (evaluation.status === 'ALREADY_JOURNALED') {
          alreadyJournaledCount += 1;
        } else if (evaluation.status === 'WOULD_CREATE') {
          wouldCreateCount += 1;
          estimatedDebitTotal += evaluation.debitTotal || amount;
          estimatedCreditTotal += evaluation.creditTotal || amount;
        } else if (evaluation.status === 'SKIPPED_MISSING_ACCOUNT') {
          missingAccountCount += 1;
        } else if (evaluation.status === 'SKIPPED_UNSUPPORTED_METHOD') {
          unsupportedMethodCount += 1;
        }

        if (includeDetails) {
          details.push({
            sourceType,
            sourceId: row.id,
            sourceEventType: evaluation.eventType,
            amount,
            status: evaluation.status,
            reason: evaluation.reason,
          });
        }
      }

      const skippedCount =
        sourceRows.length - alreadyJournaledCount - wouldCreateCount;

      return {
        sourceCount: sourceRows.length,
        alreadyJournaledCount,
        wouldCreateCount,
        skippedCount,
        missingAccountCount,
        unsupportedMethodCount,
        estimatedDebitTotal,
        estimatedCreditTotal,
        details: includeDetails ? details : null,
      };
    };

    const hasRequiredAccounts = (codes: string[]) =>
      codes.every((code) => activeAccountCodes.has(code));

    const invoiceEvaluator = (row: { id: string; amount: PrismaDecimalLike }) => {
      const eventType = 'CREATED';
      const existing = journalGroups.get(this.reconciliationKey('FeeInvoice', row.id, eventType)) ?? 0;
      if (existing > 0) {
        return {
          eventType,
          status: 'ALREADY_JOURNALED' as const,
          reason: 'Invoice-created journal already exists',
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const requiredCodes = [codes.receivable, codes.revenue];
      if (!hasRequiredAccounts(requiredCodes)) {
        return {
          eventType,
          status: 'SKIPPED_MISSING_ACCOUNT' as const,
          reason: `Missing required ledger accounts: ${requiredCodes.filter((code) => !activeAccountCodes.has(code)).join(', ')}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const amount = this.toNumber(row.amount);
      return {
        eventType,
        status: 'WOULD_CREATE' as const,
        reason: 'Invoice-created journal would be created',
        debitTotal: amount,
        creditTotal: amount,
      };
    };

    const paymentEvaluator = (row: {
      id: string;
      amount: PrismaDecimalLike;
      method: string;
      auditMeta: Prisma.JsonValue | null;
    }) => {
      const eventType = this.inferBackfillPaymentEventType(row);
      const existing =
        journalGroups.get(this.reconciliationKey('FeePayment', row.id, eventType)) ?? 0;
      if (existing > 0) {
        return {
          eventType,
          status: 'ALREADY_JOURNALED' as const,
          reason: `Payment journal already exists for ${eventType}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const debitAccountCode = this.backfillPaymentCode(row.method, codes);
      if (!debitAccountCode) {
        return {
          eventType,
          status: 'SKIPPED_UNSUPPORTED_METHOD' as const,
          reason: `Unsupported payment method: ${row.method}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const requiredCodes = [debitAccountCode, codes.receivable];
      if (!hasRequiredAccounts(requiredCodes)) {
        return {
          eventType,
          status: 'SKIPPED_MISSING_ACCOUNT' as const,
          reason: `Missing required ledger accounts: ${requiredCodes.filter((code) => !activeAccountCodes.has(code)).join(', ')}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const amount = this.toNumber(row.amount);
      return {
        eventType,
        status: 'WOULD_CREATE' as const,
        reason: 'Payment journal would be created',
        debitTotal: amount,
        creditTotal: amount,
      };
    };

    const adjustmentEvaluator = (row: {
      id: string;
      amount: PrismaDecimalLike;
      type: string;
      reason: string;
    }) => {
      const eventType = 'CREATED';
      const existing = journalGroups.get(this.reconciliationKey('FeeAdjustment', row.id, eventType)) ?? 0;
      if (existing > 0) {
        return {
          eventType,
          status: 'ALREADY_JOURNALED' as const,
          reason: 'Adjustment journal already exists',
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      if (row.type !== 'Credit' && row.type !== 'Debit') {
        return {
          eventType,
          status: 'SKIPPED_INVALID_STATE' as const,
          reason: `Unsupported adjustment type: ${row.type}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const requiredCodes = row.type === 'Credit' ? [codes.discount, codes.receivable] : [codes.receivable, codes.revenue];
      if (!hasRequiredAccounts(requiredCodes)) {
        return {
          eventType,
          status: 'SKIPPED_MISSING_ACCOUNT' as const,
          reason: `Missing required ledger accounts: ${requiredCodes.filter((code) => !activeAccountCodes.has(code)).join(', ')}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const amount = this.toNumber(row.amount);
      return {
        eventType,
        status: 'WOULD_CREATE' as const,
        reason: 'Adjustment journal would be created',
        debitTotal: amount,
        creditTotal: amount,
      };
    };

    const reversalEvaluator = (row: {
      id: string;
      amount: PrismaDecimalLike;
      paymentId: string;
      reason: string;
      payment: { method: string | null } | null;
    }) => {
      const eventType = 'CREATED';
      const existing =
        journalGroups.get(this.reconciliationKey('FeePaymentReversal', row.id, eventType)) ?? 0;
      if (existing > 0) {
        return {
          eventType,
          status: 'ALREADY_JOURNALED' as const,
          reason: 'Payment reversal journal already exists',
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const originalPaymentJournalCount =
        (journalGroups.get(this.reconciliationKey('FeePayment', row.paymentId, 'RECEIVED')) ?? 0) +
        (journalGroups.get(this.reconciliationKey('FeePayment', row.paymentId, 'CONFIRMED')) ?? 0);

      if (originalPaymentJournalCount > 0) {
        const amount = this.toNumber(row.amount);
        return {
          eventType,
          status: 'WOULD_CREATE' as const,
          reason: 'Original payment journal exists; reversal would reverse it directly',
          debitTotal: amount,
          creditTotal: amount,
        };
      }

      const originalPayment = payments.find((payment) => payment.id === row.paymentId);
      if (!originalPayment) {
        return {
          eventType,
          status: 'SKIPPED_INVALID_STATE' as const,
          reason: 'The original payment journal is required before backfilling its reversal',
          debitTotal: 0,
          creditTotal: 0,
        };
      }
      const method = row.payment?.method ?? '';
      const debitAccountCode = this.backfillPaymentCode(method, codes);
      if (!debitAccountCode) {
        return {
          eventType,
          status: 'SKIPPED_UNSUPPORTED_METHOD' as const,
          reason: `Unsupported payment method for fallback reversal: ${method || 'unknown'}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const requiredCodes = [debitAccountCode, codes.receivable];
      if (!hasRequiredAccounts(requiredCodes)) {
        return {
          eventType,
          status: 'SKIPPED_MISSING_ACCOUNT' as const,
          reason: `Missing required ledger accounts: ${requiredCodes.filter((code) => !activeAccountCodes.has(code)).join(', ')}`,
          debitTotal: 0,
          creditTotal: 0,
        };
      }

      const amount = this.toNumber(row.amount);
      return {
        eventType,
        status: 'WOULD_CREATE' as const,
        reason: 'The payment journal and its reversal would be created in order',
        debitTotal: amount,
        creditTotal: amount,
      };
    };

    const invoicesBucket = buildBucket(
      'FeeInvoice',
      invoices.map((invoice) => ({ id: invoice.id, amount: originalInvoiceAmount(invoice) })),
      invoiceEvaluator,
    );
    const paymentsBucket = buildBucket('FeePayment', payments, paymentEvaluator);
    const adjustmentsBucket = buildBucket('FeeAdjustment', adjustments, adjustmentEvaluator);
    const reversalsBucket = buildBucket('FeePaymentReversal', reversals, reversalEvaluator);

    return {
      dateFrom: query.dateFrom ?? null,
      dateTo: query.dateTo ?? null,
      invoices: invoicesBucket,
      payments: paymentsBucket,
      adjustments: adjustmentsBucket,
      reversals: reversalsBucket,
    };
  }

  async applyBackfill(
    schoolId: string,
    userId: string | undefined,
    body: ApplyLedgerBackfillDto,
  ): Promise<LedgerBackfillApplyResponseEntity> {
    const dryRunFirst = body.dryRunFirst ?? true;
    const maxRecords = Math.min(body.maxRecords ?? 100, 1000);
    const selectedSourceTypes = new Set(
      body.sourceTypes?.length
        ? body.sourceTypes
        : ['FeeInvoice', 'FeePayment', 'FeeAdjustment', 'FeePaymentReversal'],
    );

    if (dryRunFirst) {
      await this.getBackfillDryRun(schoolId, {
        dateFrom: body.dateFrom,
        dateTo: body.dateTo,
        studentId: body.studentId,
        invoiceId: body.invoiceId,
        includeDetails: false,
      } as QueryLedgerDto);
    }

    const dateFrom = this.startOfDayLocal(new Date(body.dateFrom));
    const dateTo = this.endOfDayLocal(new Date(body.dateTo));
    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Valid dateFrom and dateTo are required');
    }

    const buildDateWhere = (field: 'issueDate' | 'paymentDate' | 'effectiveDate' | 'createdAt') => ({
      [field]: {
        gte: dateFrom,
        lte: dateTo,
      },
    });

    const [invoices, payments, adjustments, reversals, journals] = await Promise.all([
      this.prisma.feeInvoices.findMany({
        where: {
          schoolId,
          isVoided: false,
          ...buildDateWhere('issueDate'),
          ...(body.studentId ? { studentId: body.studentId } : {}),
          ...(body.invoiceId ? { id: body.invoiceId } : {}),
        },
        select: {
          id: true,
          totalAmount: true,
          financialIdentitySnapshot: true,
          adjustments: { where: { schoolId }, select: { type: true, amount: true } },
          issueDate: true,
          studentId: true,
          termId: true,
          structureId: true,
          isVoided: true,
          invoiceNumber: true,
        },
      }),
      this.prisma.feePayments.findMany({
        where: {
          schoolId,
          ...buildDateWhere('paymentDate'),
          ...(body.studentId ? { studentId: body.studentId } : {}),
          ...(body.invoiceId ? { invoiceId: body.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          paymentDate: true,
          studentId: true,
          invoiceId: true,
          method: true,
          receiptNumber: true,
          auditMeta: true,
          invoice: {
            select: {
              termId: true,
              structureId: true,
            },
          },
        },
      }),
      this.prisma.feeAdjustments.findMany({
        where: {
          schoolId,
          invoice: { isVoided: false },
          ...buildDateWhere('effectiveDate'),
          ...(body.studentId ? { studentId: body.studentId } : {}),
          ...(body.invoiceId ? { invoiceId: body.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          effectiveDate: true,
          studentId: true,
          invoiceId: true,
          type: true,
          reason: true,
          invoice: {
            select: {
              termId: true,
              structureId: true,
            },
          },
        },
      }),
      this.prisma.feePaymentReversals.findMany({
        where: {
          schoolId,
          ...buildDateWhere('createdAt'),
          ...(body.studentId ? { studentId: body.studentId } : {}),
          ...(body.invoiceId ? { invoiceId: body.invoiceId } : {}),
        },
        select: {
          id: true,
          amount: true,
          createdAt: true,
          studentId: true,
          invoiceId: true,
          reason: true,
          paymentId: true,
          payment: {
            select: {
              id: true,
              invoiceId: true,
              studentId: true,
              amount: true,
              method: true,
              receiptNumber: true,
              invoice: {
                select: {
                  termId: true,
                  structureId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.ledgerJournal.findMany({
        where: {
          schoolId,
          sourceType: { in: ['FeeInvoice', 'FeePayment', 'FeeAdjustment', 'FeePaymentReversal'] },
        },
        select: {
          id: true,
          sourceType: true,
          sourceId: true,
          sourceEventType: true,
        },
      }),
    ]);

    const journalGroups = new Map<string, number>();
    const journalsByKey = new Map<string, any[]>();
    for (const journal of journals) {
      if (!journal.sourceId) continue;
      const key = this.reconciliationKey(journal.sourceType, journal.sourceId, journal.sourceEventType);
      journalGroups.set(key, (journalGroups.get(key) ?? 0) + 1);
      const list = journalsByKey.get(key) ?? [];
      list.push(journal);
      journalsByKey.set(key, list);
    }

    type Candidate =
      | { sourceType: 'FeeInvoice'; sourceId: string; sourceEventType: 'CREATED'; date: Date; row: any; status: LedgerBackfillApplyStatus; reason: string }
      | { sourceType: 'FeePayment'; sourceId: string; sourceEventType: 'RECEIVED' | 'CONFIRMED'; date: Date; row: any; status: LedgerBackfillApplyStatus; reason: string }
      | { sourceType: 'FeeAdjustment'; sourceId: string; sourceEventType: 'CREATED'; date: Date; row: any; status: LedgerBackfillApplyStatus; reason: string }
      | { sourceType: 'FeePaymentReversal'; sourceId: string; sourceEventType: 'CREATED'; date: Date; row: any; status: LedgerBackfillApplyStatus; reason: string };

    const candidates: Candidate[] = [];
    const pushCandidate = (candidate: Candidate) => {
      if (selectedSourceTypes.has(candidate.sourceType)) {
        candidates.push(candidate);
      }
    };

    for (const invoice of invoices) {
      const amount = originalInvoiceAmount(invoice).toNumber();
      const key = this.reconciliationKey('FeeInvoice', invoice.id, 'CREATED');
      if ((journalGroups.get(key) ?? 0) > 0) {
        pushCandidate({
          sourceType: 'FeeInvoice',
          sourceId: invoice.id,
          sourceEventType: 'CREATED',
          date: invoice.issueDate,
          row: invoice,
          status: 'SKIPPED_ALREADY_JOURNALED',
          reason: 'Invoice-created journal already exists',
        });
        continue;
      }
      if (amount <= 0) {
        pushCandidate({
          sourceType: 'FeeInvoice',
          sourceId: invoice.id,
          sourceEventType: 'CREATED',
          date: invoice.issueDate,
          row: invoice,
          status: 'SKIPPED_INVALID_STATE',
          reason: 'Invoice amount must be positive',
        });
        continue;
      }
      pushCandidate({
        sourceType: 'FeeInvoice',
        sourceId: invoice.id,
        sourceEventType: 'CREATED',
        date: invoice.issueDate,
        row: invoice,
        status: 'CREATED',
        reason: 'Invoice-created journal would be created',
      });
    }

    for (const payment of payments) {
      const eventType = this.inferBackfillPaymentEventType(payment);
      const amount = this.toNumber(payment.amount);
      const key = this.reconciliationKey('FeePayment', payment.id, eventType);
      if ((journalGroups.get(key) ?? 0) > 0) {
        pushCandidate({
          sourceType: 'FeePayment',
          sourceId: payment.id,
          sourceEventType: eventType,
          date: payment.paymentDate,
          row: payment,
          status: 'SKIPPED_ALREADY_JOURNALED',
          reason: `Payment journal already exists for ${eventType}`,
        });
        continue;
      }
      if (amount <= 0) {
        pushCandidate({
          sourceType: 'FeePayment',
          sourceId: payment.id,
          sourceEventType: eventType,
          date: payment.paymentDate,
          row: payment,
          status: 'SKIPPED_INVALID_STATE',
          reason: 'Payment amount must be positive',
        });
        continue;
      }
      const debitAccountCode = this.resolveBackfillPaymentDebitAccountCode(payment.method);
      if (!debitAccountCode) {
        pushCandidate({
          sourceType: 'FeePayment',
          sourceId: payment.id,
          sourceEventType: eventType,
          date: payment.paymentDate,
          row: payment,
          status: 'SKIPPED_UNSUPPORTED_METHOD',
          reason: `Unsupported payment method: ${payment.method}`,
        });
        continue;
      }
      pushCandidate({
        sourceType: 'FeePayment',
        sourceId: payment.id,
        sourceEventType: eventType,
        date: payment.paymentDate,
        row: payment,
        status: 'CREATED',
        reason: 'Payment journal would be created',
      });
    }

    for (const adjustment of adjustments) {
      const amount = this.toNumber(adjustment.amount);
      const key = this.reconciliationKey('FeeAdjustment', adjustment.id, 'CREATED');
      if ((journalGroups.get(key) ?? 0) > 0) {
        pushCandidate({
          sourceType: 'FeeAdjustment',
          sourceId: adjustment.id,
          sourceEventType: 'CREATED',
          date: adjustment.effectiveDate,
          row: adjustment,
          status: 'SKIPPED_ALREADY_JOURNALED',
          reason: 'Adjustment journal already exists',
        });
        continue;
      }
      if (amount <= 0 || (adjustment.type !== 'Credit' && adjustment.type !== 'Debit')) {
        pushCandidate({
          sourceType: 'FeeAdjustment',
          sourceId: adjustment.id,
          sourceEventType: 'CREATED',
          date: adjustment.effectiveDate,
          row: adjustment,
          status: 'SKIPPED_INVALID_STATE',
          reason: adjustment.type !== 'Credit' && adjustment.type !== 'Debit'
            ? `Unsupported adjustment type: ${adjustment.type}`
            : 'Adjustment amount must be positive',
        });
        continue;
      }
      pushCandidate({
        sourceType: 'FeeAdjustment',
        sourceId: adjustment.id,
        sourceEventType: 'CREATED',
        date: adjustment.effectiveDate,
        row: adjustment,
        status: 'CREATED',
        reason: 'Adjustment journal would be created',
      });
    }

    for (const reversal of reversals) {
      const amount = this.toNumber(reversal.amount);
      const key = this.reconciliationKey('FeePaymentReversal', reversal.id, 'CREATED');
      if ((journalGroups.get(key) ?? 0) > 0) {
        pushCandidate({
          sourceType: 'FeePaymentReversal',
          sourceId: reversal.id,
          sourceEventType: 'CREATED',
          date: reversal.createdAt,
          row: reversal,
          status: 'SKIPPED_ALREADY_JOURNALED',
          reason: 'Payment reversal journal already exists',
        });
        continue;
      }
      if (amount <= 0) {
        pushCandidate({
          sourceType: 'FeePaymentReversal',
          sourceId: reversal.id,
          sourceEventType: 'CREATED',
          date: reversal.createdAt,
          row: reversal,
          status: 'SKIPPED_INVALID_STATE',
          reason: 'Payment reversal amount must be positive',
        });
        continue;
      }
      const originalJournal =
        journalsByKey.get(this.reconciliationKey('FeePayment', reversal.paymentId, 'RECEIVED'))?.[0] ??
        journalsByKey.get(this.reconciliationKey('FeePayment', reversal.paymentId, 'CONFIRMED'))?.[0] ??
        null;
      const paymentWillBeProcessed = selectedSourceTypes.has('FeePayment') && payments.some((payment) => payment.id === reversal.paymentId);
      if (!originalJournal && !paymentWillBeProcessed) {
        pushCandidate({
          sourceType: 'FeePaymentReversal',
          sourceId: reversal.id,
          sourceEventType: 'CREATED',
          date: reversal.createdAt,
          row: reversal,
          status: 'SKIPPED_INVALID_STATE',
          reason: 'The original payment journal is required before backfilling its reversal',
        });
        continue;
      }
      pushCandidate({
        sourceType: 'FeePaymentReversal',
        sourceId: reversal.id,
        sourceEventType: 'CREATED',
        date: reversal.createdAt,
        row: reversal,
        status: 'CREATED',
        reason: 'Payment reversal would reverse the original payment journal',
      });
    }

    candidates.sort((a, b) => {
      const diff = a.date.getTime() - b.date.getTime();
      if (diff !== 0) return diff;
      if (a.sourceType !== b.sourceType) return a.sourceType.localeCompare(b.sourceType);
      return a.sourceId.localeCompare(b.sourceId);
    });

    const results: LedgerBackfillApplyResultEntity[] = [];
    let processedCount = 0;
    let createdCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const candidate of candidates.slice(0, maxRecords)) {
      processedCount += 1;
      if (candidate.status !== 'CREATED') {
        skippedCount += 1;
        results.push({
          sourceType: candidate.sourceType,
          sourceId: candidate.sourceId,
          sourceEventType: candidate.sourceEventType,
          status: candidate.status,
          reason: candidate.reason,
          journalId: null,
        });
        continue;
      }

      try {
        const journal = await this.prisma.$transaction(async (tx) => {
          if (candidate.sourceType === 'FeeInvoice') {
            return this.createBackfillInvoiceJournal(tx, {
              invoice: candidate.row,
              schoolId,
              userId,
            });
          }

          if (candidate.sourceType === 'FeePayment') {
            return this.createBackfillPaymentJournal(tx, {
              payment: candidate.row,
              invoice: candidate.row.invoice,
              schoolId,
              userId,
              sourceEventType: candidate.sourceEventType,
            });
          }

          if (candidate.sourceType === 'FeeAdjustment') {
            return this.createBackfillAdjustmentJournal(tx, {
              adjustment: candidate.row,
              invoice: candidate.row.invoice,
              schoolId,
              userId,
            });
          }

          const originalJournal =
            journalsByKey.get(this.reconciliationKey('FeePayment', candidate.row.paymentId, 'RECEIVED'))?.[0] ??
            journalsByKey.get(this.reconciliationKey('FeePayment', candidate.row.paymentId, 'CONFIRMED'))?.[0] ??
            null;

          if (!originalJournal) {
            throw new ConflictException('The original payment journal is required before backfilling its reversal');
          }

          return this.createBackfillPaymentReversalJournal(tx, {
            reversal: candidate.row,
            payment: candidate.row.payment,
            originalJournalId: originalJournal?.id ?? null,
            schoolId,
            userId,
          });
        });

        if (!journal) {
          skippedCount += 1;
          results.push({
            sourceType: candidate.sourceType,
            sourceId: candidate.sourceId,
            sourceEventType: candidate.sourceEventType,
            status: 'SKIPPED_MISSING_ACCOUNT',
            reason: candidate.reason,
            journalId: null,
          });
          continue;
        }

        createdCount += 1;
        const createdKey = this.reconciliationKey(candidate.sourceType, candidate.sourceId, candidate.sourceEventType);
        journalsByKey.set(createdKey, [...(journalsByKey.get(createdKey) ?? []), journal]);
        results.push({
          sourceType: candidate.sourceType,
          sourceId: candidate.sourceId,
          sourceEventType: candidate.sourceEventType,
          status: 'CREATED',
          journalId: journal.id,
          reason: null,
        });
      } catch (error) {
        failedCount += 1;
        this.logger.warn(
          `Failed to apply ledger backfill for ${candidate.sourceType}:${candidate.sourceId} in school ${schoolId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        results.push({
          sourceType: candidate.sourceType,
          sourceId: candidate.sourceId,
          sourceEventType: candidate.sourceEventType,
          status: 'FAILED',
          journalId: null,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return {
      processedCount,
      createdCount,
      skippedCount,
      failedCount,
      results,
    };
  }

  private dateOnlyUtc(date: Date): Date {
    const d = new Date(date);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  /**
   * Payload fingerprint for idempotency: same key + same payload replays,
   * same key + different amount/lines is a conflict, never a silent
   * return of the first journal. Account identity is canonicalised to
   * accountId so code-vs-id retries match.
   */
  private journalFingerprint(
    input: CreateLedgerJournalInput,
    accountMap: Map<string, any>,
  ): string {
    const lines = input.lines
      .map((line) => ({
        accountId: accountMap.get(this.lineAccountKey(line))?.id ?? line.accountId ?? line.accountCode,
        direction: line.direction,
        amount: new Prisma.Decimal(line.amount).toFixed(2),
        studentId: line.studentId ?? null,
        invoiceId: line.invoiceId ?? null,
        walletId: line.walletId ?? null,
        cafeteriaOrderId: line.cafeteriaOrderId ?? null,
      }))
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const payload: Record<string, unknown> = {
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? null,
      sourceEventType: input.sourceEventType,
      currency: input.currency,
      reversalOfJournalId: input.reversalOfJournalId ?? null,
      lines,
    };
    // Manual/opening journals have no source row: their date and
    // description are part of the payload identity.
    if (!input.sourceId) {
      payload.journalDate = this.dateOnlyUtc(input.journalDate).toISOString().slice(0, 10);
      payload.description = (input.description ?? '').trim();
    }
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  private async assertSameJournalPayload(
    client: LedgerDbClient,
    existing: any,
    fingerprint: string,
    input: CreateLedgerJournalInput,
  ): Promise<void> {
    if (existing.requestHash) {
      if (existing.requestHash !== fingerprint) {
        throw new ConflictException(
          'مفتاح عدم التكرار استُخدم من قبل بحمولة مختلفة (مبلغ أو بنود مختلفة) — استخدم مفتاحًا جديدًا لعملية جديدة',
        );
      }
      return;
    }
    // Legacy journal without a fingerprint: compare totals and lines.
    const postings = await client.ledgerPosting.findMany({
      where: { journalId: existing.id },
      select: { accountId: true, direction: true, amount: true },
    });
    const existingLines = postings
      .map((l: any) => `${l.accountId}|${l.direction}|${new Prisma.Decimal(l.amount).toFixed(2)}`)
      .sort();
    const newLines = input.lines
      .map((l) => `${l.accountId ?? l.accountCode}|${l.direction}|${new Prisma.Decimal(l.amount).toFixed(2)}`)
      .sort();
    const sameAccounts = existingLines.every((l: string, i: number) => {
      const [acc, dir, amt] = l.split('|');
      const [nAcc, nDir, nAmt] = (newLines[i] ?? '').split('|');
      return dir === nDir && amt === nAmt && (acc === nAcc || !input.lines[i]?.accountId);
    });
    if (existingLines.length !== newLines.length || !sameAccounts) {
      throw new ConflictException(
        'مفتاح عدم التكرار استُخدم من قبل بحمولة مختلفة (مبلغ أو بنود مختلفة) — استخدم مفتاحًا جديدًا لعملية جديدة',
      );
    }
  }

  private async createJournalWithClient(
    client: LedgerDbClient,
    input: CreateLedgerJournalInput,
  ): Promise<LedgerJournalEntity> {
    this.validateJournalInput(input);
    const journalDate = this.dateOnlyUtc(input.journalDate);
    const financialPeriodId = await this.resolvePostingPeriod(client, input.schoolId, journalDate);

    // The same school-level critical section covers the idempotency lookup and
    // journal-number generation. Otherwise two retries can both pass the
    // lookup before either transaction commits.
    await this.lockJournalNumberGeneration(client, input.schoolId);

    const accountMap = await this.resolveAccountsForLines(client, input.schoolId, input.lines);
    const fingerprint = input.requestHash ?? this.journalFingerprint(input, accountMap);

    // Dedupe ONLY by a real identity: (sourceType, sourceId, event) when
    // sourceId exists, or the idempotency key. A null sourceId must never
    // match another manual/opening journal (the old bug: the second
    // manual journal silently returned the first and never posted).
    if (input.sourceId) {
      const existing = await client.ledgerJournal.findFirst({
        where: {
          schoolId: input.schoolId,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          sourceEventType: input.sourceEventType,
        },
        include: { _count: { select: { postings: true } } },
      });
      if (existing) {
        await this.assertSameJournalPayload(client, existing, fingerprint, input);
        return this.mapJournal(existing);
      }
    }
    if (input.sourceIdempotencyKey) {
      const existingByKey = await client.ledgerJournal.findFirst({
        where: { schoolId: input.schoolId, sourceIdempotencyKey: input.sourceIdempotencyKey },
        include: { _count: { select: { postings: true } } },
      });
      if (existingByKey) {
        await this.assertSameJournalPayload(client, existingByKey, fingerprint, input);
        return this.mapJournal(existingByKey);
      }
    }

    const totalDebit = this.sumDirection(input.lines, 'DEBIT');
    const totalCredit = this.sumDirection(input.lines, 'CREDIT');
    if (!totalDebit.eq(totalCredit)) {
      throw new BadRequestException('Ledger journal is not balanced');
    }

    const journalNo = await this.generateJournalNo(client, input.schoolId, journalDate);

    const journal = await client.ledgerJournal.create({
      data: {
        schoolId: input.schoolId,
        journalNo,
        journalDate,
        sourceType: input.sourceType,
        sourceId: input.sourceId ?? null,
        sourceEventType: input.sourceEventType,
        description: input.description ?? null,
        status: LedgerJournalStatus.POSTED,
        currency: input.currency!,
        totalDebit,
        totalCredit,
        sourceIdempotencyKey: input.sourceIdempotencyKey ?? null,
        requestHash: fingerprint,
        reversalOfJournalId: input.reversalOfJournalId ?? null,
        financialPeriodId: input.financialPeriodId ?? financialPeriodId,
        createdBy: input.createdBy ?? null,
      },
    });

    const postingsData = input.lines.map((line, index) => {
      const account = accountMap.get(this.lineAccountKey(line));
      if (!account) {
        throw new BadRequestException('Ledger account resolution failed');
      }
      return {
        schoolId: input.schoolId,
        journalId: journal.id,
        lineNo: index + 1,
        accountId: account.id,
        direction: line.direction,
        amount: new Prisma.Decimal(line.amount),
        currency: input.currency!,
        studentId: line.studentId ?? null,
        invoiceId: line.invoiceId ?? null,
        paymentId: line.paymentId ?? null,
        adjustmentId: line.adjustmentId ?? null,
        reversalId: line.reversalId ?? null,
        walletId: line.walletId ?? null,
        cafeteriaOrderId: line.cafeteriaOrderId ?? null,
        termId: line.termId ?? null,
        classId: line.classId ?? null,
        memo: line.memo ?? null,
        dimensionMeta: line.dimensionMeta ?? Prisma.DbNull,
      };
    });

    await client.ledgerPosting.createMany({ data: postingsData });

    const created = await client.ledgerJournal.findFirst({
      where: { id: journal.id, schoolId: input.schoolId },
      include: { _count: { select: { postings: true } } },
    });
    if (!created) {
      throw new NotFoundException('Ledger journal not found after creation');
    }
    return this.mapJournal(created);
  }

  private async createJournalWithRetry(
    client: LedgerDbClient,
    input: CreateLedgerJournalInput,
    maxAttempts = 5,
  ): Promise<LedgerJournalEntity> {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await this.createJournalWithClient(client, input);
      } catch (error) {
        if (attempt < maxAttempts && this.isJournalNumberConflict(error)) {
          this.logger.warn(
            `Ledger journal number conflict for school ${input.schoolId} on ${input.sourceType}:${input.sourceId ?? 'null'}:${input.sourceEventType}; retrying attempt ${attempt + 1}/${maxAttempts}`,
          );
          await this.sleep(Math.min(50 * attempt, 250));
          continue;
        }

        throw error;
      }
    }

    throw new ConflictException('Failed to generate a unique ledger journal number');
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  private async reverseJournalWithClient(
    client: LedgerDbClient,
    journalId: string,
    reason: string,
    createdBy?: string | null,
    options?: ReverseLedgerJournalOptions,
  ): Promise<LedgerJournalEntity> {
    const original = await client.ledgerJournal.findFirst({
      where: { id: journalId },
      include: {
        _count: { select: { postings: true } },
        postings: {
          include: {
            account: true,
          },
          orderBy: { lineNo: 'asc' },
        },
      },
    });

    if (!original) {
      throw new NotFoundException('Ledger journal not found');
    }

    if (original.status === LedgerJournalStatus.REVERSED) {
      if (original.reversalOfJournalId) {
        const reversal = await client.ledgerJournal.findFirst({
          where: { id: original.reversalOfJournalId, schoolId: original.schoolId },
          include: { _count: { select: { postings: true } } },
        });

        if (reversal) {
          return this.mapJournal(reversal);
        }
      }

      throw new ConflictException('Ledger journal is already reversed');
    }

    if (original.status !== LedgerJournalStatus.POSTED) {
      throw new ConflictException(`Cannot reverse ledger journal in ${original.status} status`);
    }

    if (!reason || !reason.trim()) {
      throw new BadRequestException('Reversal reason is required');
    }

    const reversalInput: CreateLedgerJournalInput = {
      schoolId: original.schoolId,
      journalDate: new Date(),
      sourceType: options?.sourceType ?? original.sourceType,
      sourceId: options?.sourceId ?? original.id,
      sourceEventType: options?.sourceEventType ?? 'REVERSAL',
      description: options?.description ?? reason.trim(),
      currency: original.currency,
      createdBy: createdBy ?? null,
      reversalOfJournalId: original.id,
      sourceIdempotencyKey: options?.sourceIdempotencyKey ?? null,
      lines: original.postings.map((posting) => ({
        accountId: posting.accountId,
        direction: posting.direction === 'DEBIT' ? 'CREDIT' : 'DEBIT',
        amount: this.toNumber(posting.amount),
        studentId: posting.studentId ?? null,
        invoiceId: posting.invoiceId ?? null,
        paymentId: posting.paymentId ?? null,
        adjustmentId: posting.adjustmentId ?? null,
        reversalId: posting.reversalId ?? null,
        walletId: posting.walletId ?? null,
        cafeteriaOrderId: posting.cafeteriaOrderId ?? null,
        termId: posting.termId ?? null,
        classId: posting.classId ?? null,
        memo: posting.memo ?? null,
        dimensionMeta: posting.dimensionMeta ?? null,
      })),
    };

    const reversal = await this.createJournalWithRetry(client, reversalInput, 5);

    const updated = await client.ledgerJournal.updateMany({
      where: {
        id: original.id,
        schoolId: original.schoolId,
        status: LedgerJournalStatus.POSTED,
      },
      data: {
        status: LedgerJournalStatus.REVERSED,
        reversalOfJournalId: reversal.id,
      },
    });

    if (updated.count !== 1) {
      throw new ConflictException('Failed to mark original ledger journal as reversed');
    }

    return reversal;
  }

  private async resolveAccountsForLines(client: LedgerDbClient, schoolId: string, lines: LedgerJournalLineInput[]) {
    const resolved = new Map<string, any>();

    for (const line of lines) {
      const account = await this.resolveAccountForLine(client, schoolId, line);
      resolved.set(this.lineAccountKey(line), account);
    }

    return resolved;
  }

  private async resolvePostingPeriod(
    client: LedgerDbClient,
    schoolId: string,
    journalDate: Date,
  ): Promise<string | null> {
    const db = client as LedgerDbClient & {
      schoolSettings?: { findUnique: Function };
      financialPeriods?: { findFirst: Function };
    };
    const settings = await db.schoolSettings?.findUnique({
      where: { schoolId },
      select: { financeMode: true },
    });
    // Period bounds are calendar dates: a journal on the last day of the
    // period (any time of day) belongs to it.
    const day = this.dateOnlyUtc(journalDate);
    const period = await db.financialPeriods?.findFirst({
      where: {
        schoolId,
        startDate: { lte: day },
        endDate: { gte: day },
      },
      orderBy: { startDate: 'desc' },
    });
    if (!period) {
      if (settings?.financeMode === FinanceOperatingMode.FullAccounting) {
        throw new ConflictException('No open financial period covers the accounting date');
      }
      return null;
    }
    if (period.status !== FinancialPeriodStatus.OPEN) {
      throw new ConflictException('Posting into a closed financial period is not allowed');
    }
    return period.id;
  }

  private assertValidDateRange(startDate: Date, endDate: Date): void {
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate > endDate) {
      throw new BadRequestException('Financial period dates are invalid');
    }
  }

  private assertAccountClassification(type: LedgerAccountType, normalBalance: LedgerNormalBalance): void {
    const expected = new Set<LedgerNormalBalance>(
      type === LedgerAccountType.LIABILITY || type === LedgerAccountType.EQUITY || type === LedgerAccountType.REVENUE
        ? [LedgerNormalBalance.CREDIT]
        : [LedgerNormalBalance.DEBIT],
    );
    if (!expected.has(normalBalance)) {
      throw new BadRequestException('Account normal balance does not match its account type');
    }
  }

  private async resolveAccountForLine(
    client: LedgerDbClient,
    schoolId: string,
    line: LedgerJournalLineInput,
  ) {
    if (!line.accountId && !line.accountCode) {
      throw new BadRequestException('Each ledger line requires an accountCode or accountId');
    }

    if (line.amount <= 0) {
      throw new BadRequestException('Ledger line amount must be positive');
    }

    let account: any = null;

    if (line.accountId) {
      account = await client.ledgerAccount.findFirst({
        where: { id: line.accountId, schoolId },
      });
    } else if (line.accountCode) {
      account = await client.ledgerAccount.findFirst({
        where: { schoolId, code: line.accountCode },
      });
    }

    if (!account) {
      throw new NotFoundException('Ledger account not found');
    }

    if (line.accountId && line.accountCode && account.code !== line.accountCode) {
      throw new BadRequestException('Ledger line accountId and accountCode do not match');
    }

    if (!account.isActive) {
      throw new ConflictException(`Ledger account "${account.code}" is inactive`);
    }

    return account;
  }

  private async generateJournalNo(client: LedgerDbClient, schoolId: string, journalDate: Date): Promise<string> {
    const prefix = `JRN-${this.formatJournalDate(journalDate)}-`;
    const latest = await client.ledgerJournal.findFirst({
      where: {
        schoolId,
        journalNo: {
          startsWith: prefix,
        },
      },
      orderBy: {
        journalNo: 'desc',
      },
      select: {
        journalNo: true,
      },
    });

    const nextNumber = latest ? this.extractJournalSequence(latest.journalNo) + 1 : 1;
    return `${prefix}${String(nextNumber).padStart(6, '0')}`;
  }

  private async lockJournalNumberGeneration(client: LedgerDbClient, schoolId: string): Promise<void> {
    if ('$executeRaw' in client && typeof client.$executeRaw === 'function') {
      await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${schoolId}, 0))`;
    }
  }

  private extractJournalSequence(journalNo: string): number {
    const match = journalNo.match(/-(\d{6})$/);
    if (!match) {
      return 0;
    }

    return Number(match[1]);
  }

  private formatJournalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private isJournalNumberConflict(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      return false;
    }

    if (error.code !== 'P2002') {
      return false;
    }

    const target = error.meta?.target;
    const serialized = Array.isArray(target) ? target.join(',') : String(target ?? '');
    return serialized.includes('journalNo') || serialized.includes('uniq_ledger_journals_school_no');
  }

  private validateJournalInput(input: CreateLedgerJournalInput) {
    if (!input.schoolId) {
      throw new BadRequestException('schoolId is required');
    }

    if (!input.journalDate || Number.isNaN(new Date(input.journalDate).getTime())) {
      throw new BadRequestException('journalDate is required');
    }

    if (!input.sourceType?.trim()) {
      throw new BadRequestException('sourceType is required');
    }

    if (!input.sourceEventType?.trim()) {
      throw new BadRequestException('sourceEventType is required');
    }

    if (!Array.isArray(input.lines) || input.lines.length < 2) {
      throw new BadRequestException('Ledger journal requires at least 2 lines');
    }
    for (const line of input.lines) {
      const amount = new Prisma.Decimal(line.amount as never);
      if (!amount.isFinite() || amount.lte(0) || amount.decimalPlaces() > 2 || amount.gt('999999999.99')) {
        throw new BadRequestException('مبلغ بند القيد يجب أن يكون موجبًا بمنزلتين عشريتين كحد أقصى وضمن الحد المسموح');
      }
    }
  }

  private sumDirection(lines: LedgerJournalLineInput[], direction: 'DEBIT' | 'CREDIT'): Prisma.Decimal {
    return lines
      .filter((line) => line.direction === direction)
      .reduce((sum, line) => sum.plus(new Prisma.Decimal(line.amount)), new Prisma.Decimal(0));
  }

  private lineAccountKey(line: LedgerJournalLineInput): string {
    return line.accountId ?? line.accountCode ?? '';
  }

  private reconciliationKey(sourceType: string, sourceId: string, sourceEventType: string): string {
    return `${sourceType}|${sourceId}|${sourceEventType}`;
  }

  private async getMatchingJournalIds(schoolId: string, query: QueryLedgerDto): Promise<string[] | null> {
    const hasJournalFilter = Boolean(query.dateFrom || query.dateTo || query.financialPeriodId || query.sourceType || query.sourceId || query.status);
    if (!hasJournalFilter) {
      return null;
    }

    const journals = await this.prisma.ledgerJournal.findMany({
      where: this.buildJournalWhere(schoolId, query),
      select: { id: true },
    });

    return journals.map((journal) => journal.id);
  }

  private buildJournalWhere(schoolId: string, query: QueryLedgerDto) {
    const where: Record<string, unknown> = { schoolId };

    if (query.dateFrom || query.dateTo) {
      // Date-only bounds are inclusive calendar days: dateTo covers the
      // whole last day, never just its midnight instant.
      const from = query.dateFrom ? this.dateOnlyUtc(new Date(query.dateFrom)) : null;
      const toExclusive = query.dateTo
        ? new Date(this.dateOnlyUtc(new Date(query.dateTo)).getTime() + 86400000)
        : null;
      where.journalDate = {
        ...(from ? { gte: from } : {}),
        ...(toExclusive ? { lt: toExclusive } : {}),
      };
    }

    if (query.sourceType) {
      where.sourceType = query.sourceType;
    }

    if (query.sourceId) {
      where.sourceId = query.sourceId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.financialPeriodId) {
      where.financialPeriodId = query.financialPeriodId;
    }

    if (query.accountId || query.studentId) {
      where.postings = {
        some: {
          schoolId,
          ...(query.accountId ? { accountId: query.accountId } : {}),
          ...(query.studentId ? { studentId: query.studentId } : {}),
        },
      };
    }

    return where;
  }

  private mapAccount(account: any): LedgerAccountEntity {
    return {
      id: account.id,
      schoolId: account.schoolId,
      code: account.code,
      name: account.name,
      nameAr: account.nameAr ?? null,
      type: account.type,
      normalBalance: account.normalBalance,
      parentAccountId: account.parentAccountId ?? null,
      isActive: account.isActive,
      createdBy: account.createdBy ?? null,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    };
  }

  private mapAccountTreeNode(account: any): LedgerAccountTreeEntity {
    return {
      ...this.mapAccount(account),
      children: [],
    };
  }

  private mapJournal(journal: any): LedgerJournalEntity {
    return {
      id: journal.id,
      schoolId: journal.schoolId,
      journalNo: journal.journalNo,
      journalDate: journal.journalDate.toISOString(),
      sourceType: journal.sourceType,
      sourceId: journal.sourceId ?? null,
      sourceEventType: journal.sourceEventType,
      description: journal.description ?? null,
      status: journal.status,
      currency: journal.currency,
      totalDebit: this.toNumber(journal.totalDebit),
      totalCredit: this.toNumber(journal.totalCredit),
      sourceIdempotencyKey: journal.sourceIdempotencyKey ?? null,
      requestHash: journal.requestHash ?? null,
      reversalOfJournalId: journal.reversalOfJournalId ?? null,
      financialPeriodId: journal.financialPeriodId ?? null,
      auditMeta: journal.auditMeta ?? null,
      createdBy: journal.createdBy ?? null,
      createdAt: journal.createdAt.toISOString(),
      updatedAt: journal.updatedAt.toISOString(),
      postingCount: journal._count?.postings ?? 0,
    };
  }

  private mapPosting(posting: any): LedgerPostingEntity {
    return {
      id: posting.id,
      schoolId: posting.schoolId,
      journalId: posting.journalId,
      lineNo: posting.lineNo,
      accountId: posting.accountId,
      direction: posting.direction,
      amount: this.toNumber(posting.amount),
      currency: posting.currency,
      studentId: posting.studentId ?? null,
      invoiceId: posting.invoiceId ?? null,
      paymentId: posting.paymentId ?? null,
      adjustmentId: posting.adjustmentId ?? null,
      reversalId: posting.reversalId ?? null,
      walletId: posting.walletId ?? null,
      cafeteriaOrderId: posting.cafeteriaOrderId ?? null,
      termId: posting.termId ?? null,
      classId: posting.classId ?? null,
      memo: posting.memo ?? null,
      dimensionMeta: posting.dimensionMeta ?? null,
      createdAt: posting.createdAt.toISOString(),
    };
  }

  private mapStatementEntry(posting: any, runningBalance: number): LedgerStatementEntryEntity {
    return {
      postingId: posting.id,
      journalId: posting.journalId,
      journalNo: posting.journal.journalNo,
      journalDate: posting.journal.journalDate.toISOString(),
      sourceType: posting.journal.sourceType,
      sourceId: posting.journal.sourceId ?? null,
      sourceEventType: posting.journal.sourceEventType,
      description: posting.journal.description ?? null,
      status: posting.journal.status,
      accountId: posting.accountId,
      accountCode: posting.account.code,
      accountName: posting.account.name,
      direction: posting.direction,
      amount: this.toNumber(posting.amount),
      currency: posting.currency,
      studentId: posting.studentId ?? null,
      invoiceId: posting.invoiceId ?? null,
      paymentId: posting.paymentId ?? null,
      adjustmentId: posting.adjustmentId ?? null,
      reversalId: posting.reversalId ?? null,
      walletId: posting.walletId ?? null,
      cafeteriaOrderId: posting.cafeteriaOrderId ?? null,
      termId: posting.termId ?? null,
      classId: posting.classId ?? null,
      memo: posting.memo ?? null,
      createdAt: posting.createdAt.toISOString(),
      runningBalance,
    };
  }

  private toNumber(value: PrismaDecimalLike): number {
    if (value === null || value === undefined) {
      return 0;
    }

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      return Number(value);
    }

    return value.toNumber();
  }

  private resolveBackfillPaymentDebitAccountCode(method: string): string | null {
    const normalized = (method || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized === 'cash') return '1100';
    if (normalized === 'banktransfer' || normalized === 'bank transfer') return '1200';
    if (normalized === 'card' || normalized === 'online') return '1300';
    return null;
  }

  private inferBackfillPaymentEventType(payment: { auditMeta: Prisma.JsonValue | null }): 'RECEIVED' | 'CONFIRMED' {
    const action =
      payment.auditMeta &&
      typeof payment.auditMeta === 'object' &&
      !Array.isArray(payment.auditMeta) &&
      'action' in payment.auditMeta
        ? String((payment.auditMeta as Record<string, unknown>).action ?? '')
        : '';

    if (action === 'AUDIENCE_PAYMENT_CONFIRMED') {
      return 'CONFIRMED';
    }

    return 'RECEIVED';
  }

  private startOfDayLocal(date: Date): Date {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  private endOfDayLocal(date: Date): Date {
    const result = new Date(date);
    result.setHours(23, 59, 59, 999);
    return result;
  }
}
