/**
 * Subject Materials API Client
 * Endpoints from: nestjs-school-api-v1/src/modules/subject-materials/subject-materials.controller.ts
 * All routes require authentication.
 * Teachers: create/edit/delete own materials, toggle visibility
 * Students: view class materials (read-only)
 * Admin: view all, manage all
 */

import httpClient from './http-client';
import type {
  SubjectMaterialEntity,
  SubjectMaterialListResponse,
  SubjectMaterialStatsEntity,
  QuerySubjectMaterialsDto,
  CreateSubjectMaterialDto,
  UpdateSubjectMaterialDto,
} from '@/types/subject-materials';

const BASE_URL = '/subject-materials';

export const subjectMaterialsApi = {
  // ─── CRUD ─────────────────────────────────────────────────────────────────

  /** POST /subject-materials — teacher creates a material */
  create: (data: CreateSubjectMaterialDto) =>
    httpClient.post<SubjectMaterialEntity>(BASE_URL, data),

  /** GET /subject-materials — all materials with filters (school scoped) */
  getAll: (params?: QuerySubjectMaterialsDto) =>
    httpClient.get<SubjectMaterialListResponse>(BASE_URL, { params }),

  /** GET /subject-materials/:id — get one, auto-increments viewCount */
  getById: (id: string) =>
    httpClient.get<SubjectMaterialEntity>(`${BASE_URL}/${id}`),

  /** PATCH /subject-materials/:id — update */
  update: (id: string, data: UpdateSubjectMaterialDto) =>
    httpClient.patch<SubjectMaterialEntity>(`${BASE_URL}/${id}`, data),

  /** DELETE /subject-materials/:id — hard delete */
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // ─── Teacher ──────────────────────────────────────────────────────────────

  /** GET /subject-materials/teacher/my-materials */
  getMyMaterials: (params?: QuerySubjectMaterialsDto) =>
    httpClient.get<SubjectMaterialListResponse>(`${BASE_URL}/teacher/my-materials`, { params }),

  // ─── Student ──────────────────────────────────────────────────────────────

  /** GET /subject-materials/class/:classId */
  getByClass: (classId: string, params?: { page?: number; limit?: number }) =>
    httpClient.get<SubjectMaterialListResponse>(`${BASE_URL}/class/${classId}`, { params }),

  // ─── Visibility ───────────────────────────────────────────────────────────

  /** PATCH /subject-materials/:id/visibility */
  toggleVisibility: (id: string, isVisible: boolean) =>
    httpClient.patch<SubjectMaterialEntity>(`${BASE_URL}/${id}/visibility`, { isVisible }),

  // ─── Download tracking ────────────────────────────────────────────────────

  /** POST /subject-materials/:id/download — call when user downloads a file */
  trackDownload: (id: string) =>
    httpClient.post<void>(`${BASE_URL}/${id}/download`),

  // ─── Analytics ────────────────────────────────────────────────────────────

  /** GET /subject-materials/analytics/top-viewed */
  getTopViewed: (limit?: number) =>
    httpClient.get<SubjectMaterialEntity[]>(`${BASE_URL}/analytics/top-viewed`, {
      params: limit ? { limit } : undefined,
    }),

  /** GET /subject-materials/analytics/top-downloaded */
  getTopDownloaded: (limit?: number) =>
    httpClient.get<SubjectMaterialEntity[]>(`${BASE_URL}/analytics/top-downloaded`, {
      params: limit ? { limit } : undefined,
    }),

  // ─── Statistics ───────────────────────────────────────────────────────────

  /** GET /subject-materials/statistics/school */
  getSchoolStats: () =>
    httpClient.get<SubjectMaterialStatsEntity>(`${BASE_URL}/statistics/school`),

  /** GET /subject-materials/statistics/teacher/:teacherId */
  getTeacherStats: (teacherId: string) =>
    httpClient.get<SubjectMaterialStatsEntity>(`${BASE_URL}/statistics/teacher/${teacherId}`),

  /** GET /subject-materials/statistics/subject/:subjectId */
  getSubjectStats: (subjectId: string) =>
    httpClient.get<SubjectMaterialStatsEntity>(`${BASE_URL}/statistics/subject/${subjectId}`),
};
