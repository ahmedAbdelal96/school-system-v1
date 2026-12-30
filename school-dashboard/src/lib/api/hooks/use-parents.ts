/**
 * Parent Hooks
 * React Query hooks for fetching parent dashboard data
 */

import { useMutation, useQuery } from '@tanstack/react-query';
import { parentsApi } from '../parents';
import { fetchAllPages } from '../fetch-all-pages';
import { AttendanceLocationType } from '@/types/school';
import type { CreateDigitalCheckoutSessionPayload } from '@/types/finance-surfaces';

// Query Keys
export const parentKeys = {
  all: ['parents'] as const,
  // Overview
  childrenOverview: () => [...parentKeys.all, 'children-overview'] as const,
  childOverview: (id: string) => [...parentKeys.all, 'child', id, 'overview'] as const,
  // Grades
  childGrades: (id: string, params?: any) => [...parentKeys.all, 'child', id, 'grades', params] as const,
  childGradesSummary: (id: string, academicYearId?: string, termId?: string) => 
    [...parentKeys.all, 'child', id, 'grades-summary', academicYearId, termId] as const,
  childClassRanking: (id: string, academicYearId?: string, termId?: string) =>
    [...parentKeys.all, 'child', id, 'class-ranking', academicYearId, termId] as const,
  // Attendance
  childAttendance: (id: string, params?: any) => 
    [...parentKeys.all, 'child', id, 'attendance', params] as const,
  childMonthlyAttendance: (id: string, year?: number) =>
    [...parentKeys.all, 'child', id, 'monthly-attendance', year] as const,
  childBusAttendance: (id: string, params?: any) =>
    [...parentKeys.all, 'child', id, 'bus-attendance', params] as const,
  childrenFinanceOverview: () => [...parentKeys.all, 'children-finance-overview'] as const,
  childFinanceSummary: (id: string) => [...parentKeys.all, 'child', id, 'finance-summary'] as const,
  childFinanceInvoices: (id: string, params?: any) => [...parentKeys.all, 'child', id, 'finance-invoices', params] as const,
  childFinanceInvoiceDetails: (id: string, invoiceId: string) => [...parentKeys.all, 'child', id, 'finance-invoice', invoiceId] as const,
  childFinanceInstallments: (id: string, params?: any) => [...parentKeys.all, 'child', id, 'finance-installments', params] as const,
  childFinancePayments: (id: string, params?: any) => [...parentKeys.all, 'child', id, 'finance-payments', params] as const,
  childFinanceLedger: (id: string, params?: any) => [...parentKeys.all, 'child', id, 'finance-ledger', params] as const,
  digitalCheckoutSession: (intentId: string) => [...parentKeys.all, 'digital-checkout-session', intentId] as const,
};

// ============================================
// OVERVIEW HOOKS
// ============================================

/**
 * Hook to get overview of all children
 */
export function useChildrenOverview(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: parentKeys.childrenOverview(),
    queryFn: async () => {
      const response = await parentsApi.getChildrenOverview();
      return response.data;
    },
    enabled: options?.enabled ?? true,
  });
}

// Backward-compatible alias used in legacy parent context.
export function useMyChildren() {
  return useChildrenOverview();
}

/**
 * Hook to get specific child overview
 */
export function useChildOverview(studentId: string) {
  return useQuery({
    queryKey: parentKeys.childOverview(studentId),
    queryFn: async () => {
      const response = await parentsApi.getChildOverview(studentId);
      return response.data;
    },
    enabled: !!studentId,
  });
}

// ============================================
// GRADES HOOKS
// ============================================

/**
 * Hook to get child grades
 */
export function useChildGrades(studentId: string, params?: { 
  subjectId?: string; 
  examType?: string; 
  academicYearId?: string; 
  termId?: string;
  page?: number; 
  limit?: number 
}) {
  return useQuery({
    queryKey: parentKeys.childGrades(studentId, params),
    queryFn: async () => {
      // One child's grades for the chosen year/term: fetch every page so
      // no grade is silently hidden behind a first-page cap.
      const { page: _page, limit: _limit, ...filters } = params ?? {};
      const data = await fetchAllPages((page, limit) =>
        parentsApi.getChildGrades(studentId, { ...filters, page, limit }),
      );
      return { data, total: data.length } as any;
    },
    enabled: !!studentId,
  });
}

/**
 * Hook to get child grades summary
 */
export function useChildGradesSummary(studentId: string, academicYearId?: string, termId?: string) {
  return useQuery({
    queryKey: parentKeys.childGradesSummary(studentId, academicYearId, termId),
    queryFn: async () => {
      const response = await parentsApi.getChildGradesSummary(studentId, academicYearId, termId);
      return response.data;
    },
    enabled: !!studentId,
  });
}

