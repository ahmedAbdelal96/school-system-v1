/**
 * Exams React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { examApi } from '../exam';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  ExamQueryDto,
  ExamListResponse,
  ExamEntity,
  UpdateExamDto,
  RecordSingleResultDto,
  RecordBulkResultDto,
  TeacherExamQueryDto,
  TeacherCreateExamDto,
  TeacherUpdateExamDto,
} from '@/types/exam';

// ============================================================================
// QUERY KEYS
// ============================================================================

export const examKeys = {
  all: ['exams'] as const,
  lists: () => [...examKeys.all, 'list'] as const,
  list: (filters: ExamQueryDto) => [...examKeys.lists(), filters] as const,
  details: () => [...examKeys.all, 'detail'] as const,
  detail: (id: string) => [...examKeys.details(), id] as const,
  upcomingClass: (classId: string) => [...examKeys.all, 'upcoming', 'class', classId] as const,
  upcomingStudent: (studentId: string) => [...examKeys.all, 'upcoming', 'student', studentId] as const,
  results: (examId: string) => [...examKeys.detail(examId), 'results'] as const,
  statistics: (examId: string) => [...examKeys.detail(examId), 'statistics'] as const,
  teacherLists: () => [...examKeys.all, 'teacher', 'list'] as const,
  teacherList: (filters: TeacherExamQueryDto) => [...examKeys.teacherLists(), filters] as const,
  teacherDetails: () => [...examKeys.all, 'teacher', 'detail'] as const,
  teacherDetail: (id: string) => [...examKeys.teacherDetails(), id] as const,
  teacherResults: (examId: string) => [...examKeys.all, 'teacher', 'results', examId] as const,
  teacherStatistics: (examId: string) => [...examKeys.all, 'teacher', 'statistics', examId] as const,
};

function buildFallbackMeta(params?: ExamQueryDto) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 10;
  return {
    total: 0,
    page,
    limit,
    totalPages: 0,
  };
}

function normalizeExamListResponse(raw: any, params?: ExamQueryDto): ExamListResponse {
  const payload = raw?.data ?? raw;
  const fallbackMeta = buildFallbackMeta(params);

  // Case 1: payload already is array
  if (Array.isArray(payload)) {
    return {
      data: payload as ExamEntity[],
      meta: {
        ...fallbackMeta,
        total: payload.length,
        totalPages: Math.ceil(payload.length / fallbackMeta.limit) || 1,
      },
    };
  }

  // Case 2: standard paginated { data: [], meta: {} }
  if (Array.isArray(payload?.data)) {
    return {
      data: payload.data as ExamEntity[],
      meta: payload.meta ?? fallbackMeta,
    };
  }

  // Case 2.1: backend paginated shape { exams: [], meta: {} }
  if (Array.isArray(payload?.exams)) {
    return {
      data: payload.exams as ExamEntity[],
      meta: payload.meta ?? fallbackMeta,
    };
  }

  // Case 3: alternative wrappers { items: [], pagination: {} }
  if (Array.isArray(payload?.items)) {
    return {
      data: payload.items as ExamEntity[],
      meta: payload.pagination ?? payload.meta ?? fallbackMeta,
    };
  }

  return {
    data: [],
    meta: fallbackMeta,
  };
}

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Fetch paginated exams list with filters
 */
