import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { feesFinanceApi } from '../fees-finance';
import type {
  CloseDayDto,
  CreateAdjustmentDto,
  CreateFeeStructureDto,
  CreateFeePaymentPolicyDto,
  GenerateInvoicesDto,
  InvoiceActionDto,
  MergeInstallmentsDto,
  MoveInstallmentDueDateDto,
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
  ReversePaymentDto,
  SplitInstallmentDto,
  WaiveInvoiceBalanceDto,
  PreviewSiblingDiscountsDto,
} from '@/types/fees-finance';

export const feesFinanceKeys = {
  all: ['fees-finance'] as const,
  structures: (filters: QueryFeeStructuresDto) => [...feesFinanceKeys.all, 'structures', filters] as const,
  invoices: (filters: QueryFeeInvoicesDto) => [...feesFinanceKeys.all, 'invoices', filters] as const,
  invoice: (id: string) => [...feesFinanceKeys.all, 'invoice', id] as const,
  ledger: (studentId: string, filters: QueryStudentLedgerDto) => [...feesFinanceKeys.all, 'ledger', studentId, filters] as const,
  reminders: (filters: QueryReminderCandidatesDto) => [...feesFinanceKeys.all, 'reminders', filters] as const,
  dayClose: (filters: QueryDayCloseDto) => [...feesFinanceKeys.all, 'day-close', filters] as const,
  exceptions: (filters: QueryFinanceExceptionsDto) => [...feesFinanceKeys.all, 'exceptions', filters] as const,
  timeline: (invoiceId: string) => [...feesFinanceKeys.all, 'timeline', invoiceId] as const,
  siblingPolicy: () => [...feesFinanceKeys.all, 'sibling-policy'] as const,
  paymentPlans: (filters?: QueryFeePaymentPoliciesDto) => [...feesFinanceKeys.all, 'payment-plans', filters] as const,
  feeTypes: () => [...feesFinanceKeys.all, 'fee-types'] as const,
};

export function useFeeStructures(filters: QueryFeeStructuresDto) {
  return useQuery({
    queryKey: feesFinanceKeys.structures(filters),
    queryFn: () => feesFinanceApi.listStructures(filters).then((res) => res.data),
  });
}

export function useFeePaymentPlans(filters?: QueryFeePaymentPoliciesDto) {
  return useQuery({
    queryKey: feesFinanceKeys.paymentPlans(filters),
    queryFn: () => feesFinanceApi.listPaymentPlans(filters).then((res) => res.data),
  });
}

export function useCreateFeePaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateFeePaymentPolicyDto) => feesFinanceApi.createPaymentPlan(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useActivateFeePaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => feesFinanceApi.activatePaymentPlan(id),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useArchiveFeePaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => feesFinanceApi.archivePaymentPlan(id),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useFeeInvoices(filters: QueryFeeInvoicesDto) {
  return useQuery({
    queryKey: feesFinanceKeys.invoices(filters),
    queryFn: () => feesFinanceApi.listInvoices(filters).then((res) => res.data),
  });
}

export function useFeeInvoice(invoiceId?: string) {
  return useQuery({
    queryKey: feesFinanceKeys.invoice(invoiceId || ''),
    queryFn: () => feesFinanceApi.getInvoice(invoiceId as string).then((res) => res.data),
    enabled: Boolean(invoiceId),
  });
}

export function useStudentLedger(studentId?: string, filters: QueryStudentLedgerDto = {}) {
  return useQuery({
    queryKey: feesFinanceKeys.ledger(studentId || '', filters),
    queryFn: () => feesFinanceApi.getStudentLedger(studentId as string, filters).then((res) => res.data),
    enabled: Boolean(studentId),
  });
}

export function useReminderCandidates(filters: QueryReminderCandidatesDto) {
  return useQuery({
    queryKey: feesFinanceKeys.reminders(filters),
    queryFn: () => feesFinanceApi.getReminderCandidates(filters).then((res) => res.data),
  });
}

export function useDayCloseSummary(filters: QueryDayCloseDto, enabled = true) {
  return useQuery({
    queryKey: feesFinanceKeys.dayClose(filters),
    queryFn: () => feesFinanceApi.getDayCloseSummary(filters).then((res) => res.data),
    enabled,
  });
}

export function useFinanceExceptions(filters: QueryFinanceExceptionsDto) {
  return useQuery({
    queryKey: feesFinanceKeys.exceptions(filters),
    queryFn: () => feesFinanceApi.getExceptions(filters).then((res) => res.data),
  });
}

export function useInvoiceTimeline(invoiceId?: string) {
  return useQuery({
    queryKey: feesFinanceKeys.timeline(invoiceId || ''),
    queryFn: () => feesFinanceApi.getInvoiceTimeline(invoiceId as string).then((res) => res.data),
    enabled: Boolean(invoiceId),
  });
}

function invalidateAll(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: feesFinanceKeys.all });
}

export function useCreateFeeStructure() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateFeeStructureDto) => feesFinanceApi.createStructure(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useGenerateInvoices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GenerateInvoicesDto) => feesFinanceApi.generateInvoices(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function usePostPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PostPaymentDto) => feesFinanceApi.postPayment(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCreateAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAdjustmentDto) => feesFinanceApi.createAdjustment(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useLockInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: InvoiceActionDto }) => feesFinanceApi.lockInvoice(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useUnlockInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: InvoiceActionDto }) => feesFinanceApi.unlockInvoice(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCancelInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: InvoiceActionDto }) => feesFinanceApi.cancelInvoice(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useReopenInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: InvoiceActionDto }) => feesFinanceApi.reopenInvoice(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useWaiveInvoiceBalance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: WaiveInvoiceBalanceDto }) => feesFinanceApi.waiveInvoiceBalance(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useRegenerateInstallments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegenerateInstallmentsDto) => feesFinanceApi.regenerateInstallments(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useMoveInstallmentDueDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: MoveInstallmentDueDateDto }) => feesFinanceApi.moveInstallmentDueDate(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useSplitInstallment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SplitInstallmentDto }) => feesFinanceApi.splitInstallment(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useMergeInstallments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MergeInstallmentsDto) => feesFinanceApi.mergeInstallments(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useRecalculateOverdue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (referenceDate?: string) => feesFinanceApi.recalculateOverdue(referenceDate),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCloseDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CloseDayDto) => feesFinanceApi.closeDay(payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useReversePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReversePaymentDto }) =>
      feesFinanceApi.reversePayment(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useReallocatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReallocatePaymentDto }) =>
      feesFinanceApi.reallocatePayment(id, payload),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useSiblingPolicy() {
  return useQuery({
    queryKey: feesFinanceKeys.siblingPolicy(),
    queryFn: () => feesFinanceApi.getSiblingPolicy().then((res) => res.data),
  });
}

export function useUpdateSiblingPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: any) => feesFinanceApi.updateSiblingPolicy(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: feesFinanceKeys.siblingPolicy() });
      invalidateAll(queryClient);
    },
  });
}

export function usePreviewSiblingDiscounts() {
  return useMutation({
    mutationFn: (payload: PreviewSiblingDiscountsDto) => feesFinanceApi.previewSiblingDiscounts(payload).then((res) => res.data),
  });
}

export function useFeeTypes() {
  return useQuery({
    queryKey: feesFinanceKeys.feeTypes(),
    queryFn: () => feesFinanceApi.listFeeTypes().then((res) => res.data),
  });
}
