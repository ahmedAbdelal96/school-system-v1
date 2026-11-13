import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { PrismaTransaction } from './chat.repository';

/**
 * Data access layer for ChatMessages.
 * Handles message CRUD, search, and read-receipt tracking.
 */
@Injectable()
export class MessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  private defaultIncludes() {
    return {
      sender: {
        select: {
          id: true,
          fullName: true,
          nameAr: true,
          avatar: true,
          roleId: true,
        },
      },
      replyTo: {
        select: {
          id: true,
          content: true,
          messageType: true,
          sender: {
            select: { id: true, fullName: true },
          },
        },
      },
    };
  }

  // =========================================================================
  // CRUD
  // =========================================================================

  async create(data: Prisma.ChatMessagesUncheckedCreateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMessages.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  async findById(id: string) {
    return this.prisma.chatMessages.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findByIdRaw(id: string) {
    return this.prisma.chatMessages.findUnique({ where: { id } });
  }

  async findMany(
    where: Prisma.ChatMessagesWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.ChatMessagesOrderByWithRelationInput;
    },
  ) {
    return this.prisma.chatMessages.findMany({
      where,
      include: this.defaultIncludes(),
      orderBy: options?.orderBy || { createdAt: 'desc' },
      skip: options?.skip,
      take: options?.take,
    });
  }

  async count(where: Prisma.ChatMessagesWhereInput) {
    return this.prisma.chatMessages.count({ where });
  }

  async update(id: string, data: Prisma.ChatMessagesUncheckedUpdateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMessages.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  async delete(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.chatMessages.delete({ where: { id } });
  }

  // =========================================================================
  // QUERIES
  // =========================================================================

  /**
   * Get the last message in a chat (for chat list preview)
   */
  async findLastMessage(chatId: string) {
    return this.prisma.chatMessages.findFirst({
      where: { chatId },
      include: {
        sender: {
          select: { id: true, fullName: true, nameAr: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get all media messages in a chat (shared files view)
   */
  async findMediaMessages(chatId: string, options?: { skip?: number; take?: number }) {
    return this.prisma.chatMessages.findMany({
      where: {
        chatId,
        messageType: { not: 'text' },
        status: { not: 'Deleted' },
      },
      include: {
        sender: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: options?.skip,
      take: options?.take,
    });
  }

  /**
   * Search messages across all user's chats
   */
  async searchMessages(
    chatIds: string[],
    searchTerm: string,
    options?: { skip?: number; take?: number },
  ) {
    return this.prisma.chatMessages.findMany({
      where: {
        chatId: { in: chatIds },
        content: { contains: searchTerm, mode: 'insensitive' },
        status: { not: 'Deleted' },
      },
      include: {
        ...this.defaultIncludes(),
        chat: { select: { id: true, name: true, type: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: options?.skip,
      take: options?.take,
    });
  }

  async countSearchResults(chatIds: string[], searchTerm: string) {
    return this.prisma.chatMessages.count({
      where: {
        chatId: { in: chatIds },
        content: { contains: searchTerm, mode: 'insensitive' },
        status: { not: 'Deleted' },
      },
    });
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  async countBySender(schoolId: string) {
    return this.prisma.chatMessages.groupBy({
      by: ['senderId'],
      where: { schoolId },
      _count: true,
      orderBy: { _count: { senderId: 'desc' } },
      take: 20,
    });
  }

  async countByChat(schoolId: string) {
    return this.prisma.chatMessages.groupBy({
      by: ['chatId'],
      where: { schoolId },
      _count: true,
      orderBy: { _count: { chatId: 'desc' } },
      take: 20,
    });
  }

  async countByType(schoolId: string) {
    return this.prisma.chatMessages.groupBy({
      by: ['messageType'],
      where: { schoolId },
      _count: true,
    });
  }

  async countTotalMessages(schoolId: string) {
    return this.prisma.chatMessages.count({ where: { schoolId } });
  }
}
