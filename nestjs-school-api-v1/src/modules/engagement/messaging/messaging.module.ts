import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { MessagingController } from './messaging.controller';
import { ChatRepository } from './repositories/chat.repository';
import { MessageRepository } from './repositories/message.repository';
import { MessagingValidationService } from './services/messaging-validation.service';
import { ChatService } from './services/chat.service';
import { MessageService } from './services/message.service';
import { MessagingQueryService } from './services/messaging-query.service';
import { MessagingStatisticsService } from './services/messaging-statistics.service';

@Module({
  imports: [PrismaModule, CacheModule.register({ ttl: 60_000, max: 500 })],
  controllers: [MessagingController],
  providers: [
    // Repositories
    ChatRepository,
    MessageRepository,
    // Services
    MessagingValidationService,
    ChatService,
    MessageService,
    MessagingQueryService,
    MessagingStatisticsService,
  ],
  exports: [ChatService, MessageService, MessagingQueryService],
})
export class MessagingModule {}
