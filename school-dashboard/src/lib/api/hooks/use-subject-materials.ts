/**
 * Subject Materials React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subjectMaterialsApi } from '../subject-materials';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  QuerySubjectMaterialsDto,
  CreateSubjectMaterialDto,
  UpdateSubjectMaterialDto,
} from '@/types/subject-materials';

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const subjectMaterialsKeys = {
  all: ['subject-materials'] as const,
  lists: () => [...subjectMaterialsKeys.all, 'list'] as const,
  list: (filters: QuerySubjectMaterialsDto) => [...subjectMaterialsKeys.lists(), filters] as const,
  details: () => [...subjectMaterialsKeys.all, 'detail'] as const,
  detail: (id: string) => [...subjectMaterialsKeys.details(), id] as const,
  myMaterials: (params?: object) => [...subjectMaterialsKeys.all, 'my-materials', params] as const,
  classMaterials: (classId: string) => [...subjectMaterialsKeys.all, 'class', classId] as const,
  stats: () => [...subjectMaterialsKeys.all, 'stats'] as const,
  topViewed: () => [...subjectMaterialsKeys.all, 'top-viewed'] as const,
  topDownloaded: () => [...subjectMaterialsKeys.all, 'top-downloaded'] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useSubjectMaterialList(params?: QuerySubjectMaterialsDto) {
  return useQuery({
    queryKey: subjectMaterialsKeys.list(params || {}),
    queryFn: () => subjectMaterialsApi.getAll(params).then((res) => res.data),
  });
}

export function useSubjectMaterial(id: string) {
  return useQuery({
    queryKey: subjectMaterialsKeys.detail(id),
    queryFn: () => subjectMaterialsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useMyMaterials(params?: QuerySubjectMaterialsDto) {
  return useQuery({
    queryKey: subjectMaterialsKeys.myMaterials(params),
    queryFn: () => subjectMaterialsApi.getMyMaterials(params).then((res) => res.data),
  });
}

export function useClassMaterials(classId: string, params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: subjectMaterialsKeys.classMaterials(classId),
    queryFn: () => subjectMaterialsApi.getByClass(classId, params).then((res) => res.data),
    enabled: !!classId,
  });
}

export function useSchoolMaterialStats() {
  return useQuery({
    queryKey: subjectMaterialsKeys.stats(),
    queryFn: () => subjectMaterialsApi.getSchoolStats().then((res) => res.data),
  });
}

export function useTopViewedMaterials(limit?: number) {
  return useQuery({
    queryKey: subjectMaterialsKeys.topViewed(),
    queryFn: () => subjectMaterialsApi.getTopViewed(limit).then((res) => res.data),
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateSubjectMaterial() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjectMaterials');

  return useMutation({
    mutationFn: (data: CreateSubjectMaterialDto) =>
      subjectMaterialsApi.create(data).then((res) => res.data),
    onSuccess: () => {
      toast.success(t('messages.created'));
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.myMaterials() });
    },
    onError: () => {
      toast.error(t('messages.createError'));
    },
  });
}

export function useUpdateSubjectMaterial() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjectMaterials');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSubjectMaterialDto }) =>
      subjectMaterialsApi.update(id, data).then((res) => res.data),
    onSuccess: (_, { id }) => {
      toast.success(t('messages.updated'));
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.myMaterials() });
    },
    onError: () => {
      toast.error(t('messages.updateError'));
    },
  });
}

export function useDeleteSubjectMaterial() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjectMaterials');

  return useMutation({
    mutationFn: (id: string) => subjectMaterialsApi.delete(id),
    onSuccess: () => {
      toast.success(t('messages.deleted'));
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.myMaterials() });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.stats() });
    },
    onError: () => {
      toast.error(t('messages.deleteError'));
    },
  });
}

export function useToggleVisibility() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjectMaterials');

  return useMutation({
    mutationFn: ({ id, isVisible }: { id: string; isVisible: boolean }) =>
      subjectMaterialsApi.toggleVisibility(id, isVisible).then((res) => res.data),
    onSuccess: () => {
      toast.success(t('messages.visibilityUpdated'));
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: subjectMaterialsKeys.myMaterials() });
    },
    onError: () => {
      toast.error(t('messages.visibilityError'));
    },
  });
}

export function useTrackDownload() {
  return useMutation({
    mutationFn: (id: string) => subjectMaterialsApi.trackDownload(id),
    // Silent — no toast for download tracking
  });
}
