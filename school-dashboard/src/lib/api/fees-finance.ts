import httpClient from './http-client';
import type {
  CloseDayDto,
  CreateAdjustmentDto,
  CreateFeeStructureDto,
  CreateFeePaymentPolicyDto,
  FeePaymentPolicy,
  DayCloseSummary,
  FeeInvoice,
  FinanceExceptionRow,
  FeeReceipt,
  GenerateInvoicesDto,
  GenerateInvoicesPreview,
  FeeTypeOption,
  InvoiceTimelineResponse,
  InvoiceActionDto,
  MergeInstallmentsDto,
  MoveInstallmentDueDateDto,
  PaginatedData,
  PostPaymentDto,
  QueryDayCloseDto,
  QueryFeeInvoicesDto,
  QueryFeeStructuresDto,
  QueryFeePaymentPoliciesDto,
  QueryFinanceExceptionsDto,
  QueryReminderCandidatesDto,
  QueryStudentLedgerDto,
  ReallocatePaymentDto,
  RegenerateInstallmentsDto,
  ReminderCandidate,
  ReversePaymentDto,
  SplitInstallmentDto,
  StudentLedgerResponse,
  WaiveInvoiceBalanceDto,
  PreviewSiblingDiscountsDto,
  SiblingDiscountPreviewResponse,
} from '@/types/fees-finance';

const BASE_URL = '/fees-finance';

export interface PaymentChannelStatus {
  id: string;
  labelAr: string;
  hintAr: string;
  gateway: string;
  enabled: boolean;
  configured: boolean;
  missingEnvKeys: string[];
  available: boolean;
}

export interface PaymentChannelsResponse {
  countryCode: string | null;
  currency: string | null;
  channels: PaymentChannelStatus[];
  anyAvailable: boolean;
}

export interface CollectionOverview {
  today: { count: number; total: number; byChannel: { channel: string; method: string; count: number; total: number }[] };
  month: { count: number; total: number; byChannel: { channel: string; method: string; count: number; total: number }[] };
  overdue: { invoices: number; total: number };
  paymentLinksThisMonth: { created: number; open: number; paid: number; opened: null };
}