export function useExamList(params?: ExamQueryDto, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: examKeys.list(params || {}),
    queryFn: async () => {
      const response = await examApi.getAll(params);
      return normalizeExamListResponse(response, params);
    },
    enabled: options?.enabled,
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useTeacherExamList(params?: TeacherExamQueryDto, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: examKeys.teacherList(params || {}),
    queryFn: async () => {
      const response = await examApi.getTeacherAll(params);
      return normalizeExamListResponse(response, params);
    },
    enabled: options?.enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * Fetch single exam by ID
 */
export function useExam(id: string) {
  return useQuery({
    queryKey: examKeys.detail(id),
    queryFn: () => examApi.getById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useTeacherExam(id: string) {
  return useQuery({
    queryKey: examKeys.teacherDetail(id),
    queryFn: () => examApi.getTeacherById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Fetch upcoming exams for a class
 */
export function useUpcomingExamsByClass(classId: string) {
  return useQuery({
    queryKey: examKeys.upcomingClass(classId),
    queryFn: () => examApi.getUpcomingByClass(classId),
    enabled: !!classId,
  });
}

export function useTeacherExamStatistics(examId: string) {
  return useQuery({
    queryKey: examKeys.teacherStatistics(examId),
    queryFn: () => examApi.getTeacherExamStatistics(examId),
    enabled: !!examId,
  });
}

export function useTeacherExamResults(examId: string) {
  return useQuery({
    queryKey: examKeys.teacherResults(examId),
    queryFn: () => examApi.getTeacherExamResults(examId),
    enabled: !!examId,
  });
}

/**
 * Fetch upcoming exams for a student
 */
export function useUpcomingExamsByStudent(studentId: string) {
  return useQuery({
    queryKey: examKeys.upcomingStudent(studentId),
    queryFn: () => examApi.getUpcomingByStudent(studentId),
    enabled: !!studentId,
  });
}

/**
 * Fetch exam results
 */
export function useExamResults(examId: string) {
  return useQuery({
    queryKey: examKeys.results(examId),
    queryFn: () => examApi.getExamResults(examId),
    enabled: !!examId,
  });
}

/**
 * Fetch exam statistics
 */
export function useExamStatistics(examId: string) {
  return useQuery({
    queryKey: examKeys.statistics(examId),
    queryFn: () => examApi.getExamStatistics(examId),
    enabled: !!examId,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Create new exam
 */
export function useCreateExam() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: examApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: examKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

export function useCreateTeacherExam() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: (data: TeacherCreateExamDto) => examApi.createTeacher(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: examKeys.teacherLists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

/**
 * Update exam
 */
export function useUpdateExam() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateExamDto }) =>
      examApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: examKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: examKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useUpdateTeacherExam() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: TeacherUpdateExamDto }) =>
      examApi.updateTeacher(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: examKeys.teacherDetail(variables.id) });
      queryClient.invalidateQueries({ queryKey: examKeys.teacherLists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

/**
 * Delete exam
 */
export function useDeleteExam() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: examApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: examKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      const message = error.response?.data?.message;
      
      // Check for "cannot delete" error
      if (message?.toLowerCase().includes('results')) {
        toast.error(t('errors.cannotDeleteWithResults'));
      } else {
        toast.error(message || t('messages.deleteError'));
      }
    },
  });
}

/**
 * Record single result
 */
export function useRecordSingleResult() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: ({ examId, data }: { examId: string; data: RecordSingleResultDto }) =>
      examApi.recordSingleResult(examId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: examKeys.results(variables.examId) });
      queryClient.invalidateQueries({ queryKey: examKeys.statistics(variables.examId) });
      toast.success(t('messages.resultRecorded'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.resultError'));
    },
  });
}

/**
 * Record bulk results
 */
export function useRecordBulkResults() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: ({ examId, data }: { examId: string; data: RecordBulkResultDto }) =>
      examApi.recordBulkResults(examId, data),
    onSuccess: (response, variables) => {
      const result = response.data;
      queryClient.invalidateQueries({ queryKey: examKeys.results(variables.examId) });
      queryClient.invalidateQueries({ queryKey: examKeys.statistics(variables.examId) });
      
      // Custom toast with summary
      toast.success(
        t('messages.bulkResultsSuccess', {
          success: result.successCount,
          total: result.successCount + result.failedCount,
        })
      );
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.bulkResultsError'));
    },
  });
}

export function useTeacherRecordBulkResults() {
  const queryClient = useQueryClient();
  const t = useTranslations('exams');

  return useMutation({
    mutationFn: ({ examId, data }: { examId: string; data: RecordBulkResultDto }) =>
      examApi.recordTeacherBulkResults(examId, data),
    onSuccess: (response, variables) => {
      const result = response.data;
      queryClient.invalidateQueries({ queryKey: examKeys.teacherResults(variables.examId) });
      queryClient.invalidateQueries({ queryKey: examKeys.teacherStatistics(variables.examId) });
      toast.success(
        t('messages.bulkResultsSuccess', {
          success: result.successCount,
          total: result.successCount + result.failedCount,
        }),
      );
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.bulkResultsError'));
    },
  });
}
