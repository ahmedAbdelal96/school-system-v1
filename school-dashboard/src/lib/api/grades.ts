import httpClient from './http-client';
import type {
  GradeEntity,
  CreateGradeDto,
  UpdateGradeDto,
  GradeQueryDto,
  GradeListResponse,
  GradeResponse,
  GradeStatisticsEntity,
  GradeStatisticsResponse,
  GradingScaleEntity,
  GradingScalesListResponse,
  CreateGradingScaleDto,
  UpdateGradingScaleDto,
  TeacherGradeQueryDto,
  TeacherCreateGradeDto,
  TeacherUpdateGradeDto,
  TeacherGradeStatisticsQueryDto,
} from '@/types/grades';

const BASE_URL = '/grades';
const SCALES_URL = '/grading-scales';

export const gradesApi = {
  // Grades CRUD
  getAll: (params?: GradeQueryDto) =>
    httpClient.get<GradeListResponse>(BASE_URL, { params }),

  getById: (id: string) => httpClient.get<GradeResponse>(`${BASE_URL}/${id}`),

  create: (data: CreateGradeDto) => httpClient.post<GradeEntity>(BASE_URL, data),

  update: (id: string, data: UpdateGradeDto) =>
    httpClient.patch<GradeEntity>(`${BASE_URL}/${id}`, data),

  delete: (id: string) => httpClient.delete(`${BASE_URL}/${id}`),

  // Approval workflow (management roles): approve/reject/publish/lock.
  // Publishing is the family-visibility gate and sends the notification.
  approve: (id: string) => httpClient.post<GradeResponse>(`${BASE_URL}/${id}/approve`, {}),

  reject: (id: string, rejectionReason: string) =>
    httpClient.post<GradeResponse>(`${BASE_URL}/${id}/reject`, { rejectionReason }),

  publish: (id: string) => httpClient.post<GradeResponse>(`${BASE_URL}/${id}/publish`, {}),

  submit: (id: string) => httpClient.post<GradeResponse>(`${BASE_URL}/${id}/submit`, {}),

  lock: (id: string) => httpClient.post<GradeResponse>(`${BASE_URL}/${id}/lock`, {}),

  unlock: (id: string) => httpClient.post<GradeResponse>(`${BASE_URL}/${id}/unlock`, {}),

  bulkApprove: (gradeIds: string[]) =>
    httpClient.post(`${BASE_URL}/bulk/approve`, { gradeIds }),

  bulkPublish: (gradeIds: string[]) =>
    httpClient.post(`${BASE_URL}/bulk/publish`, { gradeIds }),

  bulkLock: (gradeIds: string[]) => httpClient.post(`${BASE_URL}/bulk/lock`, { gradeIds }),

  // Bulk Entry (Custom Endpoint)
  bulkCreate: (data: CreateGradeDto[]) =>
    httpClient.post<GradeEntity[]>(`${BASE_URL}/bulk`, { grades: data }),

  // Statistics & Reports
  getStatistics: (params?: { classId?: string; subjectId?: string; academicYearId?: string }) =>
    httpClient.get<GradeStatisticsResponse>(`${BASE_URL}/statistics`, { params }),

  getStudentAggregation: (studentId: string, academicYearId?: string) =>
    httpClient.get<any>(`${BASE_URL}/student/${studentId}/aggregation`, {
      params: academicYearId ? { academicYearId } : {},
    }),

  getClassAggregation: (classId: string, subjectId?: string, academicYearId?: string) =>
    httpClient.get<any>(`${BASE_URL}/class/${classId}/aggregation`, {
      params: { subjectId, academicYearId },
    }),

  generateTranscript: (studentId: string, academicYearId: string) =>
    httpClient.get<any>(`${BASE_URL}/student/${studentId}/transcript`, {
      params: { academicYearId },
    }),

  // Teacher-scoped contracts
  getTeacherGrades: (params?: TeacherGradeQueryDto) =>
    httpClient.get<GradeListResponse>(`${BASE_URL}/teacher/me`, { params }),

  getTeacherGradeStatistics: (params?: TeacherGradeStatisticsQueryDto) =>
    httpClient.get<GradeStatisticsResponse>(`${BASE_URL}/teacher/me/statistics`, { params }),

  getTeacherGradeById: (id: string) =>
    httpClient.get<GradeResponse>(`${BASE_URL}/teacher/me/${id}`),

  createTeacherGrade: (data: TeacherCreateGradeDto) =>
    httpClient.post<GradeResponse>(`${BASE_URL}/teacher/me`, data),

  bulkCreateTeacherGrades: (data: TeacherCreateGradeDto[]) =>
    httpClient.post<{ created: number; failed: number; errors: Array<{ index: number; error: string }> }>(
      `${BASE_URL}/teacher/me/bulk`,
      { grades: data },
    ),

  updateTeacherGrade: (id: string, data: TeacherUpdateGradeDto) =>
    httpClient.patch<GradeResponse>(`${BASE_URL}/teacher/me/${id}`, data),

  // Grading Scales
  getScales: () => httpClient.get<GradingScalesListResponse>(SCALES_URL),
  getScaleById: (id: string) => httpClient.get<GradingScaleEntity>(`${SCALES_URL}/${id}`),

  createScale: (data: CreateGradingScaleDto) =>
    httpClient.post<GradingScaleEntity>(SCALES_URL, data),

  updateScale: (id: string, data: UpdateGradingScaleDto) =>
    httpClient.patch<GradingScaleEntity>(`${SCALES_URL}/${id}`, data),
    
  deleteScale: (id: string) => httpClient.delete(`${SCALES_URL}/${id}`),
};
