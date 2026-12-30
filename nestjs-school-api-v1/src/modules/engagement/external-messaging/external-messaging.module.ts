import { Injectable, Logger, Module, OnModuleInit } from '@nestjs/common';
import { BullModule, InjectQueue, Process, Processor } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NOTIFICATION_QUEUE } from '../notifications/jobs/notification.jobs';
import { NotificationPolicyService } from '../notifications/services/notification-policy.service';
import { ExternalMessageOutboxService } from './external-message-outbox.service';
import { ReminderSettingsService } from './reminder-settings.service';
import { ScheduledRemindersService } from './scheduled-reminders.service';
import { ExternalMessagingController } from './external-messaging.controller';

export const EXTERNAL_REMINDERS_JOB = 'external-reminders-tick';

/**
 * Cron-equivalent on the existing Bull/Redis infrastructure (no new
 * dependency): a repeatable one-minute job. The tick itself is idempotent,
 * so restarts and multiple instances cannot duplicate parent messages.
 */
@Injectable()
@Processor(NOTIFICATION_QUEUE)
export class ExternalRemindersProcessor {
  constructor(private readonly reminders: ScheduledRemindersService) {}

  @Process(EXTERNAL_REMINDERS_JOB)
  async handleTick() {
    return this.reminders.tick();
  }
}

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    BullModule.registerQueue({ name: NOTIFICATION_QUEUE }),
  ],
  controllers: [ExternalMessagingController],
  providers: [
    // TenantContextService comes from PrismaModule (shared ALS instance).
    NotificationPolicyService,
    ExternalMessageOutboxService,
    ReminderSettingsService,
    ScheduledRemindersService,
    ExternalRemindersProcessor,
  ],
  exports: [ExternalMessageOutboxService, ScheduledRemindersService],
})
export class ExternalMessagingModule implements OnModuleInit {
  private readonly logger = new Logger(ExternalMessagingModule.name);

  constructor(@InjectQueue(NOTIFICATION_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    try {
      await this.queue.add(
        EXTERNAL_REMINDERS_JOB,
        {},
        {
          repeat: { cron: '* * * * *' },
          jobId: EXTERNAL_REMINDERS_JOB,
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log('External reminders scheduler started (every minute)');
    } catch (error: any) {
      // Redis unavailable must not crash the API; outbox rows stay pending.
      this.logger.warn(`External reminders scheduler not started: ${error.message}`);
    }
  }
}
