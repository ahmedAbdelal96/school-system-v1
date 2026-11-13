import httpClient from './http-client';
import {
  CreateSubjectDto,
  QuerySubjectsDto,
  SubjectEntity,
  SubjectListResponse,
  UpdateSubjectDto,
} from '@/types/subjects';

const BASE_URL = '/subjects';
const MAX_SUBJECTS_PAGE_LIMIT = 100;

export const subjectsApi = {
  /**
   * Get all subjects with pagination and filtering
   */
  getAll: (params?: QuerySubjectsDto) =>
    httpClient.get<SubjectListResponse>(BASE_URL, {
      params: {
        ...params,
        limit:
          params?.limit && params.limit > MAX_SUBJECTS_PAGE_LIMIT
            ? MAX_SUBJECTS_PAGE_LIMIT
            : params?.limit,
      },
    }),

  /**
   * Get single subject by ID
   */
  getById: (id: string) => httpClient.get<SubjectEntity>(`${BASE_URL}/${id}`),

  /**
   * Create new subject
   */
  create: (data: CreateSubjectDto) =>
    httpClient.post<SubjectEntity>(BASE_URL, data),

  /**
   * Update existing subject
   */
  update: (id: string, data: UpdateSubjectDto) =>
    httpClient.patch<SubjectEntity>(`${BASE_URL}/${id}`, data),

  /**
   * Soft delete subject
   */
  delete: (id: string) => httpClient.delete<SubjectEntity>(`${BASE_URL}/${id}`),

  /**
   * Restore soft-deleted subject
   */
  restore: (id: string) =>
    httpClient.post<SubjectEntity>(`${BASE_URL}/${id}/restore`),

  /**
   * Check if user has access to a subject via school
   * Useful for permission checks before navigation or actions
   */
  checkAccess: (id: string, schoolId: string) =>
    httpClient.get<{ hasAccess: boolean }>(`${BASE_URL}/${id}/check-access`, {
      params: { schoolId },
    }),
};
