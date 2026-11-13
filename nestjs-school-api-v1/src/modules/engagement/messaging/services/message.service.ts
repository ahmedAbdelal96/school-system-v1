import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ChatRepository } from '../repositories/chat.repository';
import { MessageRepository } from '../repositories/message.repository';
import { MessagingValidationService } from './messaging-validation.service';
import { CreateMessageDto } from '../dto';
import { MessageStatus } from '../../../../shared/constants/chat.enums';

/**
 * Write operations for Messages (CQRS - Command side).
 * Handles message creation, editing, deletion, and read receipts.
 */
@Injectable()
export class MessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatRepo: ChatRepository,
    private readonly messageRepo: MessageRepository,
    private readonly validation: MessagingValidationService,
  ) {}

  // =========================================================================
  // CREATE MESSAGE
  // =========================================================================

  async sendMessage(chatId: string, dto: CreateMessageDto, userId: string, schoolId: string) {
    // Validate chat is active and user can send messages
    await this.validation.validateCanSendMessage(chatId, userId);

    // Validate message content based on type
    this.validation.validateMessageContent(dto.messageType, dto.content);

    // Validate reply-to if provided
    if (dto.replyToId) {
      await this.validation.validateReplyTo(dto.replyToId, chatId);
    }

    return this.prisma.$transaction(async (tx) => {
      // Create the message
      const message = await this.messageRepo.create(
        {
          chatId,
          senderId: userId,
          schoolId,
          messageType: dto.messageType,
          content: dto.content?.trim(),
          mediaUrl: dto.mediaUrl,
          mediaType: dto.mediaType,
          mediaSize: dto.mediaSize,
          status: MessageStatus.Sent,
          isEdited: false,
          replyToId: dto.replyToId,
        },
        tx,
      );

      // Increment unread counts for other members
      await this.chatRepo.incrementUnreadForOthers(chatId, userId, tx);

      // Touch chat's updatedAt (for sorting by latest activity)
      await tx.chats.update({
        where: { id: chatId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
  }

  // =========================================================================
  // EDIT MESSAGE
  // =========================================================================

  async editMessage(messageId: string, newContent: string, userId: string) {
    const message = await this.validation.validateMessageExistsRaw(messageId);
    this.validation.validateCanEditMessage(message, userId);

    if (!newContent?.trim()) {
      throw new BadRequestException('Message content cannot be empty');
    }

    return this.messageRepo.update(messageId, {
      content: newContent.trim(),
      isEdited: true,
      editedAt: new Date(),
    });
  }

  // =========================================================================
  // DELETE MESSAGE (soft delete via status)
  // =========================================================================

  async deleteMessage(messageId: string, userId: string) {
    const message = await this.validation.validateMessageExistsRaw(messageId);
    await this.validation.validateCanDeleteMessage(message, userId);

    return this.messageRepo.update(messageId, {
      status: MessageStatus.Deleted,
      content: null, // Clear content for privacy
    });
  }

  // =========================================================================
  // READ RECEIPTS
  // =========================================================================

  /**
   * Mark messages as delivered for a user.
   * Called when user opens the chat or receives push notification.
   */
  async markAsDelivered(chatId: string, userId: string) {
    await this.validation.validateMembership(chatId, userId);

    // Update all undelivered messages in this chat (except user's own)
    const undelivered = await this.messageRepo.findMany(
      {
        chatId,
        senderId: { not: userId },
        status: MessageStatus.Sent,
      },
      { take: 500 }, // Process in batches
    );

    if (undelivered.length === 0) return { updated: 0 };

    const now = new Date();
    let updated = 0;

    for (const msg of undelivered) {
      const deliveredTo = (msg.deliveredTo as any[]) || [];
      const alreadyDelivered = deliveredTo.some((d: any) => d.userId === userId);

      if (!alreadyDelivered) {
        deliveredTo.push({ userId, deliveredAt: now });
        await this.messageRepo.update(msg.id, {
          deliveredTo: deliveredTo as any,
          status: MessageStatus.Delivered,
        });
        updated++;
      }
    }

    return { updated };
  }

  /**
   * Mark messages as read for a user.
   * Also resets unread count via chat member update.
   */
  async markAsRead(chatId: string, userId: string) {
    await this.validation.validateMembership(chatId, userId);

    return this.prisma.$transaction(async (tx) => {
      // Reset unread count and update lastReadAt
      await this.chatRepo.markAsRead(chatId, userId, tx);

      // Get messages that need read status update
      const unread = await this.messageRepo.findMany(
        {
          chatId,
          senderId: { not: userId },
          status: { in: [MessageStatus.Sent, MessageStatus.Delivered] },
        },
        { take: 200 },
      );

      const now = new Date();
      for (const msg of unread) {
        const readBy = (msg.readBy as any[]) || [];
        const alreadyRead = readBy.some((r: any) => r.userId === userId);

        if (!alreadyRead) {
          readBy.push({ userId, readAt: now });
          await tx.chatMessages.update({
            where: { id: msg.id },
            data: { readBy: readBy as any, status: MessageStatus.Read },
          });
        }
      }

      return { message: 'Messages marked as read' };
    });
  }
}
