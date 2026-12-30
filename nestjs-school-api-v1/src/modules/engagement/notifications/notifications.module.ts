import { Module, OnModuleInit } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { BullModule } from '@nestjs/bull';

import { NotificationsController } from './notifications.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { ExternalMessagingModule } from '../external-messaging/external-messaging.module';

// Repositories
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationTemplateRepository } from './repositories/notification-template.repository';

// Services
import { NotificationService } from './services/notification.service';
import { NotificationQueryService } from './services/notification-query.service';
import { NotificationSenderService } from './services/notification-sender.service';
import { NotificationTemplateService } from './services/notification-template.service';
import { NotificationValidationService } from './services/notification-validation.service';
import { NotificationEventsService } from './services/notification-events.service';
import { IdempotencyService } from './services/idempotency.service';
import { OutboxService } from './services/outbox.service';
import { NotificationPolicyService } from './services/notification-policy.service';

// Event Handlers
import { NotificationHandlers } from './events/handlers';

// Queue
import { NOTIFICATION_QUEUE, NotificationProcessor } from './jobs';

// All repositories
const repositories = [NotificationRepository, NotificationTemplateRepository];

// Core services
const services = [
  NotificationService,
  NotificationQueryService,
  NotificationSenderService,
  NotificationTemplateService,
  NotificationValidationService,
  NotificationEventsService,
  IdempotencyService,
  OutboxService,
  NotificationPolicyService,
];

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    CountersModule,
    ExternalMessagingModule,
    CacheModule.register({
      ttl: 60000, // 1 minute default TTL
      max: 100, // Maximum number of items in cache
    }),
    BullModule.registerQueue({
      name: NOTIFICATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    }),
  ],
  controllers: [NotificationsController],
  providers: [
    ...repositories,
    ...services,
    ...NotificationHandlers,
    // Queue Processor
    NotificationProcessor,
  ],
  exports: [
    // Export services for use by other modules
    NotificationSenderService,
    NotificationQueryService,
    NotificationEventsService,
    OutboxService,
  ],
})
export class NotificationsModule implements OnModuleInit {
  constructor(private readonly senderService: NotificationSenderService) {}

  onModuleInit() {
    // Start the scheduled notification processor when module initializes
    // Only start if Redis/Bull Queue is available
    void this.senderService.startScheduledProcessor().catch((error) => {
      console.warn(
        '⚠️ Failed to start scheduled notification processor. Redis may not be running.',
        error.message,
      );
    });
  }
}
