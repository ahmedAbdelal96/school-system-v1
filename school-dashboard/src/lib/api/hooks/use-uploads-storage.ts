import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { uploadsStorageApi } from '../uploads-storage';
import type { QueryUploadsDto, UploadFilePayload } from '@/types/uploads-storage';

export const uploadsStorageKeys = {
  all: ['uploads-storage'] as const,
  list: () => [...uploadsStorageKeys.all, 'list'] as const,
  listWithFilters: (filters: QueryUploadsDto) => [...uploadsStorageKeys.list(), filters] as const,
  stats: () => [...uploadsStorageKeys.all, 'stats'] as const,
};

export function useUploadsList(params?: QueryUploadsDto) {
  return useQuery({
    queryKey: uploadsStorageKeys.listWithFilters(params || {}),
    queryFn: async () => {
      const response = await uploadsStorageApi.getUploads(params);
      const responseBody: any = response.data;
      const payload: any = responseBody?.data?.data ? responseBody.data : responseBody;

      return {
        data: Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [],
        meta: payload?.meta || {
          total: 0,
          page: params?.page ?? 1,
          limit: params?.limit ?? 10,
          totalPages: 1,
        },
      };
    },
  });
}

export function useUploadsStats() {
  return useQuery({
    queryKey: uploadsStorageKeys.stats(),
    queryFn: async () => {
      const response = await uploadsStorageApi.getStats();
      return (response.data as any)?.data ?? response.data;
    },
    staleTime: 30_000,
  });
}

export function useUploadFile() {
  const t = useTranslations('uploadsStorage');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UploadFilePayload) => uploadsStorageApi.uploadFile(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.list() }),
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.stats() }),
      ]);
      toast.success(t('messages.uploadSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.uploadError'));
    },
  });
}

export function useDeleteUpload() {
  const t = useTranslations('uploadsStorage');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => uploadsStorageApi.deleteUpload(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.list() }),
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.stats() }),
      ]);
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.deleteError'));
    },
  });
}

export function useHardDeleteUpload() {
  const t = useTranslations('uploadsStorage');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => uploadsStorageApi.hardDeleteUpload(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.list() }),
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.stats() }),
      ]);
      toast.success(t('messages.hardDeleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.hardDeleteError'));
    },
  });
}

export function useRestoreUpload() {
  const t = useTranslations('uploadsStorage');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => uploadsStorageApi.restoreUpload(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.list() }),
        queryClient.invalidateQueries({ queryKey: uploadsStorageKeys.stats() }),
      ]);
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.restoreError'));
    },
  });
}
