/**
 * Homework React Query Hooks
 * 
 * Custom hooks for managing homework data using React Query.
 * These hooks provide:
 * - Automatic caching and background refetching
 * - Optimistic updates
 * - Error handling
 * - Loading states
 * - Query invalidation on mutations
 * 
 * @module lib/api/hooks/use-homework
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { homeworkApi } from '../homework';
import type {
  HomeworkQueryDto,
  SubmissionQueryDto,
  CreateHomeworkDto,
  UpdateHomeworkDto,
  SubmitHomeworkDto,
  GradeSubmissionDto,
  BulkGradeDto,
  TeacherHomeworkQueryDto,
} from '@/types/homework';

/**
 * Query Keys Factory
 * Centralized query key management for consistent cache invalidation
 */
export const homeworkKeys = {
  all: ['homework'] as const,
  teacher: {
    all: ['homework', 'teacher'] as const,
    lists: () => [...homeworkKeys.teacher.all, 'list'] as const,
    list: (params: TeacherHomeworkQueryDto) =>
      [...homeworkKeys.teacher.lists(), params] as const,
    stats: () => [...homeworkKeys.teacher.all, 'stats'] as const,
    detail: (id: string) => [...homeworkKeys.teacher.all, 'detail', id] as const,
    submissions: (homeworkId: string, params?: SubmissionQueryDto) =>
      [...homeworkKeys.teacher.all, 'submissions', homeworkId, params] as const,
    ungraded: () => [...homeworkKeys.teacher.all, 'ungraded'] as const,
  },
  lists: () => [...homeworkKeys.all, 'list'] as const,
  list: (params: HomeworkQueryDto) => [...homeworkKeys.lists(), params] as const,
  details: () => [...homeworkKeys.all, 'detail'] as const,
  detail: (id: string) => [...homeworkKeys.details(), id] as const,
  stats: () => [...homeworkKeys.all, 'stats'] as const,
  byClass: (classId: string) => [...homeworkKeys.all, 'class', classId] as const,
  byStudent: (studentId: string) => [...homeworkKeys.all, 'student', studentId] as const,
  upcoming: (studentId: string) => [...homeworkKeys.all, 'upcoming', studentId] as const,
  overdue: (studentId: string) => [...homeworkKeys.all, 'overdue', studentId] as const,
  submissions: (homeworkId: string, params?: SubmissionQueryDto) =>
    [...homeworkKeys.all, 'submissions', homeworkId, params] as const,
  ungraded: () => [...homeworkKeys.all, 'ungraded'] as const,
  studentSubmissions: (studentId: string) =>
    [...homeworkKeys.all, 'student-submissions', studentId] as const,
};

// ==================== Query Hooks ====================

/**
 * Get paginated list of homework
 */
export function useHomeworkList(params?: HomeworkQueryDto) {
  return useQuery({
    queryKey: homeworkKeys.list(params || {}),
    queryFn: () => homeworkApi.getAll(params),
  });
}

/**
 * Get paginated list of homework assigned to the authenticated teacher
 */
export function useTeacherHomeworkList(params?: TeacherHomeworkQueryDto) {
  return useQuery({
    queryKey: homeworkKeys.teacher.list(params || {}),
    queryFn: () => homeworkApi.getTeacherHomework(params),
  });
}

/**
 * Get single homework details
 */
export function useHomeworkDetails(id: string) {
  return useQuery({
    queryKey: homeworkKeys.detail(id),
    queryFn: () => homeworkApi.getById(id),
    enabled: !!id,
  });
}

/**
 * Get single homework owned by the authenticated teacher
 */
export function useTeacherHomework(id: string) {
  return useQuery({
    queryKey: homeworkKeys.teacher.detail(id),
    queryFn: () => homeworkApi.getTeacherHomeworkById(id),
    enabled: !!id,
  });
}

/**
 * Get homework statistics
 */
export function useHomeworkStats() {
  return useQuery({
    queryKey: homeworkKeys.stats(),
    queryFn: () => homeworkApi.getStats(),
  });
}

/**
 * Get homework statistics for the authenticated teacher
 */
export function useTeacherHomeworkStats() {
  return useQuery({
    queryKey: homeworkKeys.teacher.stats(),
    queryFn: () => homeworkApi.getTeacherHomeworkStats(),
  });
}

/**
 * Get homework by class
 */
export function useClassHomework(classId: string) {
  return useQuery({
    queryKey: homeworkKeys.byClass(classId),
    queryFn: () => homeworkApi.getByClass(classId),
    enabled: !!classId,
  });
}

/**
 * Get homework by student
 */
export function useStudentHomework(studentId: string) {
  return useQuery({
    queryKey: homeworkKeys.byStudent(studentId),
    queryFn: () => homeworkApi.getByStudent(studentId),
    enabled: !!studentId,
  });
}

/**
 * Get upcoming homework for student
 */
export function useUpcomingHomework(studentId: string) {
  return useQuery({
    queryKey: homeworkKeys.upcoming(studentId),
    queryFn: () => homeworkApi.getUpcoming(studentId),
    enabled: !!studentId,
  });
}

/**
 * Get overdue homework for student
 */
export function useOverdueHomework(studentId: string) {
  return useQuery({
    queryKey: homeworkKeys.overdue(studentId),
    queryFn: () => homeworkApi.getOverdue(studentId),
    enabled: !!studentId,
  });
}

/**
 * Get submissions for a homework
 */
