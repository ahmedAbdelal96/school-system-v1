/**
 * Schools React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { schoolsApi } from '../schools';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { CreateSchoolDto, UpdateSchoolDto, QuerySchoolsDto } from '@/types/schools';

// Query Keys
export const schoolsKeys = {
  all: ['schools'] as const,
  lists: () => [...schoolsKeys.all, 'list'] as const,
  list: (filters: QuerySchoolsDto) => [...schoolsKeys.lists(), filters] as const,
  details: () => [...schoolsKeys.all, 'detail'] as const,
  detail: (id: string) => [...schoolsKeys.details(), id] as const,
  stats: (id: string) => [...schoolsKeys.all, 'stats', id] as const,
  emailDomainPolicy: (id: string) => [...schoolsKeys.all, 'email-domain-policy', id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useSchoolList(params?: QuerySchoolsDto) {
  return useQuery({
    queryKey: schoolsKeys.list(params || {}),
    queryFn: () => schoolsApi.getAll(params).then((res) => res.data),
  });
}

export function useSchool(id: string) {
  return useQuery({
    queryKey: schoolsKeys.detail(id),
    queryFn: () => schoolsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useSchoolStats(id: string) {
  return useQuery({
    queryKey: schoolsKeys.stats(id),
    queryFn: () => schoolsApi.getStats(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useSchoolEmailDomainPolicy(id: string) {
  return useQuery({
    queryKey: schoolsKeys.emailDomainPolicy(id),
    queryFn: () => schoolsApi.getEmailDomainPolicy(id).then((res) => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateSchool() {
  const queryClient = useQueryClient();
  const t = useTranslations('schools');

  return useMutation({
    mutationFn: (data: CreateSchoolDto) => schoolsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schoolsKeys.lists() });
      toast.success(t('messages.created'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdateSchool() {
  const queryClient = useQueryClient();
  const t = useTranslations('schools');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSchoolDto }) =>
      schoolsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: schoolsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: schoolsKeys.lists() });
      toast.success(t('messages.updated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeleteSchool() {
  const queryClient = useQueryClient();
  const t = useTranslations('schools');

  return useMutation({
    mutationFn: (id: string) => schoolsApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: schoolsKeys.lists() });
      toast.success(t('messages.deleted'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useRestoreSchool() {
  const queryClient = useQueryClient();
  const t = useTranslations('schools');

  return useMutation({
    mutationFn: (id: string) => schoolsApi.restore(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: schoolsKeys.lists() });
      toast.success(t('messages.restored'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}
