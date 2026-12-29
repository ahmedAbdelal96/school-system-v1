/**
 * Medical Records React Query Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { medicalRecordsApi } from '@/lib/api/medical-records';
import type { QueryMedicalRecordsDto, CreateMedicalRecordDto, UpdateMedicalRecordDto } from '@/types/medical-records';

// ─── Query Key Factory ─────────────────────────────────────────────────────

export const medicalRecordsKeys = {
  all: ['medicalRecords'] as const,
  lists: () => [...medicalRecordsKeys.all, 'list'] as const,
  list: (params?: QueryMedicalRecordsDto) => [...medicalRecordsKeys.lists(), params] as const,
  details: () => [...medicalRecordsKeys.all, 'detail'] as const,
  detail: (id: string) => [...medicalRecordsKeys.details(), id] as const,
  studentRecords: (studentId: string, params?: QueryMedicalRecordsDto) => [...medicalRecordsKeys.all, 'student', studentId, params] as const,
  studentSummary: (studentId: string) => [...medicalRecordsKeys.all, 'summary', studentId] as const,
  childRecords: (childId: string, params?: QueryMedicalRecordsDto) => [...medicalRecordsKeys.all, 'child', childId, params] as const,
  childSummary: (childId: string) => [...medicalRecordsKeys.all, 'childSummary', childId] as const,
  stats: () => [...medicalRecordsKeys.all, 'stats'] as const,
};

// ─── List / Detail ─────────────────────────────────────────────────────────

export function useMedicalRecordList(params?: QueryMedicalRecordsDto) {
  return useQuery({
    queryKey: medicalRecordsKeys.list(params),
    queryFn: () => medicalRecordsApi.getAll({ ...params, includeStudent: true }),
  });
}

export function useMedicalRecord(id: string) {
  return useQuery({
    queryKey: medicalRecordsKeys.detail(id),
    queryFn: () => medicalRecordsApi.getById(id),
    enabled: !!id,
  });
}

// ─── Student-specific ─────────────────────────────────────────────────────

export function useStudentMedicalRecords(studentId: string, params?: QueryMedicalRecordsDto) {
  return useQuery({
    queryKey: medicalRecordsKeys.studentRecords(studentId, params),
    queryFn: () => medicalRecordsApi.getStudentRecords(studentId, params),
    enabled: !!studentId,
  });
}

export function useStudentMedicalSummary(studentId: string) {
  return useQuery({
    queryKey: medicalRecordsKeys.studentSummary(studentId),
    queryFn: () => medicalRecordsApi.getStudentSummary(studentId),
    enabled: !!studentId,
  });
}

// ─── Stats ─────────────────────────────────────────────────────────────────

export function useMedicalStats() {
  return useQuery({
    queryKey: medicalRecordsKeys.stats(),
    queryFn: medicalRecordsApi.getStats,
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Parent hooks ──────────────────────────────────────────────────────────

export function useChildMedicalRecords(childId: string, params?: QueryMedicalRecordsDto) {
  return useQuery({
    queryKey: medicalRecordsKeys.childRecords(childId, params),
    queryFn: () => medicalRecordsApi.getChildRecords(childId, params),
    enabled: !!childId,
  });
}

export function useChildMedicalSummary(childId: string) {
  return useQuery({
    queryKey: medicalRecordsKeys.childSummary(childId),
    queryFn: () => medicalRecordsApi.getChildSummary(childId),
    enabled: !!childId,
  });
}

// ─── Mutations ─────────────────────────────────────────────────────────────

export function useCreateMedicalRecord() {
  const qc = useQueryClient();
  const t = useTranslations('medicalRecords');

  return useMutation({
    mutationFn: (data: CreateMedicalRecordDto) => medicalRecordsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.lists() });
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.stats() });
      toast.success(t('success.created'));
    },
    onError: () => {
      toast.error(t('errors.saveFailed'));
    },
  });
}

export function useUpdateMedicalRecord(id: string) {
  const qc = useQueryClient();
  const t = useTranslations('medicalRecords');

  return useMutation({
    mutationFn: (data: UpdateMedicalRecordDto) => medicalRecordsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.lists() });
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.detail(id) });
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.stats() });
      toast.success(t('success.updated'));
    },
    onError: () => {
      toast.error(t('errors.saveFailed'));
    },
  });
}

export function useDeleteMedicalRecord() {
  const qc = useQueryClient();
  const t = useTranslations('medicalRecords');

  return useMutation({
    mutationFn: (id: string) => medicalRecordsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.lists() });
      qc.invalidateQueries({ queryKey: medicalRecordsKeys.stats() });
      toast.success(t('success.deleted'));
    },
    onError: () => {
      toast.error(t('errors.deleteFailed'));
    },
  });
}
