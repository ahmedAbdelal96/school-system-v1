import { Processor, Process, OnQueueFailed, OnQueueCompleted, InjectQueue } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NotificationQueryService } from '../services/notification-query.service';
import { NotificationPolicyService } from '../services/notification-policy.service';
import { NotificationService } from '../services/notification.service';
import { Queue } from 'bull';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationValidationService } from '../services/notification-validation.service';
import { OutboxService } from '../services/outbox.service';
import { MessageSenderService, MessageStatus } from '../../../../shared/services/message-sender';
import {
  NOTIFICATION_QUEUE,
  NotificationJobName,
  SendSingleNotificationJob,
  SendBulkNotificationJob,
  DeliverPushJob,
  DeliverEmailJob,
  DeliverSmsJob,
  DeadLetterJob,
  DELIVERY_JOB_OPTIONS,
} from './notification.jobs';

@Injectable()
@Processor(NOTIFICATION_QUEUE)
export class NotificationProcessor {
  constructor(
    @InjectQueue(NOTIFICATION_QUEUE) private readonly notificationQueue: Queue,
    private readonly prisma: PrismaService,
    private readonly repository: NotificationRepository,
    private readonly validationService: NotificationValidationService,
    private readonly outboxService: OutboxService,
    private readonly messageSender: MessageSenderService,
    private readonly logger: AppLoggerService,
    @Optional() private readonly queryService?: NotificationQueryService,
    @Optional() private readonly policy?: NotificationPolicyService,
    @Optional() private readonly notificationService?: NotificationService,
  ) {
    this.logger.setContext(NotificationProcessor.name);
  }

  // =========================================================================
  // SEND SINGLE NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.SEND_SINGLE)
  async handleSendSingle(job: Job<SendSingleNotificationJob>) {
    this.logger.log(
      `Processing single notification job ${job.id} for user ${job.data.userId}`,
      'handleSendSingle',
    );

    const data = job.data;

    try {
      // Resolve the recipient inside the job's declared tenant. Never fall back from
      // a conflicting job school to the user's school silently.
      const user = await this.resolveJobUser(data.userId, data.schoolId);
      if (this.notificationService) {
        const notification = await this.notificationService.create(data as any, { schoolId: user.schoolId! });
        await this.queryService?.invalidateUnreadCountCache(data.userId);
        return { notificationId: notification.id, success: true };
      }
      const policy = this.policy ? await this.policy.get(user.schoolId!) : null;

      // Create notification in database
      const notification = await this.prisma.$transaction(async (tx) => {
        return this.repository.create(
          {
            school: { connect: { id: user.schoolId! } },
            user: { connect: { id: data.userId } },
            type: data.type as any,
            priority: (data.priority as any) || 'Medium',
            title: data.title,
            titleAr: data.titleAr || '',
            body: data.body,
            data: data.data || undefined,
            actionUrl: data.actionUrl,
            imageUrl: data.imageUrl,
            scheduledFor: data.scheduledFor ? new Date(data.scheduledFor) : null,
            expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
            sendPushEnabled: data.sendPushEnabled ?? true,
            sendEmailEnabled: data.sendEmailEnabled ?? false,
            sendSmsEnabled: data.sendSmsEnabled ?? false,
            isSent: !data.scheduledFor,
            inAppVisible: policy?.notificationInAppEnabled ?? true,
            sentAt: !data.scheduledFor ? new Date() : null,
          },
          tx,
        );
      });

      this.logger.log(
        `Notification ${notification.id} created for user ${data.userId}`,
        'handleSendSingle',
      );

      return { notificationId: notification.id, success: true };
    } catch (error: any) {
      this.logger.error(
        `Failed to process notification job ${job.id}: ${error.message}`,
        error.stack,
        'handleSendSingle',
      );
      throw error;
    }
  }

