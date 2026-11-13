import { Controller, Get, Post, Delete, Body, Query, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { ChatService } from './services/chat.service';
import { MessageService } from './services/message.service';
import { MessagingQueryService } from './services/messaging-query.service';
import {
  CreateChatDto,
  CreateMessageDto,
  QueryChatsDto,
  QueryMessagesDto,
  AddMembersDto,
} from './dto';

/**
 * Messaging Controller (MVP scope)
 * - Create individual/group chats
 * - List my chats
 * - Add/remove group members
 * - Send text messages
 * - Get chat messages
 * - Unread count + mark as read
 */
@ApiTags('Messaging & Chats')
@Controller('messaging')
export class MessagingController {
  constructor(
    private readonly chatService: ChatService,
    private readonly messageService: MessageService,
    private readonly queryService: MessagingQueryService,
  ) {}

  // =========================================================================
  // CHAT MVP
  // =========================================================================

  @Post('chats')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async createChat(
    @Body() dto: CreateChatDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    const data = await this.chatService.createChat(dto, userId, schoolId);
    return { success: true, data, message: 'Chat created successfully' };
  }

  @Get('chats')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async findMyChats(
    @Query() query: QueryChatsDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.queryService.findMyChats(query, userId, schoolId);
  }

  // =========================================================================
  // GROUP MEMBERS MVP
  // =========================================================================

  @Post('chats/:chatId/members')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async addMembers(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Body() dto: AddMembersDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    const data = await this.chatService.addMembers(chatId, dto.userIds, userId, schoolId);
    return { success: true, data, message: 'Members processed' };
  }

  @Delete('chats/:chatId/members/:targetUserId')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async removeMember(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Param('targetUserId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.removeMember(chatId, targetUserId, userId);
  }

  // =========================================================================
  // MESSAGES MVP
  // =========================================================================

  @Post('chats/:chatId/messages')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async sendMessage(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Body() dto: CreateMessageDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    const data = await this.messageService.sendMessage(chatId, dto, userId, schoolId);
    return { success: true, data, message: 'Message sent' };
  }

  @Get('chats/:chatId/messages')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async findMessages(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Query() query: QueryMessagesDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.queryService.findMessages(chatId, query, userId, schoolId);
  }

  // =========================================================================
  // READ/UNREAD MVP
  // =========================================================================

  @Post('chats/:chatId/read')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async markAsRead(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.messageService.markAsRead(chatId, userId);
  }

  @Get('chats/:chatId/unread-count')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async getUnreadCount(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @CurrentUser('id') userId: string,
  ) {
    const count = await this.queryService.getUnreadCount(chatId, userId);
    return { success: true, data: { count } };
  }

  @Get('unread-total')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  async getTotalUnreadCount(
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    const count = await this.queryService.getTotalUnreadCount(userId, schoolId);
    return { success: true, data: { count } };
  }
}
