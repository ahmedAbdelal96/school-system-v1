import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { announcementsApi } from '../announcements';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  AnnouncementEntity,
  AnnouncementListResponse,
  AnnouncementQueryDto,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '@/types/announcements';

// Query Keys
export const announcementKeys = {
  all: ['announcements'] as const,
  lists: () => [...announcementKeys.all, 'list'] as const,
  list: (filters: AnnouncementQueryDto) => [...announcementKeys.lists(), filters] as const,
  details: () => [...announcementKeys.all, 'detail'] as const,
  detail: (id: string) => [...announcementKeys.details(), id] as const,
};

function buildFallbackMeta(params?: AnnouncementQueryDto) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 10;
  return {
    total: 0,
    page,
    limit,
    totalPages: 0,
  };
}

function normalizeAnnouncementListResponse(
  raw: any,
  params?: AnnouncementQueryDto
): AnnouncementListResponse {
  const payload = raw?.data ?? raw;
  const fallbackMeta = buildFallbackMeta(params);

  if (Array.isArray(payload)) {
    return {
      data: payload as AnnouncementEntity[],
      meta: {
        ...fallbackMeta,
        total: payload.length,
        totalPages: Math.ceil(payload.length / fallbackMeta.limit) || 1,
      },
    };
  }

  if (Array.isArray(payload?.data)) {
    return {
      data: payload.data as AnnouncementEntity[],
      meta: payload.meta ?? fallbackMeta,
    };
  }

  if (Array.isArray(payload?.items)) {
    return {
      data: payload.items as AnnouncementEntity[],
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

export function useAnnouncementList(params?: AnnouncementQueryDto) {
  return useQuery({
    queryKey: announcementKeys.list(params || {}),
    queryFn: async () => {
      const response = await announcementsApi.getAll(params);
      return normalizeAnnouncementListResponse(response, params);
    },
    placeholderData: (previousData) => previousData, // Keep previous data while fetching
  });
}

export function useAnnouncement(id: string) {
  return useQuery({
    queryKey: announcementKeys.detail(id),
    queryFn: async () => {
      const { data } = await announcementsApi.getById(id);
      return data;
    },
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useAnnouncementMutations() {
  const queryClient = useQueryClient();
  const t = useTranslations('announcements');

  const createAnnouncement = useMutation({
    mutationFn: async (data: CreateAnnouncementDto) => {
      const { data: responseData } = await announcementsApi.create(data);
      return responseData;
    },
    onSuccess: () => {
      toast.success(t('messages.created'));
      queryClient.invalidateQueries({ queryKey: announcementKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.createFailed'));
    },
  });

  const updateAnnouncement = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAnnouncementDto }) => {
      const { data: responseData } = await announcementsApi.update(id, data);
      return responseData;
    },
    onSuccess: (data) => {
      toast.success(t('messages.updated'));
      queryClient.invalidateQueries({ queryKey: announcementKeys.lists() });
      queryClient.invalidateQueries({ queryKey: announcementKeys.detail(data.id) });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.updateFailed'));
    },
  });

  const deleteAnnouncement = useMutation({
    mutationFn: async (id: string) => {
      await announcementsApi.delete(id);
    },
    onSuccess: () => {
      toast.success(t('messages.deleted'));
      queryClient.invalidateQueries({ queryKey: announcementKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.deleteFailed'));
    },
  });

  const togglePinAnnouncement = useMutation({
    mutationFn: async ({ id, isPinned }: { id: string; isPinned: boolean }) => {
      // If currently pinned, we want to unpin. If not pinned, we want to pin.
      // logic: if isPinned (current state), call unpin. Else call pin.
      const { data } = isPinned 
        ? await announcementsApi.unpin(id)
        : await announcementsApi.pin(id);
      return data;
    },
     onSuccess: (data) => {
      const isPinned = data.isPinned;
      toast.success(isPinned ? t('messages.pinned') : t('messages.unpinned'));
      queryClient.invalidateQueries({ queryKey: announcementKeys.lists() });
      queryClient.invalidateQueries({ queryKey: announcementKeys.detail(data.id) });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errors.updateFailed'));
    },
  });

  return {
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    togglePinAnnouncement,
  };
}
