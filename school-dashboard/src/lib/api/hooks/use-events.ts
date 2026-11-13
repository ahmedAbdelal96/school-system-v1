import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi } from '../events';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  EventQueryDto,
  CreateEventDto,
  UpdateEventDto,
  RsvpDto,
  EventListResponse,
  EventEntity,
} from '@/types/events';

// Query Keys
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (filters: EventQueryDto) => [...eventKeys.lists(), filters] as const,
  calendar: (month?: number, year?: number) => [...eventKeys.all, 'calendar', month, year] as const,
  upcoming: (limit?: number) => [...eventKeys.all, 'upcoming', limit] as const,
  details: () => [...eventKeys.all, 'detail'] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
  rsvp: (id: string) => [...eventKeys.detail(id), 'rsvp'] as const,
};

function buildFallbackMeta(params?: EventQueryDto) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 10;
  return {
    total: 0,
    page,
    limit,
    totalPages: 0,
  };
}

function normalizeEventListResponse(raw: any, params?: EventQueryDto): EventListResponse {
  const payload = raw?.data ?? raw;
  const fallbackMeta = buildFallbackMeta(params);

  if (Array.isArray(payload)) {
    return {
      data: payload as EventEntity[],
      meta: {
        ...fallbackMeta,
        total: payload.length,
        totalPages: Math.ceil(payload.length / fallbackMeta.limit) || 1,
      },
    };
  }

  if (Array.isArray(payload?.data)) {
    return {
      data: payload.data as EventEntity[],
      meta: payload.meta ?? fallbackMeta,
    };
  }

  if (Array.isArray(payload?.items)) {
    return {
      data: payload.items as EventEntity[],
      meta: payload.pagination ?? payload.meta ?? fallbackMeta,
    };
  }

  return {
    data: [],
    meta: fallbackMeta,
  };
}

// ============================================================================
// QUERIES
// ============================================================================


export function useEventList(params?: EventQueryDto) {
  return useQuery({
    queryKey: eventKeys.list(params || {}),
    queryFn: async () => {
      const response = await eventsApi.getAll(params);
      return normalizeEventListResponse(response, params);
    },
    placeholderData: (previousData) => previousData,
  });
}

export function useCalendarEvents(month?: number, year?: number) {
  return useQuery({
    queryKey: eventKeys.calendar(month, year),
    queryFn: async () => {
      const { data } = await eventsApi.getCalendar(month, year);
      return data;
    },
  });
}


export function useUpcomingEvents(limit?: number) {
  return useQuery({
    queryKey: eventKeys.upcoming(limit),
    queryFn: async () => {
      const { data } = await eventsApi.getUpcoming(limit);
      return data;
    },
  });
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: async () => {
      const { data } = await eventsApi.getById(id);
      return data;
    },
    enabled: !!id,
  });
}

export function useMyRsvp(id: string) {
  return useQuery({
    queryKey: eventKeys.rsvp(id),
    queryFn: async () => {
      const { data } = await eventsApi.getMyRsvp(id);
      return data;
    },
    enabled: !!id,
    retry: false, // Don't retry if 404 (no RSVP)
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useEventMutations() {
  const queryClient = useQueryClient();
  const t = useTranslations('events');

  const createEvent = useMutation({
    mutationFn: async (data: CreateEventDto) => {
      const { data: responseData } = await eventsApi.create(data);
      return responseData;
    },
    onSuccess: () => {
      toast.success(t('messages.created'));
      queryClient.invalidateQueries({ queryKey: eventKeys.lists() });
      queryClient.invalidateQueries({ queryKey: eventKeys.all }); // Refresh calendar too
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.createFailed'));
    },
  });

  const updateEvent = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEventDto }) => {
      const { data: responseData } = await eventsApi.update(id, data);
      return responseData;
    },
    onSuccess: (data) => {
      toast.success(t('messages.updated'));
      queryClient.invalidateQueries({ queryKey: eventKeys.lists() });
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(data.id) });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.updateFailed'));
    },
  });

  const deleteEvent = useMutation({
    mutationFn: async (id: string) => {
      await eventsApi.delete(id);
    },
    onSuccess: () => {
      toast.success(t('messages.deleted'));
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.deleteFailed'));
    },
  });

  const submitRsvp = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: RsvpDto }) => {
      const { data: responseData } = await eventsApi.submitRsvp(id, data);
      return responseData;
    },
    onSuccess: (data, variables) => {
      toast.success(t('messages.rsvpSaved'));
      queryClient.invalidateQueries({ queryKey: eventKeys.rsvp(variables.id) });
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(variables.id) }); // Update attendee count
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.rsvpFailed'));
    },
  });

  return {
    createEvent,
    updateEvent,
    deleteEvent,
    submitRsvp,
  };
}
