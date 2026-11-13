/**
 * Academic Calendar React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { academicCalendarApi } from '../academic-calendar';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { CalendarEventQueryDto, CreateCalendarEventDto, UpdateCalendarEventDto } from '@/types/academic-calendar';

// Query Keys
export const calendarKeys = {
  all: ['academic-calendar'] as const,
  lists: () => [...calendarKeys.all, 'list'] as const,
  list: (filters: CalendarEventQueryDto) => [...calendarKeys.lists(), filters] as const,
  details: () => [...calendarKeys.all, 'detail'] as const,
  detail: (id: string) => [...calendarKeys.details(), id] as const,
};

// QUERIES

export function useCalendarEvents(params?: CalendarEventQueryDto) {
  return useQuery({
    queryKey: calendarKeys.list(params || {}),
    queryFn: () => academicCalendarApi.getAll(params),
  });
}

export function useCalendarEvent(id: string) {
  return useQuery({
    queryKey: calendarKeys.detail(id),
    queryFn: () => academicCalendarApi.getById(id),
    enabled: !!id,
  });
}

// MUTATIONS

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: (data: CreateCalendarEventDto) => academicCalendarApi.create(data),
    onSuccess: () => {
      toast.success(t('messages.createSuccess'));
      queryClient.invalidateQueries({ queryKey: calendarKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCalendarEventDto }) => 
      academicCalendarApi.update(id, data),
    onSuccess: () => {
      toast.success(t('messages.updateSuccess'));
      queryClient.invalidateQueries({ queryKey: calendarKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: (id: string) => academicCalendarApi.delete(id),
    onSuccess: () => {
      toast.success(t('messages.deleteSuccess'));
      queryClient.invalidateQueries({ queryKey: calendarKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}
