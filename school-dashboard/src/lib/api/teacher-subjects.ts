import httpClient from './http-client';
import {
  CreateTeacherSubjectDto,
  QueryTeacherSubjectsDto,
  TeacherSubjectListResponse,
  MyTeacherSubjectsResponse,
  TeacherSubjectWithRelations,
  UpdateTeacherSubjectDto,
} from '@/types/teacher-subjects';

const BASE_URL = '/teacher-subjects';

export const teacherSubjectsApi = {
  /**
   * Get all teacher subjects with pagination and filtering
   */
  getAll: (params?: QueryTeacherSubjectsDto) =>
    httpClient.get<TeacherSubjectListResponse>(BASE_URL, { params }),

  /**
   * Get single teacher subject assignment by ID
   */
  getById: (id: string) => httpClient.get<TeacherSubjectWithRelations>(`${BASE_URL}/${id}`),

  /**
   * Assign subject to teacher
   */
  create: (data: CreateTeacherSubjectDto) =>
    httpClient.post<TeacherSubjectWithRelations>(BASE_URL, data),

  /**
   * Update assignment details
   */
  update: (id: string, data: UpdateTeacherSubjectDto) =>
    httpClient.patch<TeacherSubjectWithRelations>(`${BASE_URL}/${id}`, data),

  /**
   * Soft delete assignment
   */
  delete: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),

  /**
   * Restore soft-deleted assignment
   */
  restore: (id: string) =>
    httpClient.post<TeacherSubjectWithRelations>(`${BASE_URL}/${id}/restore`),

  /**
   * Get all subjects for a specific teacher
   */
  getByTeacher: (teacherId: string, schoolId?: string) =>
    httpClient.get<TeacherSubjectWithRelations[]>(`${BASE_URL}/teacher/${teacherId}`, {
      params: { schoolId },
    }),

  /**
   * Get subjects assigned to the authenticated teacher
   */
  getMyTeacherSubjects: () =>
    httpClient.get<MyTeacherSubjectsResponse>(`${BASE_URL}/teacher/me`),

  /**
   * Get all teachers for a specific subject
   */
  getBySubject: (subjectId: string, schoolId?: string) =>
    httpClient.get<TeacherSubjectWithRelations[]>(`${BASE_URL}/subject/${subjectId}`, {
      params: { schoolId },
    }),
};
