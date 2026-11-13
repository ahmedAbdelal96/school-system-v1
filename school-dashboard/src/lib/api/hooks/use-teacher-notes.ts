/**
 * Teacher Notes React Query Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { teacherNotesApi } from '@/lib/api/teacher-notes';
import type { CreateTeacherNoteDto, UpdateTeacherNoteDto, QueryTeacherNotesDto } from '@/types/teacher-notes';

// ─── Query Key Factory ─────────────────────────────────────────────────────

export const teacherNotesKeys = {
  all: ['teacherNotes'] as const,
  lists: () => [...teacherNotesKeys.all, 'list'] as const,
  list: (params?: QueryTeacherNotesDto) => [...teacherNotesKeys.lists(), params] as const,
  details: () => [...teacherNotesKeys.all, 'detail'] as const,
  detail: (id: string) => [...teacherNotesKeys.details(), id] as const,
  student: (studentId: string) => [...teacherNotesKeys.all, 'student', studentId] as const,
  stats: () => [...teacherNotesKeys.all, 'stats'] as const,
};

// ─── Queries ───────────────────────────────────────────────────────────────

export function useTeacherNoteList(params?: QueryTeacherNotesDto) {
  return useQuery({
    queryKey: teacherNotesKeys.list(params),
    queryFn: () => teacherNotesApi.getAll(params),
  });
}

export function useTeacherNote(id: string) {
  return useQuery({
    queryKey: teacherNotesKeys.detail(id),
    queryFn: () => teacherNotesApi.getById(id),
    enabled: !!id,
  });
}

export function useStudentNotes(studentId: string) {
  return useQuery({
    queryKey: teacherNotesKeys.student(studentId),
    queryFn: () => teacherNotesApi.getStudentNotes(studentId),
    enabled: !!studentId,
  });
}

export function useTeacherNoteStats() {
  return useQuery({
    queryKey: teacherNotesKeys.stats(),
    queryFn: teacherNotesApi.getStats,
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Mutations ─────────────────────────────────────────────────────────────

export function useCreateTeacherNote() {
  const qc = useQueryClient();
  const t = useTranslations('teacherNotes');

  return useMutation({
    mutationFn: (data: CreateTeacherNoteDto) => teacherNotesApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: teacherNotesKeys.lists() });
      qc.invalidateQueries({ queryKey: teacherNotesKeys.stats() });
      toast.success(t('success.created'));
    },
    onError: () => {
      toast.error(t('errors.saveFailed'));
    },
  });
}

export function useUpdateTeacherNote(id: string) {
  const qc = useQueryClient();
  const t = useTranslations('teacherNotes');

  return useMutation({
    mutationFn: (data: UpdateTeacherNoteDto) => teacherNotesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: teacherNotesKeys.lists() });
      qc.invalidateQueries({ queryKey: teacherNotesKeys.detail(id) });
      qc.invalidateQueries({ queryKey: teacherNotesKeys.stats() });
      toast.success(t('success.updated'));
    },
    onError: () => {
      toast.error(t('errors.saveFailed'));
    },
  });
}

export function useDeleteTeacherNote() {
  const qc = useQueryClient();
  const t = useTranslations('teacherNotes');

  return useMutation({
    mutationFn: (id: string) => teacherNotesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: teacherNotesKeys.lists() });
      qc.invalidateQueries({ queryKey: teacherNotesKeys.stats() });
      toast.success(t('success.deleted'));
    },
    onError: () => {
      toast.error(t('errors.deleteFailed'));
    },
  });
}