/**
 * Hook to get child class ranking
 */
export function useChildClassRanking(studentId: string, academicYearId?: string, termId?: string) {
  return useQuery({
    queryKey: parentKeys.childClassRanking(studentId, academicYearId, termId),
    queryFn: async () => {
      const response = await parentsApi.getChildClassRanking(studentId, academicYearId, termId);
      return response.data;
    },
    enabled: !!studentId,
  });
}

// ============================================
// ATTENDANCE HOOKS
// ============================================

/**
 * Hook to get child attendance
 */
export function useChildAttendance(studentId: string, params?: { 
  dateFrom?: string; 
  dateTo?: string; 
  status?: string; 
  locationType?: AttendanceLocationType; 
  page?: number; 
  limit?: number 
}) {
  return useQuery({
    queryKey: parentKeys.childAttendance(studentId, params),
    queryFn: async () => {
      // Payload is { summary, records } for a bounded month range, not a
      // paginated list; callers pass a limit above the days in a month.
      const response = await parentsApi.getChildAttendance(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

/**
 * Hook to get child monthly attendance
 */
export function useChildMonthlyAttendance(studentId: string, year?: number) {
  return useQuery({
    queryKey: parentKeys.childMonthlyAttendance(studentId, year),
    queryFn: async () => {
      const response = await parentsApi.getChildMonthlyAttendance(studentId, year);
      return response.data;
    },
    enabled: !!studentId,
  });
}

/**
 * Hook to get child bus attendance
 */
export function useChildBusAttendance(studentId: string, params?: { dateFrom?: string; dateTo?: string }) {
  return useQuery({
    queryKey: parentKeys.childBusAttendance(studentId, params),
    queryFn: async () => {
      const response = await parentsApi.getChildBusAttendance(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

// ============================================
// FINANCE (READ-ONLY) HOOKS
// ============================================

export function useChildrenFinanceOverview() {
  return useQuery({
    queryKey: parentKeys.childrenFinanceOverview(),
    queryFn: async () => {
      const response = await parentsApi.getChildrenFinanceOverview();
      return response.data;
    },
  });
}

export function useChildFinanceSummary(studentId: string) {
  return useQuery({
    queryKey: parentKeys.childFinanceSummary(studentId),
    queryFn: async () => {
      const response = await parentsApi.getChildFinanceSummary(studentId);
      return response.data;
    },
    enabled: !!studentId,
  });
}

export function useChildFinanceInvoices(studentId: string, params?: any) {
  return useQuery({
    queryKey: parentKeys.childFinanceInvoices(studentId, params),
    queryFn: async () => {
      const response = await parentsApi.getChildFinanceInvoices(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

export function useChildFinanceInvoiceDetails(studentId: string, invoiceId?: string) {
  return useQuery({
    queryKey: parentKeys.childFinanceInvoiceDetails(studentId, invoiceId || ''),
    queryFn: async () => {
      const response = await parentsApi.getChildFinanceInvoiceDetails(studentId, invoiceId as string);
      return response.data;
    },
    enabled: !!studentId && !!invoiceId,
  });
}

export function useChildFinanceInstallments(studentId: string, params?: any) {
  return useQuery({
    queryKey: parentKeys.childFinanceInstallments(studentId, params),
    queryFn: async () => {
      const response = await parentsApi.getChildFinanceInstallments(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

export function useChildFinancePayments(studentId: string, params?: any) {
  return useQuery({
    queryKey: parentKeys.childFinancePayments(studentId, params),
    queryFn: async () => {
      const response = await parentsApi.getChildFinancePayments(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

export function useChildFinanceLedger(studentId: string, params?: any) {
  return useQuery({
    queryKey: parentKeys.childFinanceLedger(studentId, params),
    queryFn: async () => {
      const response = await parentsApi.getChildFinanceLedger(studentId, params);
      return response.data;
    },
    enabled: !!studentId,
  });
}

export function useCreateDigitalCheckoutSession() {
  return useMutation({
    mutationFn: (payload: CreateDigitalCheckoutSessionPayload) =>
      parentsApi.createDigitalCheckoutSession(payload).then((res) => res.data),
  });
}

export function useDigitalCheckoutSession(intentId?: string, options?: { enabled?: boolean; refetchInterval?: number }) {
  return useQuery({
    queryKey: parentKeys.digitalCheckoutSession(intentId || ''),
    queryFn: async () => {
      const response = await parentsApi.getDigitalCheckoutSession(intentId as string);
      return response.data;
    },
    enabled: Boolean(intentId) && (options?.enabled ?? true),
    refetchInterval: options?.refetchInterval,
  });
}
