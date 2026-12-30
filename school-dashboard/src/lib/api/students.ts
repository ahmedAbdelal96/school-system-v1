/**
 * Students API Client
 * Endpoints from nestjs-school-api-v1/src/modules/students/students.controller.ts
 */

import httpClient from './http-client';
import type {
  StudentEntity,
  StudentListResponse,
  UpdateStudentDto,
  StudentQueryDto,
  StudentIntelligenceData,
  StudentTimelineQueryParams,
  StudentTimelineResponse,
} from '@/types/students';
import type {
  AudienceInstallmentItem,
  AudienceInvoiceDetails,
  AudienceInvoiceItem,
  AudiencePaymentIntent,
  AudiencePaymentItem,
  ConfirmAudiencePaymentIntentPayload,
  CreateAudiencePaymentIntentPayload,
  FinanceListQuery,
  FinanceSummary,
  LedgerResponse,
  PaginatedAudienceResponse,
  StudentSelfListResponse,
  StudentSelfResponse,
} from '@/types/finance-surfaces';

import type {
  StudentHealthProfile,
  StudentProfile360,
  StudentTimelineV2Page,
  UpdateStudentHealthProfileDto,
} from '@/types/student-profile';

const BASE_URL = '/students';

export const studentsApi = {
  // GET all with pagination and filters
  getAll: (params?: StudentQueryDto) =>
    httpClient.get<StudentListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<{ success: boolean; data: StudentEntity }>(`${BASE_URL}/${id}`),

  // PATCH update
  update: (id: string, data: UpdateStudentDto) =>
    httpClient.patch<{ success: boolean; data: StudentEntity }>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // RESTORE
  restore: (id: string) =>
    httpClient.patch<{ success: boolean; data: StudentEntity }>(`${BASE_URL}/${id}/restore`),
    
  // STATISTICS
  getStats: (id: string) =>
     httpClient.get(`${BASE_URL}/${id}/stats`),

  // STUDENT 360 INTELLIGENCE
  getIntelligence: (id: string) =>
    httpClient.get<{ success: boolean; data: StudentIntelligenceData }>(`${BASE_URL}/${id}/intelligence`),

  // STUDENT 360 TIMELINE
  getTimeline: (id: string, params?: StudentTimelineQueryParams) =>
    httpClient.get<{ success: boolean; data: StudentTimelineResponse }>(`${BASE_URL}/${id}/timeline`, { params }),

  // STUDENT FILE FROM DAY ONE (profile360 + timeline v2 + permanent health profile)
  getProfile360: (id: string, academicYearId?: string) =>
    httpClient.get<{ success: boolean; data: StudentProfile360 } | StudentProfile360>(
      `${BASE_URL}/${id}/profile360`,
      { params: academicYearId ? { academicYearId } : undefined },
    ),

  getTimelineV2: (
    id: string,
    params?: { cursor?: string; limit?: number; domain?: string; academicYearId?: string },
  ) =>
    httpClient.get<{ success: boolean; data: StudentTimelineV2Page } | StudentTimelineV2Page>(
      `${BASE_URL}/${id}/timeline-v2`,
      { params },
    ),

  updateHealthProfile: (id: string, data: UpdateStudentHealthProfileDto) =>
    httpClient.put<{ success: boolean; data: StudentHealthProfile } | StudentHealthProfile>(
      `${BASE_URL}/${id}/health-profile`,
      data,
    ),

  // STUDENT FINANCE (READ-ONLY)
  getMyFinanceSummary: () =>
    httpClient.get<StudentSelfResponse<FinanceSummary>>(`${BASE_URL}/me/finance`),

  getMyFinanceInvoices: (params?: FinanceListQuery) =>
    httpClient.get<StudentSelfListResponse<AudienceInvoiceItem>>(
      `${BASE_URL}/me/finance/invoices`,
      { params },
    ),

  getMyFinanceInvoiceDetails: (invoiceId: string) =>
    httpClient.get<StudentSelfResponse<AudienceInvoiceDetails>>(
      `${BASE_URL}/me/finance/invoices/${invoiceId}`,
    ),

  getMyFinanceInstallments: (params?: FinanceListQuery) =>
    httpClient.get<StudentSelfListResponse<AudienceInstallmentItem>>(
      `${BASE_URL}/me/finance/installments`,
      { params },
    ),

  getMyFinancePayments: (params?: FinanceListQuery) =>
    httpClient.get<StudentSelfListResponse<AudiencePaymentItem>>(
      `${BASE_URL}/me/finance/payments`,
      { params },
    ),

  getMyFinanceLedger: (params?: FinanceListQuery) =>
    httpClient.get<StudentSelfListResponse<LedgerResponse['data'][number]>>(
      `${BASE_URL}/me/finance/ledger`,
      { params },
    ),

  createMyPaymentIntent: (payload: CreateAudiencePaymentIntentPayload) =>
    httpClient.post<StudentSelfResponse<AudiencePaymentIntent>>(
      `${BASE_URL}/me/finance/payment-intents`,
      payload,
    ),

  getMyPaymentIntent: (intentId: string) =>
    httpClient.get<StudentSelfResponse<AudiencePaymentIntent>>(
      `${BASE_URL}/me/finance/payment-intents/${intentId}`,
    ),

  confirmMyPaymentIntent: (intentId: string, payload: ConfirmAudiencePaymentIntentPayload) =>
    httpClient.post<StudentSelfResponse<AudiencePaymentIntent>>(
      `${BASE_URL}/me/finance/payment-intents/${intentId}/confirm`,
      payload,
    ),
};
