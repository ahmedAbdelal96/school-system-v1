export class ChatEntity {
  id: string;
  type: string;
  name?: string;
  nameAr?: string;
  description?: string;
  avatarUrl?: string;
  createdBy: string;
  schoolId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  memberCount?: number;
  unreadCount?: number;
  lastMessage?: MessageEntity;
  members?: ChatMemberEntity[];
}

export class ChatMemberEntity {
  id: string;
  userId: string;
  isAdmin: boolean;
  isMuted: boolean;
  joinedAt: Date;
  leftAt?: Date;
  lastReadAt?: Date;
  unreadCount: number;
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
    roleId?: string;
  };
}

export class MessageEntity {
  id: string;
  chatId: string;
  senderId: string;
  schoolId: string;
  messageType: string;
  content?: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaSize?: number;
  status: string;
  isEdited: boolean;
  editedAt?: Date;
  replyToId?: string;
  createdAt: Date;
  updatedAt: Date;
  sender?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
    role?: string;
  };
  replyTo?: {
    id: string;
    content?: string;
    sender?: any;
  };
  mentions?: any[];
}

export class PaginatedChatsResponse {
  data: ChatEntity[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export class PaginatedMessagesResponse {
  data: MessageEntity[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  chat?: {
    id: string;
    name?: string;
    type: string;
  };
}
