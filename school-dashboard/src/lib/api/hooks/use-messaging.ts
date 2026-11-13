import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { messagingApi } from '../messaging';
import type {
  AddMembersDto,
  ChatEntity,
  CreateChatDto,
  QueryChatsDto,
  QueryMessagesDto,
  PaginatedChatsResponse,
  PaginatedMessagesResponse,
} from '@/types/messaging';

export const messagingKeys = {
  all: ['messaging'] as const,
  chats: () => [...messagingKeys.all, 'chats'] as const,
  chatList: (filters: QueryChatsDto) => [...messagingKeys.chats(), filters] as const,
  chatMessages: (chatId: string, filters: QueryMessagesDto) =>
    [...messagingKeys.all, 'chat', chatId, 'messages', filters] as const,
  unreadTotal: () => [...messagingKeys.all, 'unread-total'] as const,
  unreadChat: (chatId: string) => [...messagingKeys.all, 'chat', chatId, 'unread'] as const,
};

function normalizeChatsResponse(raw: any, params?: QueryChatsDto): PaginatedChatsResponse {
  const payload = raw?.data ?? raw;
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  return {
    data: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination ?? {
      page,
      limit,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    },
  };
}

function normalizeMessagesResponse(raw: any, params?: QueryMessagesDto): PaginatedMessagesResponse {
  const payload = raw?.data ?? raw;
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 50;

  return {
    data: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination ?? {
      page,
      limit,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    },
    chat: payload?.chat,
  };
}

export function useMessagingChatList(params?: QueryChatsDto) {
  return useQuery({
    queryKey: messagingKeys.chatList(params || {}),
    queryFn: async () => {
      const response = await messagingApi.getMyChats(params);
      return normalizeChatsResponse(response.data, params);
    },
    staleTime: 30_000,
  });
}

export function useMessagingMessages(chatId: string, params?: QueryMessagesDto) {
  return useQuery({
    queryKey: messagingKeys.chatMessages(chatId, params || {}),
    queryFn: async () => {
      const response = await messagingApi.getChatMessages(chatId, params);
      return normalizeMessagesResponse(response.data, params);
    },
    enabled: !!chatId,
    refetchInterval: 15_000,
  });
}

export function useMessagingUnreadCount(chatId: string) {
  return useQuery({
    queryKey: messagingKeys.unreadChat(chatId),
    queryFn: async () => {
      const response = await messagingApi.getUnreadCount(chatId);
      return response.data?.data?.count ?? 0;
    },
    enabled: !!chatId,
    staleTime: 15_000,
  });
}

export function useMessagingTotalUnreadCount() {
  return useQuery({
    queryKey: messagingKeys.unreadTotal(),
    queryFn: async () => {
      const response = await messagingApi.getTotalUnreadCount();
      return response.data?.data?.count ?? 0;
    },
    staleTime: 15_000,
  });
}

export function useCreateChat() {
  const t = useTranslations('messaging');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateChatDto) => messagingApi.createChat(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagingKeys.chats() });
      queryClient.invalidateQueries({ queryKey: messagingKeys.unreadTotal() });
      toast.success(t('messages.chatCreated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.chatCreateError'));
    },
  });
}

export function useSendTextMessage(chatId: string) {
  const t = useTranslations('messaging');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (content: string) =>
      messagingApi.sendTextMessage(chatId, { messageType: 'Text', content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagingKeys.chatMessages(chatId, {}) });
      queryClient.invalidateQueries({ queryKey: messagingKeys.chats() });
      queryClient.invalidateQueries({ queryKey: messagingKeys.unreadTotal() });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.sendError'));
    },
  });
}

export function useMarkMessagesAsRead(chatId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => messagingApi.markAsRead(chatId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagingKeys.chats() });
      queryClient.invalidateQueries({ queryKey: messagingKeys.unreadTotal() });
      queryClient.invalidateQueries({ queryKey: messagingKeys.unreadChat(chatId) });
      queryClient.invalidateQueries({ queryKey: messagingKeys.chatMessages(chatId, {}) });
    },
  });
}

export function useAddGroupMembers(chatId: string) {
  const t = useTranslations('messaging');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AddMembersDto) => messagingApi.addMembers(chatId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagingKeys.chats() });
      toast.success(t('messages.membersUpdated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.membersUpdateError'));
    },
  });
}

export function useRemoveGroupMember(chatId: string) {
  const t = useTranslations('messaging');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) => messagingApi.removeMember(chatId, targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagingKeys.chats() });
      toast.success(t('messages.memberRemoved'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.memberRemoveError'));
    },
  });
}

export function useChatFromMyChats(chatId: string, listParams?: QueryChatsDto) {
  const query = useMessagingChatList({
    page: 1,
    limit: 200,
    includeMembers: true,
    includeLastMessage: true,
    includeUnreadCount: true,
    ...listParams,
  });

  const chat = useMemo<ChatEntity | undefined>(() => {
    return query.data?.data?.find((item) => item.id === chatId);
  }, [query.data, chatId]);

  return {
    ...query,
    chat,
  };
}
