export interface FinanceSummary {
  invoicesCount: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  installmentsCount: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  installmentsBalanceAmount: number;
}

export interface ParentChildrenFinanceOverview {
  totalChildren: number;
  children: Array<{
    studentId: string;
    studentName: string;
    studentNameAr?: string | null;
    studentCode?: string | null;
    invoicesCount: number;
    overdueCount: number;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
  }>;
}

export interface FinanceListQuery {
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
}

export interface AudienceInvoiceItem {
  id: string;
  invoiceNumber: string;
  status: string;
  termId?: string | null;
  termName?: string | null;
  termNameAr?: string | null;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  overdue: boolean;
}

export interface AudienceInvoiceDetails extends AudienceInvoiceItem {
  installments: Array<{
    id: string;
    sequenceNo: number;
    status: string;
    dueDate: string;
    amount: number;
    paidAmount: number;
    balance: number;
    overdue: boolean;
  }>;
}

export interface AudienceInstallmentItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  sequenceNo: number;
  status: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  balance: number;
  overdue: boolean;
}

export interface AudiencePaymentItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  paymentDate: string;
  method: string;
  receiptNumber: string;
  amount: number;
  reversedAmount: number;
  activeAmount: number;
  note?: string | null;
}

export interface PaginatedAudienceResponse<T> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: T[];
}

export interface StudentSelfMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StudentSelfResponse<T> {
  data: T;
}

export interface StudentSelfListResponse<T> {
  data: T[];
  meta: StudentSelfMeta;
  balance?: number;
}

export interface LedgerEntry {
  id: string;
  date: string;
  entryType: 'INVOICE' | 'PAYMENT' | 'ADJUSTMENT' | 'REVERSAL';
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  balanceAfter: number;
  reference: string;
  note: string;
}

export interface LedgerResponse extends PaginatedAudienceResponse<LedgerEntry> {
  balance: number;
}

export type AudiencePaymentMethod = 'Online' | 'Cash';
export type AudiencePaymentIntentStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'EXPIRED';

export interface AudiencePaymentIntentAllocation {
  invoiceId?: string;
  installmentId?: string;
  amount: number;
}

export interface AudiencePaymentIntent {
  id: string;
  schoolId: string;
  studentId: string;
  invoiceId: string;
  invoiceIds?: string[];
  amount: number;
  method: AudiencePaymentMethod;
  status: AudiencePaymentIntentStatus;
  allocationPlan: AudiencePaymentIntentAllocation[];
  note?: string | null;
  providerReference?: string | null;
  createIdempotencyKey: string;
  confirmIdempotencyKey?: string | null;
  confirmedPaymentId?: string | null;
  confirmedPaymentIds?: string[];
  confirmedAt?: string | null;
  expiresAt?: string | null;
  failedReason?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CreateAudiencePaymentIntentPayload {
  studentId?: string;
  invoiceId?: string;
  invoiceIds?: string[];
  installmentIds?: string[];
  amount: number;
  method: AudiencePaymentMethod;
  idempotencyKey: string;
  note?: string;
}

export interface ConfirmAudiencePaymentIntentPayload {
  idempotencyKey: string;
  providerReference?: string;
  note?: string;
}

export interface CreateDigitalCheckoutSessionPayload {
  studentId: string;
  invoiceIds: string[];
  amount: number;
  currency?: string;
  method?: string;
  channel?: string;
  idempotencyKey?: string;
  returnUrl?: string;
}

export interface DigitalCheckoutSessionResponse {
  intentId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  status: string;
  expiresAt: string;
  providerReference?: string;
}

export interface DigitalCheckoutReceipt {
  receiptNumber: string;
  paymentDate: string;
  amount: number;
  currency: string;
  method: string;
}

export interface DigitalCheckoutSessionStatusResponse {
  intentId: string;
  studentId: string;
  amount: number;
  status: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'EXPIRED';
  expiresAt: string;
  confirmedAt?: string | null;
  receipt?: DigitalCheckoutReceipt | null;
}

