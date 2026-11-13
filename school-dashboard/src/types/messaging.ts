/**
 * Messaging MVP types (frontend)
 * Matches backend messaging controller/service contracts currently enabled.
 */

export type ChatType = 'Individual' | 'Group';
export type MessageType = 'Text';

export interface ChatMemberUser {
  id: string;
  fullName: string;
  nameAr?: string;
  avatar?: string;
  roleId?: string;
}

export interface ChatMember {
  id: string;
  userId: string;
  isAdmin: boolean;
  isMuted?: boolean;
  joinedAt?: string;
  leftAt?: string | null;
  unreadCount?: number;
  user?: ChatMemberUser;
}

export interface ChatLastMessage {
  id: string;
  content?: string | null;
  createdAt?: string;
  sender?: {
    id: string;
    fullName?: string;
    nameAr?: string;
  };
}

export interface ChatEntity {
  id: string;
  type: ChatType;
  name?: string;
  nameAr?: string;
  description?: string;
  avatarUrl?: string;
  createdBy: string;
  schoolId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  unreadCount?: number;
  lastMessage?: ChatLastMessage;
  members?: ChatMember[];
}

export interface MessageSender {
  id: string;
  fullName?: string;
  nameAr?: string;
  avatar?: string;
}

export interface MessageEntity {
  id: string;
  chatId: string;
  senderId: string;
  schoolId: string;
  messageType: MessageType;
  content?: string | null;
  status: 'Sent' | 'Delivered' | 'Read' | 'Deleted';
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  sender?: MessageSender;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface QueryChatsDto {
  page?: number;
  limit?: number;
  search?: string;
  type?: ChatType;
  isActive?: boolean;
  includeMembers?: boolean;
  includeLastMessage?: boolean;
  includeUnreadCount?: boolean;
}

export interface QueryMessagesDto {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreateChatMemberDto {
  userId: string;
  isAdmin?: boolean;
  isMuted?: boolean;
}

export interface CreateChatDto {
  type: ChatType;
  name?: string;
  nameAr?: string;
  description?: string;
  members?: CreateChatMemberDto[];
}

export interface CreateMessageDto {
  messageType: MessageType;
  content: string;
}

export interface AddMembersDto {
  userIds: string[];
}

export interface PaginatedChatsResponse {
  data: ChatEntity[];
  pagination: PaginationMeta;
}

export interface PaginatedMessagesResponse {
  data: MessageEntity[];
  pagination: PaginationMeta;
  chat?: {
    id: string;
    name?: string;
    type: ChatType;
  };
}
