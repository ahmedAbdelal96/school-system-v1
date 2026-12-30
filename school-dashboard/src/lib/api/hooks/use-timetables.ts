/**
 * Timetables React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { timetablesApi } from '../timetables';
import { fetchAllTimetables } from '../entity-lookups';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { 
  QueryTimetablesDto, 
  CreateTimetableDto, 
  UpdateTimetableDto,
  ConflictCheckDto,
  BulkCreateTimetableDto,
  TimetableEntity,
  DatedSubstitution,
  CreateSubstitutionDto,
  CloneTimetableDto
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

/** All timetable entries matching a scoped filter (every page). */
export function useAllTimetables(
  params?: Omit<QueryTimetablesDto, 'page' | 'limit'>,
) {
  return useQuery({
    queryKey: [...timetableKeys.lists(), 'all-pages', params ?? {}] as const,
    queryFn: async () => {
      const data = await fetchAllTimetables(params as Record<string, unknown>);
      return { data, total: data.length };
    },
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

// =========================================================================
// DATED SUBSTITUTION OVERLAY + CLONE (wave 0)
// =========================================================================

export function useSubstitutions(from: string, to: string) {
  return useQuery({
    queryKey: [...timetableKeys.all, 'substitutions', from, to] as const,
    queryFn: () => timetablesApi.getSubstitutions(from, to),
    enabled: !!from && !!to,
  });
}

export function useSubstituteCandidates(
  lesson: TimetableEntity | null,
  date: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...timetableKeys.all, 'substitute-candidates', lesson?.id, date] as const,
    queryFn: () => timetablesApi.getSubstituteCandidates(lesson as TimetableEntity, date),
    enabled: enabled && !!lesson && !!date,
  });
}

export function useCreateSubstitution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, data }: { lessonId: string; data: CreateSubstitutionDto }) =>
      timetablesApi.createSubstitution(lessonId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
}

export function useCancelSubstitution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (substitution: DatedSubstitution) =>
      timetablesApi.cancelSubstitution(substitution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
}

export function useCloneTimetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CloneTimetableDto) => timetablesApi.clone(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.all });
    },
  });
}

/** «حصتي الآن» for prefilled attendance / grade-entry context. */
export function useMyCurrentLesson(enabled = true) {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return useQuery({
    queryKey: [...timetableKeys.all, 'my-current-lesson', date, time] as const,
    queryFn: () => timetablesApi.getMyCurrentLesson(date, time),
    enabled,
    staleTime: 60_000,
  });
}
