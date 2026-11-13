import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ChatRepository } from '../repositories/chat.repository';
import { MessagingValidationService } from './messaging-validation.service';
import { MessagingQueryService } from './messaging-query.service';
import { CreateChatDto, UpdateChatDto } from '../dto';
import { ChatType } from '../../../../shared/constants/chat.enums';

/**
 * Write operations for Chats and Members (CQRS - Command side).
 * Handles chat CRUD, member management, and chat lifecycle.
 */
@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatRepo: ChatRepository,
    private readonly validation: MessagingValidationService,
    private readonly queryService: MessagingQueryService,
  ) {}

  // =========================================================================
  // CHAT CRUD
  // =========================================================================

  async createChat(dto: CreateChatDto, userId: string, schoolId: string) {
    // Validate creation rules (name required for groups, member count for individual, etc.)
    this.validation.validateChatCreation(dto.type, dto.name, dto.members);

    // For individual chats, prevent duplicate conversations
    if (dto.type === ChatType.Individual && dto.members?.[0]) {
      const existing = await this.chatRepo.findExistingIndividualChat(
        userId,
        dto.members[0].userId,
        schoolId,
      );
      if (existing) return existing;
    }

    // Validate all member users exist in the same school
    if (dto.members?.length) {
      await Promise.all(
        dto.members.map((m) => this.validation.validateUserExists(m.userId, schoolId)),
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Create the chat
      const chat = await this.chatRepo.createChat(
        {
          schoolId,
          type: dto.type as any,
          name: dto.name,
          nameAr: dto.nameAr,
          description: dto.description,
          avatarUrl: dto.avatarUrl,
          createdBy: userId,
          isActive: dto.isActive ?? true,
        },
        tx,
      );

      // Add creator as admin (owner)
      await this.chatRepo.addMember(
        {
          chatId: chat.id,
          userId,
          schoolId,
          isAdmin: true,
          isMuted: false,
          unreadCount: 0,
        },
        tx,
      );

      // Add other members in bulk
      if (dto.members?.length) {
        const memberData = dto.members.map((m) => ({
          chatId: chat.id,
          userId: m.userId,
          schoolId,
          isAdmin: m.isAdmin ?? false,
          isMuted: m.isMuted ?? false,
          unreadCount: 0,
        }));
        await this.chatRepo.addManyMembers(memberData, tx);
      }

      return chat;
    });
  }

  async updateChat(chatId: string, dto: UpdateChatDto, userId: string) {
    await this.validation.validateChatExists(chatId);
    await this.validation.validateAdminRole(chatId, userId);

    const updated = await this.chatRepo.updateChat(chatId, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameAr !== undefined && { nameAr: dto.nameAr }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    return updated;
  }

  async deactivateChat(chatId: string, userId: string) {
    await this.validation.validateChatExists(chatId);
    await this.validation.validateAdminRole(chatId, userId);

    return this.chatRepo.updateChat(chatId, { isActive: false });
  }

  // =========================================================================
  // MEMBER MANAGEMENT
  // =========================================================================

  async addMembers(chatId: string, userIds: string[], adminUserId: string, schoolId: string) {
    this.validation.validateBulkMembersSize(userIds);
    await this.validation.validateChatIsActive(chatId);
    await this.validation.validateGroupChatOnly(chatId);
    await this.validation.validateAdminRole(chatId, adminUserId);
    await this.validation.validateMemberLimit(chatId, userIds.length);

    const results = { added: 0, rejoined: 0, skipped: 0, errors: [] as string[] };

    for (const uid of userIds) {
      try {
        await this.validation.validateUserExists(uid, schoolId);

        // Check if previously left - rejoin instead of creating new
        const existing = await this.chatRepo.findMemberIncludingLeft(chatId, uid);
        if (existing) {
          if (existing.leftAt) {
            await this.chatRepo.rejoinMember(chatId, uid);
            results.rejoined++;
          } else {
            results.skipped++; // Already active member
          }
        } else {
          await this.chatRepo.addMember({
            chatId,
            userId: uid,
            schoolId,
            isAdmin: false,
            isMuted: false,
            unreadCount: 0,
          });
          results.added++;
        }
      } catch (error) {
        results.errors.push(`User ${uid}: ${error.message}`);
      }
    }

    return results;
  }

  async removeMember(chatId: string, targetUserId: string, adminUserId: string) {
    await this.validation.validateChatIsActive(chatId);
    await this.validation.validateGroupChatOnly(chatId);
    await this.validation.validateAdminRole(chatId, adminUserId);
    await this.validation.validateMembership(chatId, targetUserId);
    await this.validation.validateNotLastAdmin(chatId, targetUserId);

    await this.chatRepo.removeMember(chatId, targetUserId);
    return { message: 'Member removed successfully' };
  }

  async leaveChat(chatId: string, userId: string) {
    await this.validation.validateMembership(chatId, userId);
    await this.validation.validateNotLastAdmin(chatId, userId);

    await this.chatRepo.removeMember(chatId, userId);
    return { message: 'You have left the chat' };
  }

  async updateMemberRole(
    chatId: string,
    targetUserId: string,
    isAdmin: boolean,
    adminUserId: string,
  ) {
    await this.validation.validateChatIsActive(chatId);
    await this.validation.validateAdminRole(chatId, adminUserId);
    const member = await this.validation.validateMembership(chatId, targetUserId);

    // If demoting, ensure not the last admin
    if (!isAdmin) {
      await this.validation.validateNotLastAdmin(chatId, targetUserId);
    }

    await this.chatRepo.updateMember(member.id, { isAdmin });
    return { message: isAdmin ? 'Member promoted to admin' : 'Member demoted from admin' };
  }

  async toggleMute(chatId: string, targetUserId: string, isMuted: boolean, adminUserId: string) {
    await this.validation.validateChatIsActive(chatId);
    await this.validation.validateAdminRole(chatId, adminUserId);
    const member = await this.validation.validateMembership(chatId, targetUserId);

    await this.chatRepo.updateMember(member.id, { isMuted });
    return { message: isMuted ? 'Member muted' : 'Member unmuted' };
  }

  // =========================================================================
  // READ STATUS
  // =========================================================================

  async markChatAsRead(chatId: string, userId: string) {
    await this.validation.validateMembership(chatId, userId);
    await this.chatRepo.markAsRead(chatId, userId);
    return { message: 'Chat marked as read' };
  }
}
