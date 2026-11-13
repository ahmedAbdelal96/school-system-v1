import { useQuery } from '@tanstack/react-query';
import { studentsApi } from '../students';
import type {
  FinanceListQuery,
  PaginatedAudienceResponse,
  StudentSelfListResponse,
} from '@/types/finance-surfaces';

function toPaginatedResponse<T>(response: StudentSelfListResponse<T>): PaginatedAudienceResponse<T> {
  return {
    page: response.meta.page,
    limit: response.meta.limit,
    total: response.meta.total,
    totalPages: response.meta.totalPages,
    data: response.data,
  };
}

export const studentFinanceKeys = {
  all: ['student-finance'] as const,
  summary: () => [...studentFinanceKeys.all, 'summary'] as const,
  invoices: (params?: FinanceListQuery) => [...studentFinanceKeys.all, 'invoices', params] as const,
  invoice: (invoiceId: string) => [...studentFinanceKeys.all, 'invoice', invoiceId] as const,
  installments: (params?: FinanceListQuery) => [...studentFinanceKeys.all, 'installments', params] as const,
  payments: (params?: FinanceListQuery) => [...studentFinanceKeys.all, 'payments', params] as const,
  ledger: (params?: FinanceListQuery) => [...studentFinanceKeys.all, 'ledger', params] as const,
};

export function useStudentFinanceSummary() {
  return useQuery({
    queryKey: studentFinanceKeys.summary(),
    queryFn: async () => {
      const response = await studentsApi.getMyFinanceSummary();
      return response.data.data;
    },
  });
}

export function useStudentFinanceInvoices(params?: FinanceListQuery) {
  return useQuery({
    queryKey: studentFinanceKeys.invoices(params),
    queryFn: async () => {
      const response = await studentsApi.getMyFinanceInvoices(params);
      return toPaginatedResponse(response.data);
    },
  });
}

export function useStudentFinanceInvoiceDetails(invoiceId?: string) {
  return useQuery({
    queryKey: studentFinanceKeys.invoice(invoiceId || ''),
    queryFn: async () => {
      const response = await studentsApi.getMyFinanceInvoiceDetails(invoiceId as string);
      return response.data.data;
    },
    enabled: Boolean(invoiceId),
  });
}

export function useStudentFinanceInstallments(params?: FinanceListQuery) {
  return useQuery({
    queryKey: studentFinanceKeys.installments(params),
    queryFn: async () => {
      const response = await studentsApi.getMyFinanceInstallments(params);
      return toPaginatedResponse(response.data);
    },
  });
}

export function useStudentFinancePayments(params?: FinanceListQuery) {
  return useQuery({
    queryKey: studentFinanceKeys.payments(params),
    queryFn: async () => {
      const response = await studentsApi.getMyFinancePayments(params);
      return toPaginatedResponse(response.data);
    },
  });
}

export function useStudentFinanceLedger(params?: FinanceListQuery) {
  return useQuery({
    queryKey: studentFinanceKeys.ledger(params),
    queryFn: async () => {
      const response = await studentsApi.getMyFinanceLedger(params);
      const paginated = toPaginatedResponse(response.data);
      return { ...paginated, balance: response.data.balance ?? 0 };
    },
  });
}
