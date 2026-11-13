/**
 * Notifications React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '../notifications';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  QueryNotificationsDto,
  QueryNotificationRecipientsDto,
  QueryNotificationTemplatesDto,
  SendNotificationDto,
  BulkSendNotificationDto,
  CreateNotificationTemplateDto,
  UpdateNotificationTemplateDto,
} from '@/types/notifications';

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const notificationsKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationsKeys.all, 'list'] as const,
  list: (filters: QueryNotificationsDto) => [...notificationsKeys.lists(), filters] as const,
  unreadCount: () => [...notificationsKeys.all, 'unread-count'] as const,
  recipients: () => [...notificationsKeys.all, 'recipients'] as const,
  recipientList: (filters: QueryNotificationRecipientsDto) =>
    [...notificationsKeys.recipients(), filters] as const,
  templates: () => [...notificationsKeys.all, 'templates'] as const,
  templateList: (filters: QueryNotificationTemplatesDto) => [...notificationsKeys.templates(), filters] as const,
  templateDetail: (id: string) => [...notificationsKeys.templates(), id] as const,
};

// ─── User Notification Queries ────────────────────────────────────────────────

/** Fetch current user's notifications */
export function useMyNotifications(params?: QueryNotificationsDto) {
  return useQuery({
    queryKey: notificationsKeys.list(params || {}),
    queryFn: () => notificationsApi.getMyNotifications(params).then((res) => res.data),
  });
}

/** Fetch unread count only — lightweight, used by the bell icon */
export function useUnreadCount() {
  return useQuery({
    queryKey: notificationsKeys.unreadCount(),
    queryFn: () => notificationsApi.getUnreadCount().then((res) => res.data),
    // Refresh every 30 seconds in the background
    refetchInterval: 30_000,
    staleTime: 20_000,
  });
}

/** Fetch admin recipient candidates for notification targeting */
export function useNotificationRecipients(params?: QueryNotificationRecipientsDto) {
  return useQuery({
    queryKey: notificationsKeys.recipientList(params || {}),
    queryFn: () => notificationsApi.getRecipients(params).then((res) => res.data),
  });
}

// ─── User Notification Mutations ──────────────────────────────────────────────

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id).then((res) => res.data),
    onSuccess: () => {
      // Invalidate both the list and the count
      queryClient.invalidateQueries({ queryKey: notificationsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: notificationsKeys.unreadCount() });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: () => notificationsApi.markAllAsRead().then((res) => res.data),
    onSuccess: () => {
      toast.success(t('allMarkedRead'));
      queryClient.invalidateQueries({ queryKey: notificationsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: notificationsKeys.unreadCount() });
    },
    onError: () => {
      toast.error(t('errorMarkingRead'));
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: (id: string) => notificationsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: notificationsKeys.unreadCount() });
    },
    onError: () => {
      toast.error(t('errorDeleting'));
    },
  });
}

// ─── Admin Send Mutations ─────────────────────────────────────────────────────

export function useSendNotification() {
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: (data: SendNotificationDto) =>
      notificationsApi.send(data).then((res) => res.data),
    onSuccess: () => {
      toast.success(t('sentSuccess'));
    },
    onError: () => {
      toast.error(t('sentError'));
    },
  });
}

export function useBulkSendNotification() {
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: (data: BulkSendNotificationDto) =>
      notificationsApi.bulkSend(data).then((res) => res.data),
    onSuccess: (data) => {
      toast.success(t('bulkSentSuccess', { count: data.count }));
    },
    onError: () => {
      toast.error(t('sentError'));
    },
  });
}

export function useSendTestNotification() {
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: () => notificationsApi.sendTest().then((res) => res.data),
    onSuccess: () => {
      toast.success(t('testSentSuccess'));
    },
  });
}

// ─── Template Queries ─────────────────────────────────────────────────────────

export function useNotificationTemplates(params?: QueryNotificationTemplatesDto) {
  return useQuery({
    queryKey: notificationsKeys.templateList(params || {}),
    queryFn: () => notificationsApi.getTemplates(params).then((res) => res.data),
  });
}

export function useNotificationTemplate(id: string) {
  return useQuery({
    queryKey: notificationsKeys.templateDetail(id),
    queryFn: () => notificationsApi.getTemplateById(id).then((res) => res.data),
    enabled: !!id,
  });
}

// ─── Template Mutations ───────────────────────────────────────────────────────

export function useCreateNotificationTemplate() {
  const queryClient = useQueryClient();
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: (data: CreateNotificationTemplateDto) =>
      notificationsApi.createTemplate(data).then((res) => res.data),
    onSuccess: () => {
      toast.success(t('templateCreated'));
      queryClient.invalidateQueries({ queryKey: notificationsKeys.templates() });
    },
    onError: () => {
      toast.error(t('templateError'));
    },
  });
}

export function useUpdateNotificationTemplate() {
  const queryClient = useQueryClient();
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateNotificationTemplateDto }) =>
      notificationsApi.updateTemplate(id, data).then((res) => res.data),
    onSuccess: () => {
      toast.success(t('templateUpdated'));
      queryClient.invalidateQueries({ queryKey: notificationsKeys.templates() });
    },
    onError: () => {
      toast.error(t('templateError'));
    },
  });
}

export function useDeleteNotificationTemplate() {
  const queryClient = useQueryClient();
  const t = useTranslations('notifications');

  return useMutation({
    mutationFn: (id: string) => notificationsApi.deleteTemplate(id),
    onSuccess: () => {
      toast.success(t('templateDeleted'));
      queryClient.invalidateQueries({ queryKey: notificationsKeys.templates() });
    },
    onError: () => {
      toast.error(t('templateError'));
    },
  });
}
