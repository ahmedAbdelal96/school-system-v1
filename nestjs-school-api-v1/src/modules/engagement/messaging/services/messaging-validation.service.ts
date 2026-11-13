import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ChatRepository } from '../repositories/chat.repository';
import { MessageRepository } from '../repositories/message.repository';
import { ChatType, MessageType } from '../../../../shared/constants/chat.enums';

/**
 * Centralized business rules for the Messaging module.
 * All validation logic lives here - throws NestJS exceptions on failure.
 */
@Injectable()
export class MessagingValidationService {
  static readonly MAX_GROUP_MEMBERS = 256;
  static readonly MAX_BROADCAST_MEMBERS = 5000;
  static readonly MAX_MESSAGE_LENGTH = 10000;
  static readonly MAX_BULK_MEMBERS = 100;
  static readonly MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatRepo: ChatRepository,
    private readonly messageRepo: MessageRepository,
  ) {}

  // =========================================================================
  // CHAT VALIDATIONS
  // =========================================================================

  async validateChatExists(chatId: string) {
    const chat = await this.chatRepo.findChatById(chatId);
    if (!chat) {
      throw new NotFoundException(`Chat with ID ${chatId} not found`);
    }
    return chat;
  }

  async validateChatExistsRaw(chatId: string) {
    const chat = await this.chatRepo.findChatByIdRaw(chatId);
    if (!chat) {
      throw new NotFoundException(`Chat with ID ${chatId} not found`);
    }
    return chat;
  }

  async validateChatIsActive(chatId: string) {
    const chat = await this.validateChatExistsRaw(chatId);
    if (!chat.isActive) {
      throw new BadRequestException('This chat has been deactivated');
    }
    return chat;
  }

  /**
   * Validate chat creation rules based on type
   */
  validateChatCreation(type: string, name?: string, members?: { userId: string }[]): void {
    // MVP scope: only Individual + Group chats are enabled for now.
    const allowedChatTypes = [ChatType.Individual, ChatType.Group];
    if (!allowedChatTypes.includes(type as ChatType)) {
      throw new BadRequestException(
        'Messaging MVP currently supports only Individual and Group chats',
      );
    }

    if (type !== ChatType.Individual && !name) {
      throw new BadRequestException(
        'Chat name is required for Group, Broadcast, and Channel types',
      );
    }

    if (type === ChatType.Individual) {
      if (!members || members.length !== 1) {
        throw new BadRequestException('Individual chats must have exactly one other member');
      }
    }

    if (type === ChatType.Group && members) {
      if (members.length > MessagingValidationService.MAX_GROUP_MEMBERS) {
        throw new BadRequestException(
          `Group chats are limited to ${MessagingValidationService.MAX_GROUP_MEMBERS} members`,
        );
      }
    }

    if (type === ChatType.Broadcast && members) {
      if (members.length > MessagingValidationService.MAX_BROADCAST_MEMBERS) {
        throw new BadRequestException(
          `Broadcast channels are limited to ${MessagingValidationService.MAX_BROADCAST_MEMBERS} members`,
        );
      }
    }
  }

  // =========================================================================
  // MEMBER VALIDATIONS
  // =========================================================================

  /**
   * Validate that user is an active member of the chat
   */
  async validateMembership(chatId: string, userId: string) {
    const member = await this.chatRepo.findMember(chatId, userId);
    if (!member) {
      throw new ForbiddenException('You are not an active member of this chat');
    }
    return member;
  }

  /**
   * Validate that user is an admin of the chat
   */
  async validateAdminRole(chatId: string, userId: string) {
    const member = await this.validateMembership(chatId, userId);
    if (!member.isAdmin) {
      throw new ForbiddenException('Only chat admins can perform this action');
    }
    return member;
  }

  /**
   * Validate that a user exists and belongs to the same school
   */
  async validateUserExists(userId: string, schoolId: string) {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, schoolId },
      select: { id: true, fullName: true, status: true },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found in this school`);
    }
    if (user.status !== 'Active') {
      throw new BadRequestException(`User "${user.fullName}" account is ${user.status}`);
    }
    return user;
  }

  /**
   * Validate that the user is not already a member
   */
  async validateNotAlreadyMember(chatId: string, userId: string) {
    const existing = await this.chatRepo.findMember(chatId, userId);
    if (existing) {
      throw new BadRequestException('User is already a member of this chat');
    }
  }

  /**
   * Validate member count limits when adding members
   */
  async validateMemberLimit(chatId: string, addCount: number) {
    const chat = await this.validateChatExistsRaw(chatId);
    const currentCount = await this.chatRepo.countActiveMembers(chatId);
    const maxMembers =
      chat.type === 'Broadcast'
        ? MessagingValidationService.MAX_BROADCAST_MEMBERS
        : MessagingValidationService.MAX_GROUP_MEMBERS;

    if (currentCount + addCount > maxMembers) {
      throw new BadRequestException(
        `Cannot add ${addCount} member(s). Chat has ${currentCount}/${maxMembers} members`,
      );
    }
  }

  /**
   * Validate that the last admin isn't being removed/demoted
   */
  async validateNotLastAdmin(chatId: string, userId: string) {
    const adminCount = await this.prisma.chatMembers.count({
      where: { chatId, isAdmin: true, leftAt: null },
    });
    const member = await this.chatRepo.findMember(chatId, userId);

    if (member?.isAdmin && adminCount <= 1) {
      throw new BadRequestException(
        'Cannot remove or demote the last admin. Promote another member first.',
      );
    }
  }

  // =========================================================================
  // MESSAGE VALIDATIONS
  // =========================================================================

  async validateMessageExists(messageId: string) {
    const message = await this.messageRepo.findById(messageId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }
    return message;
  }

  async validateMessageExistsRaw(messageId: string) {
    const message = await this.messageRepo.findByIdRaw(messageId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }
    return message;
  }

  /**
   * Validate message content based on type
   */
  validateMessageContent(messageType: string, content?: string): void {
    // MVP scope: text messages only.
    if (messageType !== MessageType.Text) {
      throw new BadRequestException('Messaging MVP currently supports text messages only');
    }

    if (messageType === MessageType.Text) {
      if (!content || content.trim().length === 0) {
        throw new BadRequestException('Text messages must have content');
      }
      if (content.length > MessagingValidationService.MAX_MESSAGE_LENGTH) {
        throw new BadRequestException(
          `Message content cannot exceed ${MessagingValidationService.MAX_MESSAGE_LENGTH} characters`,
        );
      }
    }
  }

  /**
   * Validate that user can send messages in this chat.
   * Broadcast chats only allow admins to send.
   */
  async validateCanSendMessage(chatId: string, userId: string) {
    const chat = await this.validateChatIsActive(chatId);
    const member = await this.validateMembership(chatId, userId);

    if (member.isMuted) {
      throw new ForbiddenException('You are muted in this chat');
    }

    // In broadcast channels, only admins can send messages
    if (chat.type === 'Broadcast' && !member.isAdmin) {
      throw new ForbiddenException('Only admins can send messages in broadcast channels');
    }

    return { chat, member };
  }

  /**
   * Validate that user can edit a message (own message + within time window)
   */
  validateCanEditMessage(
    message: { senderId: string; createdAt: Date; status: string },
    userId: string,
  ): void {
    if (message.senderId !== userId) {
      throw new ForbiddenException('You can only edit your own messages');
    }

    if (message.status === 'Deleted') {
      throw new BadRequestException('Cannot edit a deleted message');
    }

    const elapsed = Date.now() - new Date(message.createdAt).getTime();
    if (elapsed > MessagingValidationService.MESSAGE_EDIT_WINDOW_MS) {
      throw new BadRequestException('Messages can only be edited within 15 minutes of sending');
    }
  }

  /**
   * Validate that user can delete a message (own message or admin)
   */
  async validateCanDeleteMessage(
    message: { senderId: string; chatId: string; status: string },
    userId: string,
  ): Promise<void> {
    if (message.status === 'Deleted') {
      throw new BadRequestException('Message is already deleted');
    }

    // Owner can always delete their own messages
    if (message.senderId === userId) return;

    // Admin can delete any message in the chat
    const member = await this.chatRepo.findMember(message.chatId, userId);
    if (!member?.isAdmin) {
      throw new ForbiddenException('Only message sender or chat admin can delete messages');
    }
  }

  /**
   * Validate reply-to message exists and belongs to same chat
   */
  async validateReplyTo(replyToId: string, chatId: string) {
    const replyTo = await this.messageRepo.findByIdRaw(replyToId);
    if (!replyTo) {
      throw new NotFoundException(`Reply-to message not found`);
    }
    if (replyTo.chatId !== chatId) {
      throw new BadRequestException('Reply-to message must belong to the same chat');
    }
    return replyTo;
  }

  // =========================================================================
  // BULK VALIDATIONS
  // =========================================================================

  validateBulkMembersSize(userIds: string[]): void {
    if (!userIds || userIds.length === 0) {
      throw new BadRequestException('At least one user ID is required');
    }
    if (userIds.length > MessagingValidationService.MAX_BULK_MEMBERS) {
      throw new BadRequestException(
        `Bulk member operations are limited to ${MessagingValidationService.MAX_BULK_MEMBERS} users`,
      );
    }
    // Check for duplicates
    const unique = new Set(userIds);
    if (unique.size !== userIds.length) {
      throw new BadRequestException('Duplicate user IDs are not allowed');
    }
  }

  async validateGroupChatOnly(chatId: string): Promise<void> {
    const chat = await this.validateChatExistsRaw(chatId);
    if (chat.type !== ChatType.Group) {
      throw new BadRequestException('Member management in MVP is available for Group chats only');
    }
  }
}
