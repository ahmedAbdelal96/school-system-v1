import httpClient from './http-client';
import type {
  AddMembersDto,
  CreateChatDto,
  CreateMessageDto,
  PaginatedChatsResponse,
  PaginatedMessagesResponse,
  QueryChatsDto,
  QueryMessagesDto,
  ChatEntity,
} from '@/types/messaging';

const BASE_URL = '/messaging';

export const messagingApi = {
  createChat: (data: CreateChatDto) =>
    httpClient.post<{ success: boolean; data: ChatEntity; message: string }>(
      `${BASE_URL}/chats`,
      data,
    ),

  getMyChats: (params?: QueryChatsDto) =>
    httpClient.get<PaginatedChatsResponse>(`${BASE_URL}/chats`, { params }),

  getChatMessages: (chatId: string, params?: QueryMessagesDto) =>
    httpClient.get<PaginatedMessagesResponse>(`${BASE_URL}/chats/${chatId}/messages`, { params }),

  sendTextMessage: (chatId: string, data: CreateMessageDto) =>
    httpClient.post<{ success: boolean; data: any; message: string }>(
      `${BASE_URL}/chats/${chatId}/messages`,
      data,
    ),

  addMembers: (chatId: string, data: AddMembersDto) =>
    httpClient.post<{ success: boolean; data: any; message: string }>(
      `${BASE_URL}/chats/${chatId}/members`,
      data,
    ),

  removeMember: (chatId: string, targetUserId: string) =>
    httpClient.delete<{ message: string }>(`${BASE_URL}/chats/${chatId}/members/${targetUserId}`),

  markAsRead: (chatId: string) =>
    httpClient.post<{ message: string }>(`${BASE_URL}/chats/${chatId}/read`),

  getUnreadCount: (chatId: string) =>
    httpClient.get<{ success: boolean; data: { count: number } }>(`${BASE_URL}/chats/${chatId}/unread-count`),

  getTotalUnreadCount: () =>
    httpClient.get<{ success: boolean; data: { count: number } }>(`${BASE_URL}/unread-total`),
};
