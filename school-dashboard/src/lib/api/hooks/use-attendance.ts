/**
 * Attendance React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceApi } from '../attendance';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  AttendanceQueryDto,
  BulkCheckInDto,
  CheckInDto,
  UpdateAttendanceDto,
} from '@/types/attendance';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

interface AttendanceListQueryOptions {
  enabled?: boolean;
}

// Query Keys - Centralized for cache management
export const attendanceKeys = {
  all: ['attendance'] as const,
  lists: () => [...attendanceKeys.all, 'list'] as const,
  list: (filters: AttendanceQueryDto) => [...attendanceKeys.lists(), filters] as const,
  details: () => [...attendanceKeys.all, 'detail'] as const,
  detail: (id: string) => [...attendanceKeys.details(), id] as const,
  active: () => [...attendanceKeys.all, 'active'] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useAttendanceList(
  params?: AttendanceQueryDto,
  options: AttendanceListQueryOptions = {},
) {
  return useQuery({
    queryKey: attendanceKeys.list(params || {}),
    queryFn: () => attendanceApi.getAll(params).then((res) => res.data),
    enabled: options.enabled ?? true,
  });
}

export function useAttendance(id: string) {
  return useQuery({
    queryKey: attendanceKeys.detail(id),
    queryFn: () => attendanceApi.getById(id).then((res) => res.data.data),
    enabled: !!id,
  });
}

export function useActiveSessions(params?: { schoolId?: string }) {
  return useQuery({
    queryKey: attendanceKeys.active(),
    queryFn: () => attendanceApi.getActiveSessions(params).then((res) => res.data),
    refetchInterval: 30_000,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCheckIn(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('attendance');

  return useMutation({
    mutationFn: (data: CheckInDto) => attendanceApi.checkIn(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.lists() });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.active() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.checkInSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.checkInError'));
      }
    },
  });
}

export function useBulkCheckIn(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('attendance');

  return useMutation({
    mutationFn: (data: BulkCheckInDto) => attendanceApi.bulkCheckIn(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.lists() });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.active() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.checkInSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.checkInError'));
      }
    },
  });
}

export function useUpdateAttendance(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('attendance');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAttendanceDto }) =>
      attendanceApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.lists() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.updateSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.updateError'));
      }
    },
  });
}

export function useDeleteAttendance() {
  const queryClient = useQueryClient();
  const t = useTranslations('attendance');

  return useMutation({
    mutationFn: (id: string) => attendanceApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: attendanceKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}

export function useRestoreAttendance() {
  const queryClient = useQueryClient();
  const t = useTranslations('attendance');

  return useMutation({
    mutationFn: (id: string) => attendanceApi.restore(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: attendanceKeys.lists() });
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.restoreError'));
    },
  });
}
