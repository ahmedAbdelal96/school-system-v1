/**
 * Homework API Client
 * 
 * Centralized API client for all homework-related HTTP requests.
 * Uses the shared httpClient for consistent error handling, authentication,
 * and request/response interceptors.
 * 
 * @module lib/api/homework
 */

import httpClient from './http-client';
import type {
  HomeworkEntity,
  CreateHomeworkDto,
  UpdateHomeworkDto,
  SubmitHomeworkDto,
  GradeSubmissionDto,
  BulkGradeDto,
  HomeworkQueryDto,
  SubmissionQueryDto,
  PaginatedHomeworkResponse,
  PaginatedSubmissionsResponse,
  HomeworkSubmissionEntity,
  HomeworkStatsEntity,
  BulkGradeResult,
  TeacherHomeworkQueryDto,
  TeacherHomeworkListResponse,
  TeacherHomeworkStatsEntity,
  TeacherUngradedSubmissionsResponse,
  TeacherHomeworkSubmissionsResponse,
} from '@/types/homework';

const BASE_URL = '/homework';
const TEACHER_BASE_URL = '/homework/teacher/me';

/**
 * Homework API Client
 * Organized into logical sections: CRUD, Queries, Submissions, Grading
 */
export const homeworkApi = {
  // ==================== CRUD Operations ====================

  uploadTeacherAttachment: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return httpClient.post(`${TEACHER_BASE_URL}/${id}/attachment`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },

  /**
   * Get paginated list of homework assignments
   * @param params - Query parameters for filtering and pagination
   */
  getAll: (params?: HomeworkQueryDto) =>
    httpClient.get<PaginatedHomeworkResponse>(BASE_URL, { params }),

  /**
   * Get paginated list of homework assignments assigned to the authenticated teacher
   */
  getTeacherHomework: (params?: TeacherHomeworkQueryDto) =>
    httpClient.get<TeacherHomeworkListResponse>(TEACHER_BASE_URL, { params }),

  /**
   * Get a single homework assignment by ID
   * @param id - Homework UUID
   */
  getById: (id: string) => httpClient.get<HomeworkEntity>(`${BASE_URL}/${id}`),

  /**
   * Get a single homework assignment owned by the authenticated teacher
   */
  getTeacherHomeworkById: (id: string) =>
    httpClient.get<HomeworkEntity>(`${TEACHER_BASE_URL}/${id}`),

  /**
   * Create a new homework assignment
   * @param data - Homework creation payload
   */
  create: (data: CreateHomeworkDto) =>
    httpClient.post<HomeworkEntity>(BASE_URL, data),

  /**
   * Create homework as the authenticated teacher
   */
  createTeacherHomework: (data: CreateHomeworkDto) =>
    httpClient.post<HomeworkEntity>(TEACHER_BASE_URL, data),

  /**
   * Update an existing homework assignment
   * @param id - Homework UUID
   * @param data - Partial update payload
   */
  update: (id: string, data: UpdateHomeworkDto) =>
    httpClient.patch<HomeworkEntity>(`${BASE_URL}/${id}`, data),

  /**
   * Update homework owned by the authenticated teacher
   */
  updateTeacherHomework: (id: string, data: UpdateHomeworkDto) =>
    httpClient.patch<HomeworkEntity>(`${TEACHER_BASE_URL}/${id}`, data),

  /**
   * Delete a homework assignment
   * @param id - Homework UUID
   */
  delete: (id: string) => httpClient.delete<void>(`${BASE_URL}/${id}`),

  /**
   * Delete homework owned by the authenticated teacher
   */
  deleteTeacherHomework: (id: string) => httpClient.delete<void>(`${TEACHER_BASE_URL}/${id}`),

  // ==================== Query Operations ====================

  /**
   * Get homework statistics for dashboard
   */
  getStats: () => httpClient.get<HomeworkStatsEntity>(`${BASE_URL}/stats`),

  /**
   * Get homework statistics for the authenticated teacher
   */
  getTeacherHomeworkStats: () =>
    httpClient.get<TeacherHomeworkStatsEntity>(`${TEACHER_BASE_URL}/stats`),

  /**
   * Get all homework for a specific class
   * @param classId - Class UUID
   */
  getByClass: (classId: string) =>
    httpClient.get<HomeworkEntity[]>(`${BASE_URL}/class/${classId}`),

  /**
   * Get all homework assigned to a specific student
   * @param studentId - Student UUID
   */
  getByStudent: (studentId: string) =>
    httpClient.get<HomeworkEntity[]>(`${BASE_URL}/student/${studentId}`),

  /**
   * Get upcoming homework for a student (due date in future)
   * @param studentId - Student UUID
   */
  getUpcoming: (studentId: string) =>
    httpClient.get<HomeworkEntity[]>(`${BASE_URL}/upcoming/${studentId}`),

  /**
   * Get overdue homework for a student (due date passed, not submitted)
   * @param studentId - Student UUID
   */
  getOverdue: (studentId: string) =>
    httpClient.get<HomeworkEntity[]>(`${BASE_URL}/overdue/${studentId}`),

  // ==================== Submission Operations ====================

  /**
   * Submit homework (student action)
   * @param homeworkId - Homework UUID
   * @param data - Submission payload (text and/or file)
   */
  submit: (homeworkId: string, data: SubmitHomeworkDto) =>
    httpClient.post<HomeworkSubmissionEntity>(`${BASE_URL}/${homeworkId}/submit`, data),

  /**
   * Get all submissions for a specific homework
   * @param homeworkId - Homework UUID
   * @param params - Query parameters for filtering
   */
  getSubmissions: (homeworkId: string, params?: SubmissionQueryDto) =>
    httpClient.get<PaginatedSubmissionsResponse>(
      `${BASE_URL}/${homeworkId}/submissions`,
      { params },
    ),

  /**
   * Get submissions for homework owned by the authenticated teacher
   */
  getTeacherHomeworkSubmissions: (homeworkId: string, params?: SubmissionQueryDto) =>
    httpClient.get<TeacherHomeworkSubmissionsResponse>(
      `${TEACHER_BASE_URL}/${homeworkId}/submissions`,
      { params },
    ),

  /**
   * Get all ungraded submissions for current teacher
   * Useful for "Pending Grading" dashboard
   */
  getUngradedSubmissions: () =>
    httpClient.get<HomeworkSubmissionEntity[]>(`${BASE_URL}/submissions/ungraded`),

  /**
   * Get ungraded submissions for the authenticated teacher
   */
  getTeacherUngradedSubmissions: () =>
    httpClient.get<TeacherUngradedSubmissionsResponse>(`${TEACHER_BASE_URL}/ungraded`),

  /**
   * Get all submissions by a specific student
   * @param studentId - Student UUID
   */
  getStudentSubmissions: (studentId: string) =>
    httpClient.get<HomeworkSubmissionEntity[]>(
      `${BASE_URL}/submissions/student/${studentId}`,
    ),

  // ==================== Grading Operations ====================

  /**
   * Grade a single submission
   * @param submissionId - Submission UUID
   * @param data - Grade and feedback
   */
  gradeSubmission: (submissionId: string, data: GradeSubmissionDto) =>
    httpClient.post<HomeworkSubmissionEntity>(
      `${BASE_URL}/submission/${submissionId}/grade`,
      data,
    ),

  /**
   * Grade a homework submission as the authenticated teacher
   */
  gradeTeacherHomeworkSubmission: (submissionId: string, data: GradeSubmissionDto) =>
    httpClient.post<HomeworkSubmissionEntity>(
      `${TEACHER_BASE_URL}/submission/${submissionId}/grade`,
      data,
    ),

  /**
   * Update an existing grade
   * @param submissionId - Submission UUID
   * @param data - Updated grade and feedback
   */
  updateGrade: (submissionId: string, data: GradeSubmissionDto) =>
    httpClient.patch<HomeworkSubmissionEntity>(
      `${BASE_URL}/submission/${submissionId}/grade`,
      data,
    ),

  /**
   * Remove grade from a submission
   * @param submissionId - Submission UUID
   */
  removeGrade: (submissionId: string) =>
    httpClient.delete<HomeworkSubmissionEntity>(
      `${BASE_URL}/submission/${submissionId}/grade`,
    ),

  /**
   * Grade multiple submissions at once
   * @param homeworkId - Homework UUID
   * @param data - Array of submission grades
   */
  bulkGrade: (homeworkId: string, data: BulkGradeDto) =>
    httpClient.post<BulkGradeResult>(`${BASE_URL}/${homeworkId}/bulk-grade`, data),
};
