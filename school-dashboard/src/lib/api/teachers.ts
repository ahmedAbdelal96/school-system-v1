import httpClient from './http-client';
import type {
  TeacherEntity,
  TeacherListResponse,
  CreateTeacherWithUserDto,
  UpdateTeacherDto,
  TeacherQueryDto,
  TeacherWithPasswordResponse
} from '@/types/teachers';

const BASE_URL = '/teachers';

export const teachersApi = {
  // GET all with pagination and filters
  getAll: (params?: TeacherQueryDto) =>
    httpClient.get<TeacherListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<{ success: boolean; data: TeacherEntity }>(`${BASE_URL}/${id}`),

  // POST create with user (create user + teacher)
  createWithUser: (data: CreateTeacherWithUserDto) =>
    httpClient.post<{ success: boolean; data: TeacherWithPasswordResponse }>(`${BASE_URL}/with-user`, data),

  // PATCH update
  update: (id: string, data: UpdateTeacherDto) =>
    httpClient.patch<{ success: boolean; data: TeacherEntity }>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // RESTORE
  restore: (id: string) =>
    httpClient.patch<{ success: boolean; data: TeacherEntity }>(`${BASE_URL}/${id}/restore`),
};
