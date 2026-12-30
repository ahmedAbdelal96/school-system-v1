/**
 * Grade Levels React Query Hooks
 * Provides synchronized state management for grade levels
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gradeLevelsApi } from '../grade-levels';
import { fetchAllGradeLevels } from '../entity-lookups';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { QueryGradeLevelsDto, CreateGradeLevelDto, UpdateGradeLevelDto, ReorderGradeLevelsDto } from '@/types/grade-levels';

// ============================================================================
// QUERY KEYS
// ============================================================================

export const gradeLevelsKeys = {
  all: ['grade-levels'] as const,
  lists: () => [...gradeLevelsKeys.all, 'list'] as const,
  list: (filters: QueryGradeLevelsDto) => [...gradeLevelsKeys.lists(), filters] as const,
  details: () => [...gradeLevelsKeys.all, 'detail'] as const,
  detail: (id: string) => [...gradeLevelsKeys.details(), id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Fetch paginated list of grade levels
 */
export function useGradeLevelList(params?: QueryGradeLevelsDto) {
  return useQuery({
    queryKey: gradeLevelsKeys.list(params || {}),
    queryFn: () => gradeLevelsApi.getAll(params).then(res => res.data),
  });
}

/** All grade levels (every page) for structural stage pickers. */
export function useAllGradeLevels(
  params?: Omit<QueryGradeLevelsDto, 'page' | 'limit'>,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...gradeLevelsKeys.lists(), 'all-pages', params ?? {}] as const,
    queryFn: async () => {
      const data = await fetchAllGradeLevels(params);
      return { data, total: data.length };
    },
    enabled: options?.enabled ?? true,
  });
}

/**
 * Fetch single grade level by ID
 */
export function useGradeLevel(id: string) {
  return useQuery({
    queryKey: gradeLevelsKeys.detail(id),
    queryFn: () => gradeLevelsApi.getById(id).then(res => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Create new grade level
 */
export function useCreateGradeLevel() {
  const queryClient = useQueryClient();
  const t = useTranslations('gradeLevels');

  return useMutation({
    mutationFn: gradeLevelsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

/**
 * Update existing grade level
 */
export function useUpdateGradeLevel() {
  const queryClient = useQueryClient();
  const t = useTranslations('gradeLevels');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateGradeLevelDto }) =>
      gradeLevelsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

/**
 * Soft delete grade level
 */
export function useDeleteGradeLevel() {
  const queryClient = useQueryClient();
  const t = useTranslations('gradeLevels');

  return useMutation({
    mutationFn: gradeLevelsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      // Check for specific error about active classes/students
      if (error.response?.status === 409) {
        toast.error(t('errors.hasActiveRelations'));
      } else {
        toast.error(error.response?.data?.message || t('messages.deleteError'));
      }
    },
  });
}

/**
 * Restore soft-deleted grade level
 */
export function useRestoreGradeLevel() {
  const queryClient = useQueryClient();
  const t = useTranslations('gradeLevels');

  return useMutation({
    mutationFn: gradeLevelsApi.restore,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.lists() });
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.restoreError'));
    },
  });
}

/**
 * Reorder grade levels
 */
export function useReorderGradeLevels() {
  const queryClient = useQueryClient();
  const t = useTranslations('gradeLevels');

  return useMutation({
    mutationFn: gradeLevelsApi.reorder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gradeLevelsKeys.lists() });
      toast.success(t('messages.reorderSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.reorderError'));
    },
  });
}
