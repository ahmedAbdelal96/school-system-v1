import { Injectable } from '@nestjs/common';
import { ChatRepository } from '../repositories/chat.repository';
import { MessageRepository } from '../repositories/message.repository';

/**
 * Analytics and statistics for the Messaging module.
 * Provides aggregated data for dashboards and reports.
 */
@Injectable()
export class MessagingStatisticsService {
  constructor(
    private readonly chatRepo: ChatRepository,
    private readonly messageRepo: MessageRepository,
  ) {}

  async getSchoolStatistics(schoolId: string) {
    const [totalChats, activeChats, totalMessages, messagesByType] = await Promise.all([
      this.chatRepo.countChats({ schoolId }),
      this.chatRepo.countChats({ schoolId, isActive: true }),
      this.messageRepo.countTotalMessages(schoolId),
      this.messageRepo.countByType(schoolId),
    ]);

    return {
      chats: {
        total: totalChats,
        active: activeChats,
        inactive: totalChats - activeChats,
      },
      messages: {
        total: totalMessages,
        byType: messagesByType.map((t) => ({
          type: t.messageType,
          count: t._count,
        })),
      },
    };
  }

  async getTopActiveChats(schoolId: string, limit = 10) {
    const topChats = await this.messageRepo.countByChat(schoolId);
    return topChats.slice(0, limit).map((c) => ({
      chatId: c.chatId,
      messageCount: c._count,
    }));
  }

  async getTopActiveSenders(schoolId: string, limit = 10) {
    const topSenders = await this.messageRepo.countBySender(schoolId);
    return topSenders.slice(0, limit).map((s) => ({
      senderId: s.senderId,
      messageCount: s._count,
    }));
  }
}
