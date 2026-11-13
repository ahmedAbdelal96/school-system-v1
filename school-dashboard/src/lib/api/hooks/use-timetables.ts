/**
 * Timetables React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { timetablesApi } from '../timetables';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { 
  QueryTimetablesDto, 
  CreateTimetableDto, 
  UpdateTimetableDto,
  ConflictCheckDto,
  BulkCreateTimetableDto
} from '@/types/timetable';

// Query Keys
export const timetableKeys = {
  all: ['timetables'] as const,
  lists: () => [...timetableKeys.all, 'list'] as const,
  list: (filters: QueryTimetablesDto) => [...timetableKeys.lists(), filters] as const,
  details: () => [...timetableKeys.all, 'detail'] as const,
  detail: (id: string) => [...timetableKeys.details(), id] as const,
  weekly: () => [...timetableKeys.all, 'weekly'] as const,
  classWeekly: (classId: string, academicYearId?: string, termId?: string) => 
    [...timetableKeys.weekly(), 'class', classId, academicYearId, termId] as const,
  teacherWeekly: (teacherId: string, academicYearId?: string, termId?: string) => 
    [...timetableKeys.weekly(), 'teacher', teacherId, academicYearId, termId] as const,
  conflicts: () => [...timetableKeys.all, 'conflicts'] as const,
};

// =========================================================================
// QUERIES
// =========================================================================

export function useTimetableList(params?: QueryTimetablesDto) {
  return useQuery({
    queryKey: timetableKeys.list(params || {}),
    queryFn: () => timetablesApi.getAll(params).then(res => res.data),
  });
}

export function useTimetable(id: string) {
  return useQuery({
    queryKey: timetableKeys.detail(id),
    queryFn: () => timetablesApi.getById(id).then(res => res.data),
    enabled: !!id,
  });
}

export function useClassTimetable(classId: string, academicYearId?: string, termId?: string) {
  return useQuery({
    queryKey: timetableKeys.classWeekly(classId, academicYearId, termId),
    queryFn: () => timetablesApi.getClassWeekly(classId, academicYearId, termId).then(res => res.data),
    enabled: !!classId,
  });
}

export function useTeacherTimetable(teacherId: string, academicYearId?: string, termId?: string) {
  return useQuery({
    queryKey: timetableKeys.teacherWeekly(teacherId, academicYearId, termId),
    queryFn: () => timetablesApi.getTeacherWeekly(teacherId, academicYearId, termId).then(res => res.data),
    enabled: !!teacherId,
  });
}

// =========================================================================
// MUTATIONS
// =========================================================================

export function useCreateTimetable() {
  const queryClient = useQueryClient();
  const t = useTranslations('timetables');

  return useMutation({
    mutationFn: timetablesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

export function useUpdateTimetable() {
  const queryClient = useQueryClient();
  const t = useTranslations('timetables');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTimetableDto }) =>
      timetablesApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useDeleteTimetable() {
  const queryClient = useQueryClient();
  const t = useTranslations('timetables');

  return useMutation({
    mutationFn: timetablesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}

export function useBulkCreateTimetable() {
  const queryClient = useQueryClient();
  const t = useTranslations('timetables');

  return useMutation({
    mutationFn: timetablesApi.bulkCreate,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
      toast.success(t('messages.bulkCreateSuccess', { count: data.data.created }));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

export function useCheckConflicts() {
  return useMutation({
    mutationFn: timetablesApi.checkConflicts,
  });
}