export const feesFinanceApi = {
  getPaymentChannels: () =>
    httpClient.get<PaymentChannelsResponse>(`${BASE_URL}/payment-channels`),
  updatePaymentChannels: (enabledChannels: string[]) =>
    httpClient.patch<PaymentChannelsResponse>(`${BASE_URL}/payment-channels`, { enabledChannels }),
  createCheckoutSession: (payload: {
    studentId: string; invoiceIds: string[]; amount: number;
    currency?: string; channel?: string; idempotencyKey?: string;
  }) => httpClient.post(`${BASE_URL}/checkout-session`, payload),
  getCollectionOverview: () =>
    httpClient.get<CollectionOverview>(`${BASE_URL}/collection-overview`),
  createStructure: (payload: CreateFeeStructureDto) =>
    httpClient.post(`${BASE_URL}/structures`, payload),

  listStructures: (params: QueryFeeStructuresDto) =>
    httpClient.get<PaginatedData<any>>(`${BASE_URL}/structures`, { params }),

  listPaymentPlans: (params?: QueryFeePaymentPoliciesDto) =>
    httpClient.get<FeePaymentPolicy[]>(`${BASE_URL}/payment-plans`, { params }),

  createPaymentPlan: (payload: CreateFeePaymentPolicyDto) =>
    httpClient.post<FeePaymentPolicy>(`${BASE_URL}/payment-plans`, payload),

  activatePaymentPlan: (id: string) =>
    httpClient.post<FeePaymentPolicy>(`${BASE_URL}/payment-plans/${id}/activate`),

  archivePaymentPlan: (id: string) =>
    httpClient.post<FeePaymentPolicy>(`${BASE_URL}/payment-plans/${id}/archive`),

  deactivateStructure: (id: string) => httpClient.delete(`${BASE_URL}/structures/${id}`),

  generateInvoices: (payload: GenerateInvoicesDto) =>
    httpClient.post(`${BASE_URL}/invoices/generate`, payload),

  previewGenerateInvoices: (payload: GenerateInvoicesDto) =>
    httpClient.post<GenerateInvoicesPreview>(`${BASE_URL}/invoices/generate/preview`, payload),

  listFeeTypes: () => httpClient.get<FeeTypeOption[]>(`${BASE_URL}/structures/fee-types`),

  listInvoices: (params: QueryFeeInvoicesDto) =>
    httpClient.get<PaginatedData<FeeInvoice>>(`${BASE_URL}/invoices`, { params }),

  getInvoice: (id: string) => httpClient.get<FeeInvoice>(`${BASE_URL}/invoices/${id}`),

  lockInvoice: (id: string, payload: InvoiceActionDto) =>
    httpClient.post(`${BASE_URL}/invoices/${id}/lock`, payload),

  unlockInvoice: (id: string, payload: InvoiceActionDto) =>
    httpClient.post(`${BASE_URL}/invoices/${id}/unlock`, payload),

  cancelInvoice: (id: string, payload: InvoiceActionDto) =>
    httpClient.post(`${BASE_URL}/invoices/${id}/cancel`, payload),

  reopenInvoice: (id: string, payload: InvoiceActionDto) =>
    httpClient.post(`${BASE_URL}/invoices/${id}/reopen`, payload),

  waiveInvoiceBalance: (id: string, payload: WaiveInvoiceBalanceDto) =>
    httpClient.post(`${BASE_URL}/invoices/${id}/waive`, payload),

  regenerateInstallments: (payload: RegenerateInstallmentsDto) =>
    httpClient.post(`${BASE_URL}/installments/regenerate`, payload),

  moveInstallmentDueDate: (id: string, payload: MoveInstallmentDueDateDto) =>
    httpClient.post(`${BASE_URL}/installments/${id}/move-due-date`, payload),

  splitInstallment: (id: string, payload: SplitInstallmentDto) =>
    httpClient.post(`${BASE_URL}/installments/${id}/split`, payload),

  mergeInstallments: (payload: MergeInstallmentsDto) =>
    httpClient.post(`${BASE_URL}/installments/merge`, payload),

  postPayment: (payload: PostPaymentDto) => httpClient.post(`${BASE_URL}/payments`, payload),

  getReceipt: (id: string) => httpClient.get<FeeReceipt>(`${BASE_URL}/payments/${id}/receipt`),

  reversePayment: (id: string, payload: ReversePaymentDto) =>
    httpClient.post(`${BASE_URL}/payments/${id}/reverse`, payload),

  reallocatePayment: (id: string, payload: ReallocatePaymentDto) =>
    httpClient.post(`${BASE_URL}/payments/${id}/reallocate`, payload),

  createAdjustment: (payload: CreateAdjustmentDto) =>
    httpClient.post(`${BASE_URL}/adjustments`, payload),

  recalculateOverdue: (referenceDate?: string) =>
    httpClient.post(`${BASE_URL}/operations/recalculate-overdue`,
      referenceDate ? { referenceDate } : {}),

  getReminderCandidates: (params: QueryReminderCandidatesDto) =>
    httpClient.get<PaginatedData<ReminderCandidate>>(`${BASE_URL}/operations/reminder-candidates`, { params }),

  getDayCloseSummary: (params: QueryDayCloseDto) =>
    httpClient.get<DayCloseSummary>(`${BASE_URL}/operations/day-close`, { params }),

  closeDay: (payload: CloseDayDto) =>
    httpClient.post(`${BASE_URL}/operations/day-close/close`, payload),

  getExceptions: (params: QueryFinanceExceptionsDto) =>
    httpClient.get<PaginatedData<FinanceExceptionRow>>(`${BASE_URL}/operations/exceptions`, { params }),

  getInvoiceTimeline: (invoiceId: string) =>
    httpClient.get<InvoiceTimelineResponse>(`${BASE_URL}/invoices/${invoiceId}/timeline`),

  getStudentLedger: (studentId: string, params: QueryStudentLedgerDto) =>
    httpClient.get<StudentLedgerResponse>(`${BASE_URL}/ledger/${studentId}`, { params }),

  getSiblingPolicy: () =>
    httpClient.get<any>(`${BASE_URL}/sibling-policy`),

  updateSiblingPolicy: (payload: any) =>
    httpClient.put<any>(`${BASE_URL}/sibling-policy`, payload),

  previewSiblingDiscounts: (payload: PreviewSiblingDiscountsDto) =>
    httpClient.post<SiblingDiscountPreviewResponse>(`${BASE_URL}/sibling-policy/preview`, payload),
};