  // =========================================================================
  // SEND BULK NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.SEND_BULK)
  async handleSendBulk(job: Job<SendBulkNotificationJob>) {
    this.logger.log(
      `Processing bulk notification job ${job.id} for ${job.data.userIds.length} users`,
      'handleSendBulk',
    );

    const data = job.data;
    const results: { userId: string; notificationId?: string; error?: string }[] = [];

    try {
      // Validate users exist
      const existingUserIds = await this.validationService.validateUsersExist(data.userIds);

      for (const userId of existingUserIds) {
        try {
          const user = await this.resolveJobUser(userId, data.schoolId);
          if (this.notificationService) {
            const notification = await this.notificationService.create({ ...data, userId } as any, { schoolId: user.schoolId! });
            await this.queryService?.invalidateUnreadCountCache(userId);
            results.push({ userId, notificationId: notification.id });
            continue;
          }
          const policy = this.policy ? await this.policy.get(user.schoolId!) : null;

          const notification = await this.prisma.$transaction(async (tx) => {
            return this.repository.create(
              {
                school: { connect: { id: user.schoolId! } },
                user: { connect: { id: userId } },
                type: data.type as any,
                priority: (data.priority as any) || 'Medium',
                title: data.title,
                titleAr: data.titleAr || '',
                body: data.body,
                data: data.data || undefined,
                actionUrl: data.actionUrl,
                imageUrl: data.imageUrl,
                scheduledFor: data.scheduledFor ? new Date(data.scheduledFor) : null,
                expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
                sendPushEnabled: data.sendPushEnabled ?? true,
                sendEmailEnabled: data.sendEmailEnabled ?? false,
                sendSmsEnabled: data.sendSmsEnabled ?? false,
                isSent: !data.scheduledFor,
                inAppVisible: policy?.notificationInAppEnabled ?? true,
                sentAt: !data.scheduledFor ? new Date() : null,
              },
              tx,
            );
          });

          results.push({ userId, notificationId: notification.id });
        } catch (error: any) {
          this.logger.warn(
            `Failed to create notification for user ${userId}: ${error.message}`,
            'handleSendBulk',
          );
          results.push({ userId, error: error.message });
        }
      }

      const successCount = results.filter((r) => r.notificationId).length;
      this.logger.log(
        `Bulk notification job ${job.id} completed: ${successCount}/${data.userIds.length} succeeded`,
        'handleSendBulk',
      );

      return { results, successCount, totalCount: data.userIds.length };
    } catch (error: any) {
      this.logger.error(
        `Failed to process bulk notification job ${job.id}: ${error.message}`,
        error.stack,
        'handleSendBulk',
      );
      throw error;
    }
  }

  // =========================================================================
  // PROCESS SCHEDULED NOTIFICATIONS
  // =========================================================================