export function useHomeworkSubmissions(homeworkId: string, params?: SubmissionQueryDto) {
  return useQuery({
    queryKey: homeworkKeys.submissions(homeworkId, params),
    queryFn: () => homeworkApi.getSubmissions(homeworkId, params),
    enabled: !!homeworkId,
  });
}

/**
 * Get submissions for homework owned by the authenticated teacher
 */
export function useTeacherHomeworkSubmissions(homeworkId: string, params?: SubmissionQueryDto) {
  return useQuery({
    queryKey: homeworkKeys.teacher.submissions(homeworkId, params),
    queryFn: () => homeworkApi.getTeacherHomeworkSubmissions(homeworkId, params),
    enabled: !!homeworkId,
  });
}

/**
 * Get ungraded submissions for current teacher
 */
export function useUngradedSubmissions() {
  return useQuery({
    queryKey: homeworkKeys.ungraded(),
    queryFn: () => homeworkApi.getUngradedSubmissions(),
  });
}

/**
 * Get ungraded submissions for the authenticated teacher
 */
export function useTeacherUngradedSubmissions() {
  return useQuery({
    queryKey: homeworkKeys.teacher.ungraded(),
    queryFn: () => homeworkApi.getTeacherUngradedSubmissions(),
  });
}

/**
 * Get all submissions by a student
 */
export function useStudentSubmissions(studentId: string) {
  return useQuery({
    queryKey: homeworkKeys.studentSubmissions(studentId),
    queryFn: () => homeworkApi.getStudentSubmissions(studentId),
    enabled: !!studentId,
  });
}

// ==================== Mutation Hooks ====================

/**
 * Create new homework
 */
export function useCreateHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: CreateHomeworkDto) => homeworkApi.create(data),
    onSuccess: () => {
      toast.success(t('success.created'));
      // Invalidate all homework lists to refetch with new data
      queryClient.invalidateQueries({ queryKey: homeworkKeys.lists() });
      queryClient.invalidateQueries({ queryKey: homeworkKeys.stats() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Create new homework as the authenticated teacher
 */
export function useCreateTeacherHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: CreateHomeworkDto) => homeworkApi.createTeacherHomework(data),
    onSuccess: () => {
      toast.success(t('success.created'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Update existing homework
 */
export function useUpdateHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateHomeworkDto }) =>
      homeworkApi.update(id, data),
    onSuccess: (updatedHomework) => {
      toast.success(t('success.updated'));
      // Invalidate specific homework detail and all lists
      queryClient.invalidateQueries({ queryKey: homeworkKeys.detail(updatedHomework.data.id) });
      queryClient.invalidateQueries({ queryKey: homeworkKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Update homework as the authenticated teacher
 */
export function useUpdateTeacherHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateHomeworkDto }) =>
      homeworkApi.updateTeacherHomework(id, data),
    onSuccess: () => {
      toast.success(t('success.updated'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Delete homework
 */
export function useDeleteHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (id: string) => homeworkApi.delete(id),
    onSuccess: () => {
      toast.success(t('success.deleted'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.lists() });
      queryClient.invalidateQueries({ queryKey: homeworkKeys.stats() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Delete homework as the authenticated teacher
 */
export function useDeleteTeacherHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (id: string) => homeworkApi.deleteTeacherHomework(id),
    onSuccess: () => {
      toast.success(t('success.deleted'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Submit homework (student)
 */
export function useSubmitHomework() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ homeworkId, data }: { homeworkId: string; data: SubmitHomeworkDto }) =>
      homeworkApi.submit(homeworkId, data),
    onSuccess: (_, variables) => {
      toast.success(t('success.submitted'));
      // Invalidate homework detail and student's homework lists
      queryClient.invalidateQueries({ queryKey: homeworkKeys.detail(variables.homeworkId) });
      queryClient.invalidateQueries({ queryKey: homeworkKeys.submissions(variables.homeworkId) });
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all }); // Refresh all student views
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Grade a submission (teacher)
 */
export function useGradeSubmission() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ submissionId, data }: { submissionId: string; data: GradeSubmissionDto }) =>
      homeworkApi.gradeSubmission(submissionId, data),
    onSuccess: () => {
      toast.success(t('success.graded'));
      // Invalidate submissions and ungraded lists
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Grade a submission as the authenticated teacher
 */
export function useGradeTeacherHomeworkSubmission() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ submissionId, data }: { submissionId: string; data: GradeSubmissionDto }) =>
      homeworkApi.gradeTeacherHomeworkSubmission(submissionId, data),
    onSuccess: () => {
      toast.success(t('success.graded'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Update existing grade
 */
export function useUpdateGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ submissionId, data }: { submissionId: string; data: GradeSubmissionDto }) =>
      homeworkApi.updateGrade(submissionId, data),
    onSuccess: () => {
      toast.success(t('success.updated'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Remove grade from submission
 */
export function useRemoveGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (submissionId: string) => homeworkApi.removeGrade(submissionId),
    onSuccess: () => {
      toast.success(t('success.deleted'));
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

/**
 * Bulk grade multiple submissions
 */
export function useBulkGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ homeworkId, data }: { homeworkId: string; data: BulkGradeDto }) =>
      homeworkApi.bulkGrade(homeworkId, data),
    onSuccess: (result) => {
      const successCount = result.data.success;
      const failedCount = result.data.failed;
      
      if (failedCount === 0) {
        toast.success(`${t('success.bulkGraded')} (${successCount})`);
      } else {
        toast.warning(
          `${successCount} ${t('success.graded')}, ${failedCount} ${t('errors.failed')}`,
        );
      }
      
      queryClient.invalidateQueries({ queryKey: homeworkKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}
