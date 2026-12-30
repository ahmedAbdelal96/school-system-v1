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
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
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
  private readonly tenantContext: TenantContextService;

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
    @Optional() tenantContext?: TenantContextService,
  ) {
    // Shared ALS instance comes from PrismaModule in DI; the fallback only
    // serves manually constructed instances (unit tests).
    this.tenantContext = tenantContext ?? new TenantContextService();
    this.logger.setContext(NotificationProcessor.name);
  }

  /**
   * Fail-closed tenant gate for queue jobs: a job without a valid schoolId
   * is rejected (logged + thrown, so Bull records the failure/dead-letter)
   * and never processed or delivered. There is no fallback to the
   * recipient's school and no unscoped processing.
   */
  private requireJobSchoolId(
    data: { schoolId?: string | null } | undefined,
    jobName: string,
  ): string {
    const schoolId = data?.schoolId;
    if (typeof schoolId !== 'string' || schoolId.trim().length === 0) {
      this.logger.error(
        `Notification job ${jobName} rejected: missing schoolId`,
        undefined,
        'requireJobSchoolId',
      );
      throw new Error(`Notification job ${jobName} rejected: missing schoolId`);
    }
    return schoolId;
  }

  // =========================================================================
  // SEND SINGLE NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.SEND_SINGLE)
  async handleSendSingle(job: Job<SendSingleNotificationJob>) {
    const schoolId = this.requireJobSchoolId(job.data, NotificationJobName.SEND_SINGLE);
    return this.tenantContext.run(schoolId, () => this.handleSendSingleScoped(job, schoolId));
  }

  private async handleSendSingleScoped(job: Job<SendSingleNotificationJob>, schoolId: string) {
    this.logger.log(
      `Processing single notification job ${job.id} for user ${job.data.userId}`,
      'handleSendSingle',
    );

    const data = job.data;

    try {
      // Resolve the recipient inside the job's declared tenant. Never fall back from
      // a conflicting job school to the user's school silently.
      const user = await this.resolveJobUser(data.userId, schoolId);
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
    const schoolId = this.requireJobSchoolId(job.data, NotificationJobName.SEND_BULK);
    return this.tenantContext.run(schoolId, () => this.handleSendBulkScoped(job, schoolId));
  }

  private async handleSendBulkScoped(job: Job<SendBulkNotificationJob>, schoolId: string) {
    this.logger.log(
      `Processing bulk notification job ${job.id} for ${job.data.userIds.length} users`,
      'handleSendBulk',
    );

    const data = job.data;
    const results: { userId: string; notificationId?: string; error?: string }[] = [];

    try {
      // Validate users exist
      const existingUserIds = await this.validationService.validateUsersExist(data.userIds, schoolId);

      for (const userId of existingUserIds) {
        try {
          const user = await this.resolveJobUser(userId, schoolId);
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
    // Legitimate cross-school system scan (bounded, scheduled/outbox rows
    // only); every release below re-scopes to that row's school before any
    // tenant data is touched.
    return this.tenantContext.runAsSystem(() => this.handleProcessScheduledSystem());
  }

  private async handleProcessScheduledSystem() {
    const due = await this.repository.findScheduledNotifications();
    let processed = 0;
    let releaseFailed = 0;
    for (const notification of due) {
      if (!notification.schoolId) {
        releaseFailed++;
        this.logger.warn(
          `Scheduled notification ${notification.id} skipped: missing schoolId`,
          'handleProcessScheduled',
        );
        continue;
      }
      try {
        await this.tenantContext.run(notification.schoolId, async () => {
          const policy = this.policy ? await this.policy.get(notification.schoolId) : null;
          const released = await this.prisma.$transaction(async (tx) => {
            const updated = await tx.userNotifications.updateMany({
              where: {
                id: notification.id,
                schoolId: notification.schoolId,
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
        });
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
      const payloadSchoolId = (event.payload as { schoolId?: string } | null)?.schoolId;
      if (!event.schoolId || (payloadSchoolId && payloadSchoolId !== event.schoolId)) {
        enqueueFailed++;
        this.logger.warn(
          `Outbox event ${event.id} skipped: missing or mismatched schoolId`,
          'handleProcessScheduled',
        );
        continue;
      }
      try {
        await this.notificationQueue.add(
          name,
          { ...(event.payload as object), schoolId: event.schoolId, outboxEventId: event.id },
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
    const schoolId = this.requireJobSchoolId(job.data, NotificationJobName.DELIVER_PUSH);
    return this.tenantContext.run(schoolId, () => this.handleDeliverPushScoped(job, schoolId));
  }

  private async handleDeliverPushScoped(job: Job<DeliverPushJob>, schoolId: string) {
    await this.verifyDeliveryTarget(job.data, schoolId);
    if (await this.suppressDisabledChannel(job.data, 'push')) return { delivered: false, suppressed: true };
    this.logger.debug(
      `Delivering push notification ${job.data.notificationId}`,
      'handleDeliverPush',
    );

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    // No push provider exists yet: record the explicit not-configured state
    // instead of retrying forever or claiming delivery.
    if (job.data.outboxEventId) {
      await this.outboxService.markNotConfigured(
        job.data.outboxEventId,
        'Push notification delivery is not configured',
      );
    }
    return { delivered: false, channel: 'push', notConfigured: true };
  }

  // =========================================================================
  // DELIVER EMAIL NOTIFICATION
  // =========================================================================

  @Process(NotificationJobName.DELIVER_EMAIL)
  async handleDeliverEmail(job: Job<DeliverEmailJob>) {
    const schoolId = this.requireJobSchoolId(job.data, NotificationJobName.DELIVER_EMAIL);
    return this.tenantContext.run(schoolId, () => this.handleDeliverEmailScoped(job, schoolId));
  }

  private async handleDeliverEmailScoped(job: Job<DeliverEmailJob>, schoolId: string) {
    // Verify first, and resolve the address from the DB user inside the
    // job's school; a payload-supplied address is never trusted.
    const recipientUser = await this.verifyDeliveryTarget(job.data, schoolId);
    if (await this.suppressDisabledChannel(job.data, 'email')) return { delivered: false, suppressed: true };
    this.logger.debug(
      `Delivering email notification ${job.data.notificationId}`,
      'handleDeliverEmail',
    );

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    const recipient = recipientUser.email;
    if (!recipient) {
      throw new Error(`No email found for user ${job.data.userId}`);
    }

    const result = await this.messageSender.sendEmail({
      recipient,
      subject: job.data.title,
      message: job.data.body,
      htmlContent: this.buildSimpleHtml(job.data.title, job.data.body, job.data.actionUrl),
    });

    if (result.status === MessageStatus.NOT_CONFIGURED) {
      if (job.data.outboxEventId) {
        await this.outboxService.markNotConfigured(
          job.data.outboxEventId,
          result.error || 'Email provider is not configured',
        );
      }
      return { delivered: false, channel: 'email', notConfigured: true };
    }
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
    const schoolId = this.requireJobSchoolId(job.data, NotificationJobName.DELIVER_SMS);
    return this.tenantContext.run(schoolId, () => this.handleDeliverSmsScoped(job, schoolId));
  }

  private async handleDeliverSmsScoped(job: Job<DeliverSmsJob>, schoolId: string) {
    const recipientUser = await this.verifyDeliveryTarget(job.data, schoolId);
    if (await this.suppressDisabledChannel(job.data, 'sms')) return { delivered: false, suppressed: true };
    this.logger.debug(`Delivering SMS notification ${job.data.notificationId}`, 'handleDeliverSms');

    if (job.data.outboxEventId) {
      await this.outboxService.markProcessing(job.data.outboxEventId);
    }

    const recipient = recipientUser.phone;
    if (!recipient) {
      throw new Error(`No phone number found for user ${job.data.userId}`);
    }

    const result = await this.messageSender.sendSms({
      recipient,
      message: `${job.data.title}\n${job.data.body}`,
    });

    if (result.status === MessageStatus.NOT_CONFIGURED) {
      if (job.data.outboxEventId) {
        await this.outboxService.markNotConfigured(
          job.data.outboxEventId,
          result.error || 'SMS provider is not configured',
        );
      }
      return { delivered: false, channel: 'sms', notConfigured: true };
    }
    if (result.status !== MessageStatus.SUCCESS) {
      throw new Error(result.error || 'SMS provider failed');
    }

    await this.tryMarkOutboxCompleted(job.data.outboxEventId, 'handleDeliverSms');

    return { delivered: true, channel: 'sms' };
  }

  @Process(NotificationJobName.DEAD_LETTER)
  async handleDeadLetter(job: Job<DeadLetterJob>) {
    this.logger.error(
      `Dead-letter notification job captured: source=${job.data.sourceJobName} id=${job.data.sourceJobId} school=${job.data.schoolId ?? 'none'} error=${job.data.errorMessage}`,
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
    // Bounded system bookkeeping only (outbox status by id + dead-letter
    // enqueue); no tenant data is read or delivered here.
    return this.tenantContext.runAsSystem(() => this.onFailedSystem(job, error));
  }

  private async onFailedSystem(job: Job, error: Error) {
    this.logger.error(
      `Job ${job.id} (${job.name}) failed: ${error.message}`,
      error.stack,
      'onFailed',
    );

    const payload = job.data as { outboxEventId?: string; schoolId?: string } | undefined;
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
        schoolId: payload?.schoolId,
        outboxEventId,
        sourceJobId: job.id,
        sourceJobName: job.name,
        payload: (job.data as Record<string, any>) ?? {},
        errorMessage: error.message,
      } satisfies DeadLetterJob);
    }
  }

  private async suppressDisabledChannel(
    data: { schoolId: string; notificationId: string; outboxEventId?: string },
    channel: 'push' | 'email' | 'sms',
  ): Promise<boolean> {
    if (!this.policy) return false;
    const policy = await this.policy.get(data.schoolId);
    const enabled = channel === 'push' ? policy.notificationPushEnabled :
      channel === 'email' ? policy.notificationEmailEnabled : policy.notificationSmsEnabled;
    if (enabled) return false;
    if (data.outboxEventId) await this.outboxService.markSuppressed(data.outboxEventId);
    return true;
  }

  /**
   * The notification row and the recipient user must both belong to the
   * job's school before anything is delivered. Returns the DB contact
   * details so delivery never trusts a payload-supplied address.
   */
  private async verifyDeliveryTarget(
    data: { notificationId: string; userId: string },
    schoolId: string,
  ): Promise<{ email: string | null; phone: string | null }> {
    const notification = await this.prisma.userNotifications.findFirst({
      where: { id: data.notificationId, schoolId, userId: data.userId },
      select: { id: true },
    });
    if (!notification) {
      throw new Error(
        `Notification ${data.notificationId} does not belong to the job school scope; delivery rejected`,
      );
    }
    const user = await this.prisma.users.findFirst({
      where: { id: data.userId, schoolId, status: 'Active', isDeleted: false },
      select: { email: true, phone: true },
    });
    if (!user) {
      throw new Error(
        `Recipient ${data.userId} does not belong to the job school scope; delivery rejected`,
      );
    }
    return user;
  }

  private async resolveJobUser(userId: string, schoolId: string) {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, schoolId },
      select: { id: true, schoolId: true, status: true, isDeleted: true },
    });

    if (!user) {
      throw new Error(`Notification school scope mismatch for user ${userId}`);
    }

    if (user.status !== 'Active' || user.isDeleted) {
      throw new Error(`User ${userId} is not active`);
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
