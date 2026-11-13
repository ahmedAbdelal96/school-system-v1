/**
 * Teacher Subjects React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teacherSubjectsApi } from '../teacher-subjects';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { QueryTeacherSubjectsDto, UpdateTeacherSubjectDto } from '@/types/teacher-subjects';

// ============================================================================
// QUERY KEYS
// ============================================================================

export const teacherSubjectsKeys = {
  all: ['teacher-subjects'] as const,
  lists: () => [...teacherSubjectsKeys.all, 'list'] as const,
  list: (filters: QueryTeacherSubjectsDto) => [...teacherSubjectsKeys.lists(), filters] as const,
  mine: () => [...teacherSubjectsKeys.all, 'mine'] as const,
  details: () => [...teacherSubjectsKeys.all, 'detail'] as const,
  detail: (id: string) => [...teacherSubjectsKeys.details(), id] as const,
  byTeacher: (teacherId: string) => [...teacherSubjectsKeys.all, 'teacher', teacherId] as const,
};

interface TeacherSubjectsQueryOptions {
  enabled?: boolean;
}

// ============================================================================
// QUERIES
// ============================================================================

export function useTeacherSubjectList(params?: QueryTeacherSubjectsDto) {
  return useQuery({
    queryKey: teacherSubjectsKeys.list(params || {}),
    queryFn: () => teacherSubjectsApi.getAll(params).then(res => res.data),
  });
}

export function useTeacherSubject(id: string) {
  return useQuery({
    queryKey: teacherSubjectsKeys.detail(id),
    queryFn: () => teacherSubjectsApi.getById(id).then(res => res.data),
    enabled: !!id,
  });
}

export function useTeacherSubjectsByTeacher(teacherId: string, schoolId?: string) {
  return useQuery({
    queryKey: teacherSubjectsKeys.byTeacher(teacherId),
    queryFn: () => teacherSubjectsApi.getByTeacher(teacherId, schoolId).then(res => res.data),
    enabled: !!teacherId,
  });
}

export function useMyTeacherSubjects(options: TeacherSubjectsQueryOptions = {}) {
  return useQuery({
    queryKey: teacherSubjectsKeys.mine(),
    queryFn: () => teacherSubjectsApi.getMyTeacherSubjects().then((res) => res.data),
    enabled: options.enabled ?? true,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateTeacherSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('teacherSubjects');

  return useMutation({
    mutationFn: teacherSubjectsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teacherSubjectsKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      // Handle known conflict errors (409)
      if (error.response?.status === 409) {
         toast.error(t('errors.assignmentExists'));
      } else {
         toast.error(error.response?.data?.message || t('messages.createError'));
      }
    },
  });
}

export function useUpdateTeacherSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('teacherSubjects');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTeacherSubjectDto }) =>
      teacherSubjectsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: teacherSubjectsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: teacherSubjectsKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useDeleteTeacherSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('teacherSubjects');

  return useMutation({
    mutationFn: teacherSubjectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teacherSubjectsKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}

export function useRestoreTeacherSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('teacherSubjects');

  return useMutation({
    mutationFn: teacherSubjectsApi.restore,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teacherSubjectsKeys.lists() });
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.restoreError'));
    },
  });
}
