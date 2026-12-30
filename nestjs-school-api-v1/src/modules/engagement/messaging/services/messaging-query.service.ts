import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Prisma } from '@prisma/client';
import { ChatRepository } from '../repositories/chat.repository';
import { MessageRepository } from '../repositories/message.repository';
import { MessagingValidationService } from './messaging-validation.service';
import { QueryChatsDto } from '../dto';
import {
  ChatEntity,
  MessageEntity,
  PaginatedChatsResponse,
  PaginatedMessagesResponse,
} from '../entities';
import { ChatType } from '../../../../shared/constants/chat.enums';

/**
 * Read operations for the Messaging module (CQRS - Query side).
 * Optimized with caching for frequently accessed data.
 */
@Injectable()
export class MessagingQueryService {
  private readonly CACHE_TTL = {
    CHAT_SINGLE: 60_000, // 1 minute
    CHAT_LIST: 15_000, // 15 seconds (chats change frequently)
    MESSAGES: 10_000, // 10 seconds
    UNREAD_COUNT: 30_000, // 30 seconds
    MEMBERS: 120_000, // 2 minutes
  };

  constructor(
    private readonly chatRepo: ChatRepository,
    private readonly messageRepo: MessageRepository,
    private readonly validation: MessagingValidationService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  // =========================================================================
  // CHAT QUERIES
  // =========================================================================

  async findChatById(chatId: string, userId: string) {
    const cacheKey = `chat:${chatId}:${userId}`;
    const cached = await this.cacheManager.get<ChatEntity>(cacheKey);
    if (cached) return cached;

    const chat = await this.validation.validateChatExists(chatId);
    await this.validation.validateMembership(chatId, userId);

    const entity = this.mapChatToEntity(chat);
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.CHAT_SINGLE);
    return entity;
  }

