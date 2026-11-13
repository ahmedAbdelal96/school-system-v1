/**
 * Medical Records API Client
 * Contract: nestjs-school-api-v1/src/modules/medicalRecords
 * Base path: /medical
 *
 * Roles:
 *   Admin / Teacher — full CRUD, school-scoped
 *   Parent          — read-only, own children only
 */

import httpClient from './http-client';
import type {
  MedicalRecordEntity,
  PaginatedMedicalRecordsResponse,
  MedicalStatsEntity,
  StudentMedicalSummaryEntity,
  CreateMedicalRecordDto,
  UpdateMedicalRecordDto,
  QueryMedicalRecordsDto,
} from '@/types/medical-records';

const BASE = '/medical';

export const medicalRecordsApi = {
  // ─── CRUD (Admin / Teacher) ────────────────────────────────────────────────

  /** POST /medical/records */
  create: (data: CreateMedicalRecordDto) =>
    httpClient.post<MedicalRecordEntity>(`${BASE}/records`, data),

  /** GET /medical/records — paginated list with filters */
  getAll: (params?: QueryMedicalRecordsDto) =>
    httpClient.get<PaginatedMedicalRecordsResponse>(`${BASE}/records`, { params }),

  /** GET /medical/records/:id */
  getById: (id: string) =>
    httpClient.get<MedicalRecordEntity>(`${BASE}/records/${id}`),

  /** PUT /medical/records/:id */
  update: (id: string, data: UpdateMedicalRecordDto) =>
    httpClient.put<MedicalRecordEntity>(`${BASE}/records/${id}`, data),

  /** DELETE /medical/records/:id */
  delete: (id: string) =>
    httpClient.delete<void>(`${BASE}/records/${id}`),

  // ─── Student records (Admin / Teacher) ────────────────────────────────────

  /** GET /medical/students/:studentId/records */
  getStudentRecords: (studentId: string, params?: QueryMedicalRecordsDto) =>
    httpClient.get<PaginatedMedicalRecordsResponse>(
      `${BASE}/students/${studentId}/records`,
      { params },
    ),

  /** GET /medical/students/:studentId/summary */
  getStudentSummary: (studentId: string) =>
    httpClient.get<StudentMedicalSummaryEntity>(
      `${BASE}/students/${studentId}/summary`,
    ),

  // ─── Stats (Admin / Teacher) ───────────────────────────────────────────────

  /** GET /medical/stats */
  getStats: () =>
    httpClient.get<MedicalStatsEntity>(`${BASE}/stats`),

  // ─── Parent access ─────────────────────────────────────────────────────────

  /** GET /medical/my-children/:childId/records */
  getChildRecords: (childId: string, params?: QueryMedicalRecordsDto) =>
    httpClient.get<PaginatedMedicalRecordsResponse>(
      `${BASE}/my-children/${childId}/records`,
      { params },
    ),

  /** GET /medical/my-children/:childId/summary */
  getChildSummary: (childId: string) =>
    httpClient.get<StudentMedicalSummaryEntity>(
      `${BASE}/my-children/${childId}/summary`,
    ),
};
