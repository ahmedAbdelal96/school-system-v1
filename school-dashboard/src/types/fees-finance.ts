export type FeeStructureScope = 'School' | 'Grade' | 'Class';
export type FeeInvoiceStatus = 'Open' | 'Partial' | 'Paid' | 'Overdue';
export type FeeAdjustmentType = 'Credit' | 'Debit';
export type FeePaymentPolicyStatus = 'Draft' | 'Active' | 'Archived';

export interface CreateFeeStructureDto {
  academicYearId?: string;
  gradeLevelId?: string;
  classId?: string;
  scope: FeeStructureScope;
  feeType: string;
  title: string;
  titleAr?: string;
  amount: number;
  currency?: string;
  installments?: number;
}

export interface QueryFeeStructuresDto {
  search?: string;
  academicYearId?: string;
  gradeLevelId?: string;
  classId?: string;
  scope?: FeeStructureScope;
  feeType?: string;
  page?: number;
  limit?: number;
}

export interface GenerateInvoicesDto {
  structureId?: string;
  academicYearId?: string;
  paymentOptionId?: string;
  gradeLevelId?: string;
  classId?: string;
  studentIds?: string[];
  termIds?: string[];
  issueDate?: string;
  dueDate?: string;
  applySiblingDiscounts?: boolean;
}

export interface FeePaymentOptionInstallment {
  sequenceNo: number;
  dueDate: string;
}

export interface FeePaymentOption {
  id?: string;
  code: string;
  name: string;
  nameAr?: string | null;
  isFullPayment: boolean;
  installmentCount: number;
  isEnabled?: boolean;
  installments: FeePaymentOptionInstallment[];
}

