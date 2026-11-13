/**
 * Exams API Client
 * Endpoints from nestjs-school-api-v1/src/modules/exams/exams.controller.ts
 */

import httpClient from './http-client';
import type {
  ExamEntity,
  ExamListResponse,
  CreateExamDto,
  UpdateExamDto,
  ExamQueryDto,
  RecordSingleResultDto,
  RecordBulkResultDto,
  ExamResultEntity,
  BulkResultsResponse,
  ExamStatistics,
  TeacherExamQueryDto,
  TeacherCreateExamDto,
  TeacherUpdateExamDto,
} from '@/types/exam';

const BASE_URL = '/exams';

export const examApi = {
  // ============================================================================
  // CRUD Operations
  // ============================================================================

  /**
   * Get all exams with pagination and filters
   */
  getAll: (params?: ExamQueryDto) =>
    httpClient.get<ExamListResponse>(BASE_URL, { params }),

  getTeacherAll: (params?: TeacherExamQueryDto) =>
    httpClient.get<ExamListResponse>(`${BASE_URL}/teacher/me`, { params }),

  /**
   * Get exam by ID
   */
  getById: (id: string) =>
    httpClient.get<ExamEntity>(`${BASE_URL}/${id}`),

  getTeacherById: (id: string) =>
    httpClient.get<ExamEntity>(`${BASE_URL}/teacher/me/${id}`),

  /**
   * Create new exam
   */
  create: (data: CreateExamDto) =>
    httpClient.post<ExamEntity>(BASE_URL, data),

  createTeacher: (data: TeacherCreateExamDto) =>
    httpClient.post<ExamEntity>(`${BASE_URL}/teacher/me`, data),

  /**
   * Update exam
   */
  update: (id: string, data: UpdateExamDto) =>
    httpClient.patch<ExamEntity>(`${BASE_URL}/${id}`, data),

  updateTeacher: (id: string, data: TeacherUpdateExamDto) =>
    httpClient.patch<ExamEntity>(`${BASE_URL}/teacher/me/${id}`, data),

  /**
   * Delete exam (only if no results)
   */
  delete: (id: string) =>
    httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),

  // ============================================================================
  // Query Operations
  // ============================================================================

  /**
   * Get upcoming exams for a class
   */
  getUpcomingByClass: (classId: string) =>
    httpClient.get<ExamEntity[]>(`${BASE_URL}/upcoming/class/${classId}`),

  /**
   * Get upcoming exams for a student
   */
  getUpcomingByStudent: (studentId: string) =>
    httpClient.get<ExamEntity[]>(`${BASE_URL}/upcoming/student/${studentId}`),

  // ============================================================================
  // Results Operations
  // ============================================================================

  /**
   * Record single student result
   */
  recordSingleResult: (examId: string, data: RecordSingleResultDto) =>
    httpClient.post<ExamResultEntity>(
      `${BASE_URL}/${examId}/results/single`,
      data
    ),

  /**
   * Record bulk student results
   */
  recordBulkResults: (examId: string, data: RecordBulkResultDto) =>
    httpClient.post<BulkResultsResponse>(
      `${BASE_URL}/${examId}/results/bulk`,
      data
    ),

  /**
   * Get all results for an exam
   */
  getExamResults: (examId: string) =>
    httpClient.get<ExamResultEntity[]>(`${BASE_URL}/${examId}/results`),

  getTeacherExamResults: (examId: string) =>
    httpClient.get<ExamResultEntity[]>(`${BASE_URL}/teacher/me/${examId}/results`),

  recordTeacherBulkResults: (examId: string, data: RecordBulkResultDto) =>
    httpClient.post<BulkResultsResponse>(`${BASE_URL}/teacher/me/${examId}/results/bulk`, data),

  recordTeacherSingleResult: (examId: string, data: RecordSingleResultDto) =>
    httpClient.post<ExamResultEntity>(`${BASE_URL}/teacher/me/${examId}/results/single`, data),

  // ============================================================================
  // Statistics
  // ============================================================================

  /**
   * Get exam statistics
   */
  getExamStatistics: (examId: string) =>
    httpClient.get<ExamStatistics>(`${BASE_URL}/${examId}/statistics`),

  getTeacherExamStatistics: (examId: string) =>
    httpClient.get<ExamStatistics>(`${BASE_URL}/teacher/me/${examId}/statistics`),
};
