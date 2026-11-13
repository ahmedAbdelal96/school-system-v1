import httpClient from './http-client';
import {
  CreateGradeLevelDto,
  GradeLevelEntity,
  GradeLevelListResponse,
  QueryGradeLevelsDto,
  ReorderGradeLevelsDto,
  UpdateGradeLevelDto,
} from '@/types/grade-levels';

const BASE_URL = '/grade-levels';
const MAX_GRADE_LEVELS_PAGE_LIMIT = 100;

export const gradeLevelsApi = {
  /**
   * Get all grade levels with pagination and filtering
   */
  getAll: (params?: QueryGradeLevelsDto) =>
    httpClient.get<GradeLevelListResponse>(BASE_URL, {
      params: {
        ...params,
        limit:
          params?.limit && params.limit > MAX_GRADE_LEVELS_PAGE_LIMIT
            ? MAX_GRADE_LEVELS_PAGE_LIMIT
            : params?.limit,
      },
    }),

  /**
   * Get single grade level by IDs
   */
  getById: (id: string) => httpClient.get<GradeLevelEntity>(`${BASE_URL}/${id}`),

  /**
   * Create new grade level
   */
  create: (data: CreateGradeLevelDto) =>
    httpClient.post<GradeLevelEntity>(BASE_URL, data),

  /**
   * Update existing grade level
   */
  update: (id: string, data: UpdateGradeLevelDto) =>
    httpClient.patch<GradeLevelEntity>(`${BASE_URL}/${id}`, data),

  /**
   * Soft delete grade level
   */
  delete: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),

  /**
   * Restore soft-deleted grade level
   */
  restore: (id: string) =>
    httpClient.patch<GradeLevelEntity>(`${BASE_URL}/${id}/restore`),

  /**
   * Reorder grade levels
   */
  reorder: (data: ReorderGradeLevelsDto) =>
    httpClient.post<{ message: string }>(`${BASE_URL}/reorder`, data),
};
