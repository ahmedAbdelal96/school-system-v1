/**
 * Parents API Client
 * Endpoints for Parent Dashboard operations
 */

import httpClient from './http-client';
import type { 
  ChildrenOverviewResponse, 
  ChildOverview,
  ChildGradesResponse,
  ChildGradesSummary,
  ChildAttendanceResponse,
  MonthlyAttendance
} from '@/types/parents';
import { AttendanceLocationType } from '@/types/school';
import type {
  AudienceInstallmentItem,
  AudienceInvoiceDetails,
  AudienceInvoiceItem,
  AudiencePaymentIntent,
  AudiencePaymentItem,
  ConfirmAudiencePaymentIntentPayload,
  CreateAudiencePaymentIntentPayload,
  CreateDigitalCheckoutSessionPayload,
  DigitalCheckoutSessionResponse,
  DigitalCheckoutSessionStatusResponse,
  FinanceListQuery,
  FinanceSummary,
  LedgerResponse,
  PaginatedAudienceResponse,
  ParentChildrenFinanceOverview,
} from '@/types/finance-surfaces';

const BASE_URL = '/parents/dashboard';

export const parentsApi = {
  // ==================== OVERVIEW ====================

  // Get overview of all children
  getChildrenOverview: () =>
    httpClient.get<ChildrenOverviewResponse>(`${BASE_URL}/children-overview`),

  // Get specific child overview
  getChildOverview: (studentId: string) =>
    httpClient.get<ChildOverview>(`${BASE_URL}/children/${studentId}/overview`),

  // ==================== GRADES ====================

  // Get grades for a child
  getChildGrades: (studentId: string, params?: { 
    subjectId?: string; 
    examType?: string; 
    academicYearId?: string; 
    termId?: string;
    page?: number; 
    limit?: number 
  }) => 
    httpClient.get<ChildGradesResponse>(`${BASE_URL}/children/${studentId}/grades`, { params }),

  // Get grades summary
  getChildGradesSummary: (studentId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<ChildGradesSummary>(`${BASE_URL}/children/${studentId}/grades/summary`, { 
      params: { academicYearId, termId } 
    }),

  // Get class ranking
  getChildClassRanking: (studentId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<{
      rank: number;
      totalStudents: number;
      percentile: number;
      averageGrade: number;
      classAverage: number;
    }>(`${BASE_URL}/children/${studentId}/grades/ranking`, { 
      params: { academicYearId, termId } 
    }),

  // ==================== ATTENDANCE ====================

  // Get attendance records
  getChildAttendance: (studentId: string, params?: { 
    dateFrom?: string; 
    dateTo?: string; 
    status?: string; 
    locationType?: AttendanceLocationType; 
    page?: number; 
    limit?: number 
  }) => 
    httpClient.get<ChildAttendanceResponse>(`${BASE_URL}/children/${studentId}/attendance`, { params }),

  // Get monthly attendance stats
  getChildMonthlyAttendance: (studentId: string, year?: number) =>
    httpClient.get<MonthlyAttendance[]>(`${BASE_URL}/children/${studentId}/attendance/monthly`, { 
      params: { year } 
    }),

  // Get bus attendance
  getChildBusAttendance: (studentId: string, params?: { dateFrom?: string; dateTo?: string }) =>
    httpClient.get<any>(`${BASE_URL}/children/${studentId}/bus-attendance`, { params }),

  // ==================== FINANCE (READ-ONLY) ====================

  getChildrenFinanceOverview: () =>
    httpClient.get<ParentChildrenFinanceOverview>(`${BASE_URL}/children-overview/finance`),

  getChildFinanceSummary: (studentId: string) =>
    httpClient.get<FinanceSummary>(`${BASE_URL}/children/${studentId}/finance/summary`),

  getChildFinanceInvoices: (studentId: string, params?: FinanceListQuery) =>
    httpClient.get<PaginatedAudienceResponse<AudienceInvoiceItem>>(
      `${BASE_URL}/children/${studentId}/finance/invoices`,
      { params },
    ),

  getChildFinanceInvoiceDetails: (studentId: string, invoiceId: string) =>
    httpClient.get<AudienceInvoiceDetails>(
      `${BASE_URL}/children/${studentId}/finance/invoices/${invoiceId}`,
    ),

  getChildFinanceInstallments: (studentId: string, params?: FinanceListQuery) =>
    httpClient.get<PaginatedAudienceResponse<AudienceInstallmentItem>>(
      `${BASE_URL}/children/${studentId}/finance/installments`,
      { params },
    ),

  getChildFinancePayments: (studentId: string, params?: FinanceListQuery) =>
    httpClient.get<PaginatedAudienceResponse<AudiencePaymentItem>>(
      `${BASE_URL}/children/${studentId}/finance/payments`,
      { params },
    ),

  getChildFinanceLedger: (studentId: string, params?: FinanceListQuery) =>
    httpClient.get<LedgerResponse>(`${BASE_URL}/children/${studentId}/finance/ledger`, { params }),

  createChildPaymentIntent: (studentId: string, payload: Omit<CreateAudiencePaymentIntentPayload, 'studentId'>) =>
    httpClient.post<AudiencePaymentIntent>('/parents/finance/payment-intents', {
      ...payload,
      studentId,
    }),

  getChildPaymentIntent: (intentId: string) =>
    httpClient.get<AudiencePaymentIntent>(`/parents/finance/payment-intents/${intentId}`),

  confirmChildPaymentIntent: (intentId: string, payload: ConfirmAudiencePaymentIntentPayload) =>
    httpClient.post<AudiencePaymentIntent>(`/parents/finance/payment-intents/${intentId}/confirm`, payload),

  createDigitalCheckoutSession: (payload: CreateDigitalCheckoutSessionPayload) =>
    httpClient.post<DigitalCheckoutSessionResponse>('/parents/finance/checkout-session', payload),

  getDigitalCheckoutSession: (intentId: string) =>
    httpClient.get<DigitalCheckoutSessionStatusResponse>(`/parents/finance/checkout-session/${intentId}`),
};