  @Process(NotificationJobName.PROCESS_SCHEDULED)
  async handleProcessScheduled(_job: Job) {
    const due = await this.repository.findScheduledNotifications();
    let processed = 0;
    let releaseFailed = 0;
    for (const notification of due) {
      try {
        const policy = this.policy ? await this.policy.get(notification.schoolId) : null;
        const released = await this.prisma.$transaction(async (tx) => {
          const updated = await tx.userNotifications.updateMany({
            where: {
              id: notification.id,
              isSent: false,
              scheduledFor: { lte: new Date() },
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            data: { isSent: true, sentAt: new Date(), inAppVisible: policy?.notificationInAppEnabled ?? true },
          });
          if (!updated.count) return false;
          const channels = [
            notification.sendPushEnabled && (!policy || policy.notificationPushEnabled) && 'push',
            notification.sendEmailEnabled && (!policy || policy.notificationEmailEnabled) && 'email',
            notification.sendSmsEnabled && (!policy || policy.notificationSmsEnabled) && 'sms',
          ].filter((value): value is string => Boolean(value));
          for (const channel of channels) {
            const payload = {
              schoolId: notification.schoolId,
              notificationId: notification.id,
              userId: notification.userId,
              title: notification.title,
              titleAr: notification.titleAr,
              body: notification.body,
              actionUrl: notification.actionUrl,
              imageUrl: notification.imageUrl,
              data: notification.data,
            };
            await tx.outboxEvents.create({
              data: {
                aggregateType: 'UserNotification',
                aggregateId: notification.id,
                eventType: `notification.scheduled.${channel}`,
                schoolId: notification.schoolId,
                payload: payload as Prisma.InputJsonValue,
                maxRetries: DELIVERY_JOB_OPTIONS.attempts,
              },
            });
          }
          return true;
        });
        if (released) {
          processed++;
          await this.queryService?.invalidateUnreadCountCache(notification.userId);
        }
      } catch (error: any) {
        releaseFailed++;
        this.logger.warn(
          `Scheduled notification release failed: ${error.message}`,
          'handleProcessScheduled',
        );
      }
    }
    // Pending events remain recoverable if Redis is unavailable; stable job IDs
    // prevent simultaneous pollers from adding the same delivery twice.
    const pending = await this.prisma.outboxEvents.findMany({
      where: {
        status: 'Pending',
        eventType: {
          in: [
            'notification.scheduled.push',
            'notification.scheduled.email',
            'notification.scheduled.sms',
            'notification.delivery.push',
            'notification.delivery.email',
            'notification.delivery.sms',
          ],
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 300,
    });
    let enqueueFailed = 0;
    for (const event of pending) {
      const channel = event.eventType.split('.').pop();
      const name =
        channel === 'push'
          ? NotificationJobName.DELIVER_PUSH
          : channel === 'email'
            ? NotificationJobName.DELIVER_EMAIL
            : NotificationJobName.DELIVER_SMS;
      try {
        await this.notificationQueue.add(
          name,
          { ...(event.payload as object), outboxEventId: event.id },
          { ...DELIVERY_JOB_OPTIONS, jobId: `${event.eventType.startsWith('notification.scheduled.') ? 'scheduled' : 'delivery'}-${event.id}` },
        );
      } catch (error: any) {
        enqueueFailed++;
        this.logger.warn(
          `Scheduled notification enqueue failed: ${error.message}`,
          'handleProcessScheduled',
        );
      }
    }
    return { processed, releaseFailed, enqueueFailed };
  }

  // =========================================================================
  // DELIVER PUSH NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.DELIVER_PUSH)
  async handleDeliverPush(job: Job<DeliverPushJob>) {
    if (await this.suppressDisabledChannel(job.data, 'push')) return { delivered: false, suppressed: true };
    this.logger.debug(
      `Delivering push notification ${job.data.notificationId}`,
      'handleDeliverPush',
    );

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    // Let Bull record failure and route the outbox through its retry/dead-letter path.
    // No provider is configured; logging a notification is not delivery.
    throw new Error('Push notification delivery is not configured');
  }

  // =========================================================================
  // DELIVER EMAIL NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.DELIVER_EMAIL)
  async handleDeliverEmail(job: Job<DeliverEmailJob>) {
    if (await this.suppressDisabledChannel(job.data, 'email')) return { delivered: false, suppressed: true };
    this.logger.debug(
      `Delivering email notification ${job.data.notificationId}`,
      'handleDeliverEmail',
    );

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    const recipient =
      job.data.userEmail ??
      (await this.resolveRecipient(job.data.userId, 'email', job.data.schoolId));
    if (!recipient) {
      throw new Error(`No email found for user ${job.data.userId}`);
    }

    const result = await this.messageSender.sendEmail({
      recipient,
      subject: job.data.title,
      message: job.data.body,
      htmlContent: this.buildSimpleHtml(job.data.title, job.data.body, job.data.actionUrl),
    });

    if (result.status !== MessageStatus.SUCCESS) {
      throw new Error(result.error || 'Email provider failed');
    }

    await this.tryMarkOutboxCompleted(job.data.outboxEventId, 'handleDeliverEmail');

    return { delivered: true, channel: 'email' };
  }

  // =========================================================================
  // DELIVER SMS NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.DELIVER_SMS)
  async handleDeliverSms(job: Job<DeliverSmsJob>) {
    if (await this.suppressDisabledChannel(job.data, 'sms')) return { delivered: false, suppressed: true };
    this.logger.debug(`Delivering SMS notification ${job.data.notificationId}`, 'handleDeliverSms');

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    const recipient =
      job.data.userPhone ??
      (await this.resolveRecipient(job.data.userId, 'phone', job.data.schoolId));
    if (!recipient) {
      throw new Error(`No phone number found for user ${job.data.userId}`);
    }

    const result = await this.messageSender.sendSms({
      recipient,
      message: `${job.data.title}\n${job.data.body}`,
    });

    if (result.status !== MessageStatus.SUCCESS) {
      throw new Error(result.error || 'SMS provider failed');
    }

    await this.tryMarkOutboxCompleted(job.data.outboxEventId, 'handleDeliverSms');

    return { delivered: true, channel: 'sms' };
  }

  @Process(NotificationJobName.DEAD_LETTER)
  async handleDeadLetter(job: Job<DeadLetterJob>) {
    this.logger.error(
      `Dead-letter notification job captured: source=${job.data.sourceJobName} id=${job.data.sourceJobId} error=${job.data.errorMessage}`,
      undefined,
      'handleDeadLetter',
    );
    return { stored: true };
  }

  // =========================================================================
  // EVENT HANDLERS
  // =========================================================================

  @OnQueueCompleted()
  onCompleted(job: Job, result: any) {
    this.logger.debug(`Job ${job.id} (${job.name}) completed`, 'onCompleted');
  }

  @OnQueueFailed()
  async onFailed(job: Job, error: Error) {
    this.logger.error(
      `Job ${job.id} (${job.name}) failed: ${error.message}`,
      error.stack,
      'onFailed',
    );

    const payload = job.data as { outboxEventId?: string } | undefined;
    const outboxEventId = payload?.outboxEventId;
    const maxAttempts = Number(job.opts.attempts ?? 1);
    const attemptsMade = Number(job.attemptsMade ?? 1);
    const isFinalAttempt = attemptsMade >= maxAttempts;

    if (outboxEventId) {
      await this.outboxService.markFailedAttempt(outboxEventId, {
        attemptsMade,
        maxAttempts,
        errorMessage: error.message,
      });
    }

    if (isFinalAttempt && job.name !== NotificationJobName.DEAD_LETTER) {
      await this.notificationQueue.add(NotificationJobName.DEAD_LETTER, {
        outboxEventId,
        sourceJobId: job.id,
        sourceJobName: job.name,
        payload: (job.data as Record<string, any>) ?? {},
        errorMessage: error.message,
      } satisfies DeadLetterJob);
    }
  }

  private async suppressDisabledChannel(
    data: { schoolId?: string | null; notificationId: string; outboxEventId?: string },
    channel: 'push' | 'email' | 'sms',
  ): Promise<boolean> {
    if (!this.policy) return false;
    const schoolId = data.schoolId ?? (await this.prisma.userNotifications.findUnique({
      where: { id: data.notificationId }, select: { schoolId: true },
    }))?.schoolId;
    if (!schoolId) throw new Error('Notification school is unavailable');
    const policy = await this.policy.get(schoolId);
    const enabled = channel === 'push' ? policy.notificationPushEnabled :
      channel === 'email' ? policy.notificationEmailEnabled : policy.notificationSmsEnabled;
    if (enabled) return false;
    if (data.outboxEventId) await this.outboxService.markSuppressed(data.outboxEventId);
    return true;
  }

  private async resolveRecipient(
    userId: string,
    channel: 'email' | 'phone',
    schoolId?: string | null,
  ): Promise<string | null> {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, ...(schoolId ? { schoolId } : {}) },
      select: { email: true, phone: true },
    });

    if (!user) {
      return null;
    }

    if (channel === 'email') {
      return user.email ?? null;
    }

    return user.phone ?? null;
  }

