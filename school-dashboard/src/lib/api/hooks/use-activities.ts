import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { activitiesApi } from '../activities';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { ActivityQueryDto, ActivityRegistrationsQueryDto, ActivityAttendanceQueryDto } from '@/types/activities';

export const activityKeys = {
  all: ['activities'] as const,
  lists: () => [...activityKeys.all, 'list'] as const,
  list: (params: ActivityQueryDto) => [...activityKeys.lists(), params] as const,
  details: () => [...activityKeys.all, 'detail'] as const,
  detail: (id: string) => [...activityKeys.details(), id] as const,
  registrations: (activityId: string, params: ActivityRegistrationsQueryDto) => 
    [...activityKeys.detail(activityId), 'registrations', params] as const,
  attendance: (activityId: string, params: ActivityAttendanceQueryDto) => 
    [...activityKeys.detail(activityId), 'attendance', params] as const,
};

// Queries
export function useActivities(params: ActivityQueryDto = {}) {
  return useQuery({
    queryKey: activityKeys.list(params),
    queryFn: () => activitiesApi.getAll(params),
  });
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: activityKeys.detail(id),
    queryFn: () => activitiesApi.getById(id),
    enabled: !!id,
  });
}

export function useActivityRegistrations(activityId: string, params: ActivityRegistrationsQueryDto = {}) {
  return useQuery({
    queryKey: activityKeys.registrations(activityId, params),
    queryFn: () => activitiesApi.getRegistrations(activityId, params),
    enabled: !!activityId,
  });
}

export function useActivityAttendance(activityId: string, params: ActivityAttendanceQueryDto = {}) {
  return useQuery({
    queryKey: activityKeys.attendance(activityId, params),
    queryFn: () => activitiesApi.getAttendance(activityId, params),
    enabled: !!activityId,
  });
}

// Mutations
export function useCreateActivity() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: activitiesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() });
      toast.success(t('messages.created'));
    },
    onError: (error: any) => {
        toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      activitiesApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() });
      toast.success(t('messages.updated'));
    },
    onError: (error: any) => {
        toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: activitiesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() });
      toast.success(t('messages.deleted'));
    },
    onError: (error: any) => {
        toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useAddSupervisor() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: ({ activityId, data }: { activityId: string; data: any }) => 
      activitiesApi.addSupervisor(activityId, data),
    onSuccess: (_, { activityId }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activityId) });
      toast.success(t('messages.supervisorAdded'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useRemoveSupervisor() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: ({ activityId, teacherId }: { activityId: string; teacherId: string }) => 
      activitiesApi.removeSupervisor(activityId, teacherId),
    onSuccess: (_, { activityId }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activityId) });
      toast.success(t('messages.supervisorRemoved'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useRegisterStudent() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: ({ activityId, data }: { activityId: string; data: any }) => 
      activitiesApi.registerStudent(activityId, data),
    onSuccess: (_, { activityId }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activityId) });
      toast.success(t('messages.studentRegistered'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUnregisterStudent() {
  const queryClient = useQueryClient();
  const t = useTranslations('activities');

  return useMutation({
    mutationFn: ({ activityId, studentId }: { activityId: string; studentId: string }) => 
      activitiesApi.unregisterStudent(activityId, studentId),
    onSuccess: (_, { activityId }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activityId) });
      toast.success(t('messages.studentUnregistered'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}