  async findMyChats(
    query: QueryChatsDto,
    userId: string,
    schoolId: string,
  ): Promise<PaginatedChatsResponse> {
    const { page = 1, limit = 20, sortBy = 'updatedAt', sortOrder = 'desc' } = query;
    const allowedChatTypes = [ChatType.Individual, ChatType.Group];

    // Get chat IDs where user is an active member
    const userChatIds = await this.chatRepo.findUserChatIds(userId, schoolId);

    if (userChatIds.length === 0) {
      return this.emptyPaginatedChats(page, limit);
    }

    // Build where clause
    const where: Prisma.ChatsWhereInput = {
      id: { in: userChatIds },
      schoolId,
      isActive: query.isActive ?? true,
      type: { in: allowedChatTypes as any },
    };

    if (query.type) {
      if (!allowedChatTypes.includes(query.type)) {
        throw new BadRequestException(
          'Messaging MVP currently supports filtering by Individual or Group only',
        );
      }
      where.type = query.type as any;
    }
    if (query.createdBy) where.createdBy = query.createdBy;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { nameAr: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [chats, total] = await Promise.all([
      this.chatRepo.findChats(where, {
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder } as any,
        includeMembers: query.includeMembers,
      }),
      this.chatRepo.countChats(where),
    ]);

    // Enrich with unread counts and last messages in parallel
    const enriched = await Promise.all(
      chats.map(async (chat) => {
        const [unreadCount, lastMessage] = await Promise.all([
          query.includeUnreadCount ? this.getUnreadCount(chat.id, userId) : Promise.resolve(0),
          query.includeLastMessage
            ? this.messageRepo.findLastMessage(chat.id)
            : Promise.resolve(null),
        ]);
        return { ...chat, unreadCount, lastMessage };
      }),
    );

    const totalPages = Math.ceil(total / limit);
    return {
      data: enriched.map((c) => this.mapChatToEntity(c)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async getChatMembers(chatId: string, userId: string) {
    await this.validation.validateMembership(chatId, userId);

    const cacheKey = `chat:members:${chatId}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const members = await this.chatRepo.findChatMembers(chatId, true);
    const result = members.map((m) => this.mapMemberToEntity(m));

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.MEMBERS);
    return result;
  }

  // =========================================================================
  // MESSAGE QUERIES
  // =========================================================================

  async findMessages(
    chatId: string,
    query: any,
    userId: string,
    schoolId: string,
  ): Promise<PaginatedMessagesResponse> {
    // Validate membership
    await this.validation.validateMembership(chatId, userId);

    const { page = 1, limit = 50, sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ChatMessagesWhereInput = {
      chatId,
      schoolId,
    };

    if (query.messageType) where.messageType = query.messageType;
    if (query.senderId) where.senderId = query.senderId;
    if (query.search) {
      where.content = { contains: query.search, mode: 'insensitive' };
    }

    const [messages, total] = await Promise.all([
      this.messageRepo.findMany(where, {
        skip,
        take: limit,
        orderBy: { createdAt: sortOrder },
      }),
      this.messageRepo.count(where),
    ]);

    const totalPages = Math.ceil(total / limit);
    const chat = await this.chatRepo.findChatByIdRaw(chatId);

    return {
      data: messages.map((m) => this.mapMessageToEntity(m)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      chat: chat ? { id: chat.id, name: chat.name || undefined, type: chat.type } : undefined,
    };
  }

  async getMediaMessages(chatId: string, userId: string, page = 1, limit = 20) {
    await this.validation.validateMembership(chatId, userId);

    return this.messageRepo.findMediaMessages(chatId, {
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  async searchMessagesGlobal(
    searchTerm: string,
    userId: string,
    schoolId: string,
    page = 1,
    limit = 20,
  ) {
    const chatIds = await this.chatRepo.findUserChatIds(userId, schoolId);
    if (chatIds.length === 0) return { data: [], total: 0 };

    const [messages, total] = await Promise.all([
      this.messageRepo.searchMessages(chatIds, searchTerm, {
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.messageRepo.countSearchResults(chatIds, searchTerm),
    ]);

    return {
      data: messages.map((m) => this.mapMessageToEntity(m)),
      total,
      page,
      limit,
    };
  }

  // =========================================================================
  // UNREAD COUNT
  // =========================================================================

  async getUnreadCount(chatId: string, userId: string): Promise<number> {
    const member = await this.chatRepo.findMember(chatId, userId);
    return member?.unreadCount || 0;
  }

  async getTotalUnreadCount(userId: string, schoolId: string): Promise<number> {
    const cacheKey = `unread:total:${userId}`;
    const cached = await this.cacheManager.get<number>(cacheKey);
    if (cached !== null && cached !== undefined) return cached;

    const count = await this.chatRepo.getTotalUnreadCount(userId, schoolId);
    await this.cacheManager.set(cacheKey, count, this.CACHE_TTL.UNREAD_COUNT);
    return count;
  }

  // =========================================================================
  // CACHE MANAGEMENT
  // =========================================================================

  async clearChatCache(chatId: string): Promise<void> {
    try {
      await this.cacheManager.del(`chat:${chatId}`);
      await this.cacheManager.del(`chat:members:${chatId}`);
    } catch {
      // Cache clear failure shouldn't break operations
    }
  }

  async clearUserCache(userId: string): Promise<void> {
    try {
      await this.cacheManager.del(`unread:total:${userId}`);
    } catch {
      // Cache clear failure shouldn't break operations
    }
  }

  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  mapChatToEntity(chat: any): ChatEntity {
    return {
      id: chat.id,
      type: chat.type,
      name: chat.name,
      nameAr: chat.nameAr,
      description: chat.description,
      avatarUrl: chat.avatarUrl,
      createdBy: chat.createdBy,
      schoolId: chat.schoolId,
      isActive: chat.isActive,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      memberCount: chat._count?.members || 0,
      unreadCount: chat.unreadCount || 0,
      lastMessage: chat.lastMessage ? this.mapMessageToEntity(chat.lastMessage) : undefined,
      members: chat.members?.map((m: any) => this.mapMemberToEntity(m)),
    } as ChatEntity;
  }

  private mapMemberToEntity(member: any) {
    return {
      id: member.id,
      userId: member.userId,
      isAdmin: member.isAdmin,
      isMuted: member.isMuted,
      joinedAt: member.joinedAt,
      leftAt: member.leftAt,
      lastReadAt: member.lastReadAt,
      unreadCount: member.unreadCount,
      user: member.user
        ? {
            id: member.user.id,
            fullName: member.user.fullName,
            nameAr: member.user.nameAr,
            avatar: member.user.avatar,
            roleId: member.user.roleId,
          }
        : undefined,
    };
  }

  mapMessageToEntity(message: any): MessageEntity {
    return {
      id: message.id,
      chatId: message.chatId,
      senderId: message.senderId,
      schoolId: message.schoolId,
      messageType: message.messageType,
      content: message.status === 'Deleted' ? null : message.content,
      mediaUrl: message.mediaUrl,
      mediaType: message.mediaType,
      mediaSize: message.mediaSize,
      status: message.status,
      isEdited: message.isEdited,
      editedAt: message.editedAt,
      replyToId: message.replyToId,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      sender: message.sender
        ? {
            id: message.sender.id,
            fullName: message.sender.fullName,
            nameAr: message.sender.nameAr,
            avatar: message.sender.avatar,
            role: message.sender.roleId,
          }
        : undefined,
      replyTo: message.replyTo
        ? {
            id: message.replyTo.id,
            content: message.replyTo.content,
            sender: message.replyTo.sender,
          }
        : undefined,
      mentions: message.mentions || [],
    } as MessageEntity;
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  private emptyPaginatedChats(page: number, limit: number): PaginatedChatsResponse {
    return {
      data: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
      },
    };
  }
}