export interface FeePaymentPolicy {
  id: string;
  schoolId: string;
  academicYearId: string;
  scope: FeeStructureScope;
  scopeKey: string;
  version: number;
  name: string;
  nameAr?: string | null;
  status: FeePaymentPolicyStatus;
  gradeLevelId?: string | null;
  classId?: string | null;
  options: FeePaymentOption[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FeePaymentOptionInput {
  code: string;
  name: string;
  nameAr?: string;
  isFullPayment: boolean;
  installmentCount: number;
  isEnabled?: boolean;
  installments?: FeePaymentOptionInstallment[];
}

export interface CreateFeePaymentPolicyDto {
  academicYearId: string;
  scope: FeeStructureScope;
  gradeLevelId?: string;
  classId?: string;
  name: string;
  nameAr?: string;
  options: FeePaymentOptionInput[];
}

export interface QueryFeePaymentPoliciesDto {
  academicYearId?: string;
  status?: FeePaymentPolicyStatus;
  scope?: FeeStructureScope;
}

export interface QueryFeeInvoicesDto {
  search?: string;
  studentId?: string;
  academicYearId?: string;
  status?: FeeInvoiceStatus;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface PaymentAllocationDto {
  installmentId: string;
  amount: number;
}

export interface PostPaymentDto {
  invoiceId: string;
  studentId: string;
  amount: number;
  method: 'Cash' | 'Card' | 'Online' | 'BankTransfer';
  idempotencyKey: string;
  referenceNo?: string;
  note?: string;
  allocations?: PaymentAllocationDto[];
}

export interface CreateAdjustmentDto {
  invoiceId: string;
  studentId: string;
  type: FeeAdjustmentType;
  amount: number;
  reason: string;
  effectiveDate?: string;
}

export interface QueryStudentLedgerDto {
  academicYearId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface InvoiceActionDto {
  reason?: string;
}

export interface WaiveInvoiceBalanceDto {
  amount: number;
  reason: string;
}

export interface RegenerateInstallmentsDto {
  invoiceId: string;
  installmentsCount: number;
  firstDueDate?: string;
  intervalDays?: number;
  reason?: string;
}

export interface MoveInstallmentDueDateDto {
  dueDate: string;
  reason: string;
}

export interface SplitInstallmentDto {
  amount: number;
  secondDueDate?: string;
  reason: string;
}

export interface MergeInstallmentsDto {
  invoiceId: string;
  installmentIds: string[];
  mergedDueDate?: string;
  reason: string;
}

export interface QueryReminderCandidatesDto {
  daysOverdueMin?: number;
  page?: number;
  limit?: number;
}

export interface QueryDayCloseDto {
  date: string;
  cashierUserId?: string;
}

export interface ReversePaymentDto {
  amount: number;
  reason: string;
  idempotencyKey: string;
}

export interface ReallocatePaymentDto {
  allocations: PaymentAllocationDto[];
  reason: string;
}

export interface CloseDayDto {
  date: string;
  cashierUserId?: string;
}

export interface QueryFinanceExceptionsDto {
  page?: number;
  limit?: number;
}

export interface FeeInstallment {
  id: string;
  sequenceNo: number;
  amount: number;
  paidAmount: number;
  balance: number;
  dueDate: string;
  status: string;
}

export interface FeeInvoice {
  id: string;
  invoiceNumber: string;
  title?: string;
  structureId?: string | null;
  academicYearId?: string | null;
  termName?: string | null;
  termNameAr?: string | null;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: FeeInvoiceStatus;
  issueDate: string;
  dueDate: string;
  paymentPolicyId?: string | null;
  paymentOptionId?: string | null;
  paymentPlan?: Record<string, unknown> | null;
  currency?: string;
  lifecycle?: {
    isLocked: boolean;
    lockedAt?: string | null;
    isVoided: boolean;
    voidedAt?: string | null;
    voidReason?: string | null;
  };
  installments: FeeInstallment[];
  payments?: Array<{
    id: string;
    amount: number;
    reversedAmount?: number;
    paymentDate: string;
    method: string;
    receiptNumber: string;
    allocations?: Array<{ installmentId: string; amount: number }>;
  }>;
}

export interface FeeTypeOption {
  feeType: string;
  structuresCount: number;
}

export interface GenerateInvoicesPreview {
  structureId: string;
  structureTitle: string;
  feeType: string;
  academicYearId: string;
  currency: string;
  studentCount: number;
  termCount: number;
  invoiceCount: number;
  existingCount: number;
  newCount: number;
  amountPerInvoice: number;
  grossTotal: number;
  siblingDiscountTotal: number;
  netTotal: number;
  canGenerate: boolean;
  blockedReason: string | null;
}

export interface FeeReceipt {
  paymentId: string;
  schoolName?: string | null;
  schoolNameEn?: string | null;
  schoolLogo?: string | null;
  schoolPhone?: string | null;
  schoolAddress?: string | null;
  studentCode?: string | null;
  studentNameAr?: string | null;
  invoiceTitle?: string;
  invoiceTotalAmount?: number;
  invoicePaidAmount?: number;
  invoiceBalanceAfter?: number;
  balanceAfterLabelAr?: string;
  invoiceBalanceNow?: number;
  invoiceBalanceNowLabelAr?: string;
  reversedAmount?: number;
  netAmount?: number;
  reversalStatus?: 'NONE' | 'PARTIALLY_REVERSED' | 'FULLY_REVERSED';
  reversalStatusAr?: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  paymentDate: string;
  amount: number;
  currency?: string;
  method: string;
  referenceNo?: string;
  note?: string;
  allocations: Array<{
    installmentId: string;
    sequenceNo: number;
    amount: number;
  }>;
}

export interface ReminderCandidate {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  dueDate: string;
  balanceAmount: number;
  daysOverdue: number;
  status: string;
}

export interface DayCloseSummary {
  date: string;
  cashierUserId?: string | null;
  paymentsCount: number;
  paymentsTotal: number;
  reversalsCount?: number;
  reversalsTotal?: number;
  adjustmentsCount: number;
  creditAdjustmentsTotal: number;
  debitAdjustmentsTotal: number;
  netMovement: number;
  expectedCashTotal?: number;
  byMethod: Array<{ method: string; count: number; total: number; reversedTotal?: number }>;
}

export interface FinanceExceptionRow {
  type: string;
  severity: 'Low' | 'Medium' | 'High' | string;
  referenceId: string;
  invoiceId?: string;
  studentId?: string;
  createdAt: string;
  message: string;
  meta?: Record<string, unknown>;
}

export interface InvoiceTimelineEvent {
  eventType: string;
  eventDate: string;
  amount: number;
  reference: string;
  details: Record<string, unknown>;
}

export interface InvoiceTimelineResponse {
  invoiceId: string;
  invoiceNumber: string;
  status: FeeInvoiceStatus | string;
  timeline: InvoiceTimelineEvent[];
}

export interface StudentLedgerEntry {
  id: string;
  date: string;
  entryType: 'INVOICE' | 'INSTALLMENT' | 'PAYMENT' | 'ADJUSTMENT' | 'REVERSAL';
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  balanceAfter: number;
  reference: string;
  note: string;
}

export interface PaginatedData<T> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: T[];
}

export interface StudentLedgerResponse extends PaginatedData<StudentLedgerEntry> {
  balance: number;
  totalInvoiced: number;
  totalPaid: number;
  currency?: string;
}

export type SiblingRankingBasis = 'AGE' | 'ADMISSION_DATE';

export interface SiblingDiscountTier {
  rank: number;
  discountPercent: number;
  maxDiscountAmount?: number;
}

export interface SiblingPolicyConfig {
  enabled: boolean;
  rankingBasis: SiblingRankingBasis;
  applicableFeeTypes: string[];
  tiers: SiblingDiscountTier[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface UpdateSiblingPolicyDto {
  enabled?: boolean;
  rankingBasis?: SiblingRankingBasis;
  applicableFeeTypes?: string[];
  tiers?: SiblingDiscountTier[];
}

export interface PreviewSiblingDiscountsDto {
  structureId?: string;
  academicYearId?: string;
  gradeLevelId?: string;
  classId?: string;
  studentIds?: string[];
}

export interface StudentSiblingEvaluation {
  studentId: string;
  studentCode?: string;
  studentName?: string;
  studentNameAr?: string | null;
  familyParentId?: string;
  parentName?: string;
  siblingCount: number;
  siblingRank: number;
  rankingBasis: SiblingRankingBasis;
  isEligible: boolean;
  feeType: string;
  grossAmount: number;
  discountPercent: number;
  discountAmount: number;
  netAmount: number;
  siblingStudentIds: string[];
  ineligibilityReason?: string;
}

export interface SiblingDiscountPreviewResponse {
  policy: SiblingPolicyConfig;
  totalStudents: number;
  eligibleFamiliesCount: number;
  totalGrossAmount: number;
  totalDiscountAmount: number;
  totalNetAmount: number;
  students: StudentSiblingEvaluation[];
  families: Array<{
    parentId: string;
    parentName?: string;
    childrenCount: number;
    totalGross: number;
    totalDiscount: number;
    totalNet: number;
    students: StudentSiblingEvaluation[];
  }>;
}