  private async resolveJobUser(userId: string, requestedSchoolId?: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, schoolId: true, status: true, isDeleted: true },
    });

    if (!user || user.status !== 'Active' || user.isDeleted) {
      throw new Error(`User ${userId} is not active`);
    }

    if (!user.schoolId) {
      throw new Error(`User ${userId} has no school context`);
    }

    if (requestedSchoolId && requestedSchoolId !== user.schoolId) {
      throw new Error(`Notification school scope mismatch for user ${userId}`);
    }

    return user;
  }

  private buildSimpleHtml(title: string, body: string, actionUrl?: string): string {
    const actionHtml = actionUrl
      ? `<p><a href="${actionUrl}" target="_blank" rel="noopener noreferrer">Open Notification</a></p>`
      : '';
    return `<div><h3>${title}</h3><p>${body}</p>${actionHtml}</div>`;
  }

  // If status write fails after external delivery succeeds, do not throw and retry-send.
  private async tryMarkOutboxCompleted(
    outboxEventId: string | undefined,
    method: string,
  ): Promise<void> {
    if (!outboxEventId) {
      return;
    }

    try {
      await this.outboxService.markCompleted(outboxEventId);
    } catch (error: any) {
      this.logger.error(
        `Delivery sent but failed to mark outbox event ${outboxEventId} as completed: ${error.message}`,
        error?.stack,
        method,
      );
    }
  }
}
