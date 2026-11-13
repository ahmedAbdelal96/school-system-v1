import httpClient from './http-client';
import {
  ClassSubjectWithRelations,
  CreateClassSubjectDto,
  QueryClassSubjectsDto,
  ClassSubjectListResponse,
  UpdateClassSubjectDto,
} from '@/types/class-subjects';

const BASE_URL = '/class-subjects';

export const classSubjectsApi = {
  /**
   * Get all class subjects with pagination and filtering
   */
  getAll: (params?: QueryClassSubjectsDto) =>
    httpClient.get<ClassSubjectListResponse>(BASE_URL, { params }),

  /**
   * Get single class subject by ID
   */
  getById: (id: string) => httpClient.get<ClassSubjectWithRelations>(`${BASE_URL}/${id}`),

  /**
   * Assign subject to class (with teacher)
   */
  create: (data: CreateClassSubjectDto) =>
    httpClient.post<ClassSubjectWithRelations>(BASE_URL, data),

  /**
   * Update teacher assignment
   */
  update: (id: string, data: UpdateClassSubjectDto) =>
    httpClient.patch<ClassSubjectWithRelations>(`${BASE_URL}/${id}`, data),

  /**
   * Remove assignment
   */
  delete: (id: string) => httpClient.delete<ClassSubjectWithRelations>(`${BASE_URL}/${id}`),

  /**
   * Get subjects for a specific class
   */
  getByClass: (classId: string) =>
    httpClient.get<ClassSubjectWithRelations[]>(`${BASE_URL}/class/${classId}/subjects`),
};
