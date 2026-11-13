import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';

/** Reusable transaction client type */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * Data access layer for Chats and ChatMembers.
 * All database operations go through this repository.
 */
@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // CHAT OPERATIONS
  // =========================================================================

  private defaultChatIncludes() {
    return {
      creator: {
        select: { id: true, fullName: true, nameAr: true, avatar: true },
      },
      _count: { select: { members: true, messages: true } },
    };
  }

  async createChat(data: Prisma.ChatsUncheckedCreateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chats.create({
      data,
      include: this.defaultChatIncludes(),
    });
  }

  async findChatById(id: string, includeMembers = false) {
    return this.prisma.chats.findUnique({
      where: { id },
      include: {
        ...this.defaultChatIncludes(),
        members: includeMembers
          ? {
              where: { leftAt: null },
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    nameAr: true,
                    avatar: true,
                    roleId: true,
                  },
                },
              },
              orderBy: { joinedAt: 'asc' },
            }
          : false,
      },
    });
  }

  async findChatByIdRaw(id: string) {
    return this.prisma.chats.findUnique({ where: { id } });
  }

  async findChats(
    where: Prisma.ChatsWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.ChatsOrderByWithRelationInput;
      includeMembers?: boolean;
    },
  ) {
    return this.prisma.chats.findMany({
      where,
      include: {
        ...this.defaultChatIncludes(),
        members: options?.includeMembers
          ? {
              where: { leftAt: null },
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    nameAr: true,
                    avatar: true,
                    roleId: true,
                  },
                },
              },
            }
          : false,
      },
      orderBy: options?.orderBy || { updatedAt: 'desc' },
      skip: options?.skip,
      take: options?.take,
    });
  }

  async countChats(where: Prisma.ChatsWhereInput) {
    return this.prisma.chats.count({ where });
  }

  async updateChat(id: string, data: Prisma.ChatsUncheckedUpdateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chats.update({
      where: { id },
      data,
      include: this.defaultChatIncludes(),
    });
  }

  async deleteChat(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chats.delete({ where: { id } });
  }

  /**
   * Find existing individual chat between two users
   * to prevent duplicate 1-on-1 conversations
   */
  async findExistingIndividualChat(userId1: string, userId2: string, schoolId: string) {
    return this.prisma.chats.findFirst({
      where: {
        schoolId,
        type: 'Individual',
        isActive: true,
        AND: [
          { members: { some: { userId: userId1, leftAt: null } } },
          { members: { some: { userId: userId2, leftAt: null } } },
        ],
      },
      include: this.defaultChatIncludes(),
    });
  }

  // =========================================================================
  // MEMBER OPERATIONS
  // =========================================================================

  async addMember(data: Prisma.ChatMembersUncheckedCreateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.create({
      data,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            avatar: true,
            roleId: true,
          },
        },
      },
    });
  }

  async addManyMembers(data: Prisma.ChatMembersUncheckedCreateInput[], tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.createMany({ data, skipDuplicates: true });
  }

  async findMember(chatId: string, userId: string) {
    return this.prisma.chatMembers.findFirst({
      where: { chatId, userId, leftAt: null },
    });
  }

  async findMemberIncludingLeft(chatId: string, userId: string) {
    return this.prisma.chatMembers.findUnique({
      where: { chatId_userId: { chatId, userId } },
    });
  }

  async findChatMembers(chatId: string, activeOnly = true) {
    return this.prisma.chatMembers.findMany({
      where: {
        chatId,
        ...(activeOnly ? { leftAt: null } : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            avatar: true,
            roleId: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async countActiveMembers(chatId: string) {
    return this.prisma.chatMembers.count({
      where: { chatId, leftAt: null },
    });
  }

  async updateMember(
    id: string,
    data: Prisma.ChatMembersUncheckedUpdateInput,
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    return client.chatMembers.update({ where: { id }, data });
  }

  /**
   * Soft-remove a member by setting leftAt timestamp.
   * We don't hard-delete to preserve message history context.
   */
  async removeMember(chatId: string, userId: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.updateMany({
      where: { chatId, userId, leftAt: null },
      data: { leftAt: new Date() },
    });
  }

  /**
   * Re-join: clear leftAt and reset unread for a previously removed member
   */
  async rejoinMember(chatId: string, userId: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.updateMany({
      where: { chatId, userId },
      data: { leftAt: null, unreadCount: 0, joinedAt: new Date() },
    });
  }

  /**
   * Increment unread count for all active members except sender
   */
  async incrementUnreadForOthers(chatId: string, senderId: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.updateMany({
      where: { chatId, userId: { not: senderId }, leftAt: null },
      data: { unreadCount: { increment: 1 } },
    });
  }

  /**
   * Reset unread count and set lastReadAt for a specific member
   */
  async markAsRead(chatId: string, userId: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMembers.updateMany({
      where: { chatId, userId, leftAt: null },
      data: { unreadCount: 0, lastReadAt: new Date() },
    });
  }

  // =========================================================================
  // USER'S CHATS (for "my chats" listing)
  // =========================================================================

  /**
   * Find all chats where user is an active member.
   * Returns chat IDs for further queries.
   */
  async findUserChatIds(userId: string, schoolId: string) {
    const memberships = await this.prisma.chatMembers.findMany({
      where: { userId, schoolId, leftAt: null },
      select: { chatId: true },
    });
    return memberships.map((m) => m.chatId);
  }

  /**
   * Get total unread count across all chats for a user (badge count)
   */
  async getTotalUnreadCount(userId: string, schoolId: string) {
    const result = await this.prisma.chatMembers.aggregate({
      where: { userId, schoolId, leftAt: null },
      _sum: { unreadCount: true },
    });
    return result._sum.unreadCount || 0;
  }
}
