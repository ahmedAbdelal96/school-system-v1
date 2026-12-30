import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { NotificationPolicyService } from './notification-policy.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationTemplateRepository } from '../repositories/notification-template.repository';
import { NotificationValidationService } from './notification-validation.service';
import { NotificationService } from './notification.service';
import { NotificationQueryService } from './notification-query.service';
import { IdempotencyService } from './idempotency.service';
import { OutboxService } from './outbox.service';
import { SendNotificationDto, BulkSendNotificationDto } from '../dto';
import { NotificationEntity } from '../entities';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../shared/constants/notification.enums';
import {
  NOTIFICATION_QUEUE,
  NotificationJobName,
  SendSingleNotificationJob,
  SendBulkNotificationJob,
  DEFAULT_JOB_OPTIONS,
  DELIVERY_JOB_OPTIONS,
} from '../jobs/notification.jobs';

@Injectable()
export class NotificationSenderService {
  private readonly tenantContext: TenantContextService;

  constructor(
    @InjectQueue(NOTIFICATION_QUEUE) private readonly notificationQueue: Queue,
    private readonly repository: NotificationRepository,
    private readonly templateRepo: NotificationTemplateRepository,
    private readonly validationService: NotificationValidationService,
    private readonly notificationService: NotificationService,
    private readonly queryService: NotificationQueryService,
    private readonly idempotencyService: IdempotencyService,
    private readonly outboxService: OutboxService,
    private readonly logger: AppLoggerService,
    @Optional() private readonly policy?: NotificationPolicyService,
    @Optional() tenantContext?: TenantContextService,
  ) {
    this.tenantContext = tenantContext ?? new TenantContextService();
    this.logger.setContext(NotificationSenderService.name);
  }

  /**
   * Producer school scope: explicit caller school wins, otherwise the
   * request tenant context (internal event handlers run inside it). A
   * conflict between the two is rejected instead of silently picking one.
   */
  private producerSchoolId(currentUser?: { schoolId?: string }): string | undefined {
    const contextSchoolId = this.tenantContext.getSchoolId() ?? undefined;
    if (currentUser?.schoolId && contextSchoolId && currentUser.schoolId !== contextSchoolId) {
      throw new Error('Notification producer school scope mismatch');
    }
    return currentUser?.schoolId ?? contextSchoolId;
  }

  /** Queue jobs must carry a schoolId; refuse to enqueue without one. */
  private requireProducerSchoolId(currentUser?: { schoolId?: string }): string {
    const schoolId = this.producerSchoolId(currentUser);
    if (!schoolId) {
      throw new Error(
        'Notification job rejected: schoolId is required (no producer school context)',
      );
    }
    return schoolId;
  }

  // =========================================================================
  // SEND SINGLE NOTIFICATION (via Queue)
  // =========================================================================

  async send(
    dto: SendNotificationDto,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationEntity> {
    this.logger.log(`Queueing notification for user: ${dto.userId}`, 'send');

    const schoolId = this.producerSchoolId(currentUser);
    const { result } = await this.idempotencyService.execute<NotificationEntity>({
      key: dto.idempotencyKey,
      scope: this.buildIdempotencyScope('single', schoolId, dto.userId),
      requestPayload: dto,
      handler: async () => {
        // For immediate response, create notification directly
        const notification = await this.notificationService.create(
          dto,
          schoolId ? { schoolId } : currentUser,
        );

        // Invalidate cache
        await this.queryService.invalidateUnreadCountCache(dto.userId);

        return notification;
      },
    });

    return result;
  }

  // =========================================================================
  // SEND VIA QUEUE (Fire and Forget)
  // =========================================================================

  async sendAsync(
    dto: SendNotificationDto,
    currentUser?: { schoolId?: string },
  ): Promise<{ jobId: string | number }> {
    this.logger.log(`Queueing async notification for user: ${dto.userId}`, 'sendAsync');

    const jobData: SendSingleNotificationJob = {
      userId: dto.userId,
      type: dto.type,
      title: dto.title,
      body: dto.body,
      priority: dto.priority,
      titleAr: dto.titleAr,
      data: dto.data,
      actionUrl: dto.actionUrl,
      imageUrl: dto.imageUrl,
      scheduledFor: dto.scheduledFor,
      expiresAt: dto.expiresAt,
      sendPushEnabled: dto.sendPushEnabled,
      sendEmailEnabled: dto.sendEmailEnabled,
      sendSmsEnabled: dto.sendSmsEnabled,
      schoolId: this.requireProducerSchoolId(currentUser),
    };

    const job = await this.notificationQueue.add(
      NotificationJobName.SEND_SINGLE,
      jobData,
      DEFAULT_JOB_OPTIONS,
    );

    return { jobId: job.id };
  }

  // =========================================================================
  // BULK SEND
  // =========================================================================

  async bulkSend(
    dto: BulkSendNotificationDto,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationEntity[]> {
    this.logger.log(`Bulk sending notifications to ${dto.userIds.length} users`, 'bulkSend');

    // Validate bulk limit
    this.validationService.validateBulkLimit(dto.userIds.length);

    const schoolId = this.producerSchoolId(currentUser);
    // Validate users exist (inside the producer school when known)
    const existingUserIds = await this.validationService.validateUsersExist(dto.userIds, schoolId);

    const { result: notifications } = await this.idempotencyService.execute<NotificationEntity[]>({
      key: dto.idempotencyKey,
      scope: this.buildIdempotencyScope('bulk', schoolId, null),
      requestPayload: { ...dto, userIds: [...existingUserIds].sort() },
      handler: async () => {
        const createdNotifications: NotificationEntity[] = [];

        // Create notifications for each user
        for (const userId of existingUserIds) {
          try {
            const notification = await this.notificationService.create(
              {
                userId,
                type: dto.type,
                priority: dto.priority,
                title: dto.title,
                titleAr: dto.titleAr,
                body: dto.body,
                data: dto.data,
                actionUrl: dto.actionUrl,
                imageUrl: dto.imageUrl,
                scheduledFor: dto.scheduledFor,
                expiresAt: dto.expiresAt,
                sendPushEnabled: dto.sendPushEnabled,
                sendEmailEnabled: dto.sendEmailEnabled,
                sendSmsEnabled: dto.sendSmsEnabled,
              },
              schoolId ? { schoolId } : currentUser,
            );

            createdNotifications.push(notification);

            // Invalidate cache
            await this.queryService.invalidateUnreadCountCache(userId);
          } catch (error: any) {
            this.logger.warn(
              `Failed to create notification for user ${userId}: ${error.message}`,
              'bulkSend',
            );
          }
        }

        return createdNotifications;
      },
    });

    this.logger.log(`Bulk send completed: ${notifications.length} notifications sent`, 'bulkSend');
    return notifications;
  }

  // =========================================================================
  // BULK SEND VIA QUEUE (Fire and Forget)
  // =========================================================================

  async bulkSendAsync(
    dto: BulkSendNotificationDto,
    currentUser?: { schoolId?: string },
  ): Promise<{ jobId: string | number }> {
    this.logger.log(`Queueing bulk notification for ${dto.userIds.length} users`, 'bulkSendAsync');

    // Validate bulk limit before queueing
    this.validationService.validateBulkLimit(dto.userIds.length);

    const jobData: SendBulkNotificationJob = {
      userIds: dto.userIds,
      type: dto.type,
      title: dto.title,
      body: dto.body,
      priority: dto.priority,
      titleAr: dto.titleAr,
      data: dto.data,
      actionUrl: dto.actionUrl,
      imageUrl: dto.imageUrl,
      scheduledFor: dto.scheduledFor,
      expiresAt: dto.expiresAt,
      sendPushEnabled: dto.sendPushEnabled,
      sendEmailEnabled: dto.sendEmailEnabled,
      sendSmsEnabled: dto.sendSmsEnabled,
      schoolId: this.requireProducerSchoolId(currentUser),
    };

    const job = await this.notificationQueue.add(
      NotificationJobName.SEND_BULK,
      jobData,
      DEFAULT_JOB_OPTIONS,
    );

    return { jobId: job.id };
  }

  // =========================================================================
  // SCHEDULE NOTIFICATION
  // =========================================================================

  async schedule(
    dto: SendNotificationDto,
    scheduledFor: Date,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationEntity> {
    this.validationService.validateScheduledDate(scheduledFor);

    return this.send(
      {
        ...dto,
        scheduledFor: scheduledFor.toISOString(),
      },
      currentUser,
    );
  }

  // =========================================================================
  // SEND FROM TEMPLATE
  // =========================================================================

  async sendFromTemplate(
    templateId: string,
    userId: string,
    variables: Record<string, any> = {},
    currentUser?: { schoolId?: string },
    idempotencyKey?: string,
  ): Promise<NotificationEntity> {
    this.logger.log(`Sending notification from template: ${templateId}`, 'sendFromTemplate');

    // Validate template
    await this.validationService.validateTemplateAccess(templateId, currentUser?.schoolId || null);
    await this.validationService.validateTemplateActive(templateId);

    const template = await this.templateRepo.findById(templateId);
    if (!template) {
      throw new NotFoundException('Template not found');
    }

    // Validate variables
    this.validationService.validateTemplateVariables(template.variables, variables);

    // Replace variables in title and body
    let title = template.titleEn;
    let titleAr = template.titleAr;
    let body = template.bodyEn;

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      title = title.replace(regex, String(value));
      titleAr = titleAr.replace(regex, String(value));
      body = body.replace(regex, String(value));
    }

    return this.send(
      {
        userId,
        type: template.type as unknown as NotificationType,
        title,
        titleAr,
        body,
        priority: NotificationPriority.Medium,
        idempotencyKey,
      },
      currentUser,
    );
  }

  // =========================================================================
  // PROCESS SCHEDULED NOTIFICATIONS
  // =========================================================================

  async processScheduledNotifications(): Promise<number> {
    this.logger.log('Processing scheduled notifications', 'processScheduled');

    // Cross-school system scan; each notification is then handled inside
    // its own school scope.
    const scheduledNotifications = await this.tenantContext.runAsSystem(() =>
      this.repository.findScheduledNotifications(),
    );

    let processed = 0;

    for (const notification of scheduledNotifications) {
      if (!notification.schoolId) {
        this.logger.warn(
          `Scheduled notification ${notification.id} skipped: missing schoolId`,
          'processScheduled',
        );
        continue;
      }
      try {
        await this.tenantContext.run(notification.schoolId, async () => {
          await this.queueDelivery(notification as any, {
            sendPushEnabled: notification.sendPushEnabled,
            sendEmailEnabled: notification.sendEmailEnabled,
            sendSmsEnabled: notification.sendSmsEnabled,
          });

          await this.notificationService.markAsSent(notification.id);
        });
        processed++;
      } catch (error: any) {
        this.logger.error(
          `Failed to process scheduled notification ${notification.id}: ${error.message}`,
          error.stack,
          'processScheduled',
        );
      }
    }

    this.logger.log(`Processed ${processed} scheduled notifications`, 'processScheduled');

    return processed;
  }

  // =========================================================================
  // START SCHEDULED JOB PROCESSOR
  // =========================================================================

  async startScheduledProcessor(): Promise<void> {
    // Remove the previous minute schedule so upgrades do not run two pollers.
    const existing = await this.notificationQueue.getRepeatableJobs();
    for (const job of existing) {
      if (job.name === NotificationJobName.PROCESS_SCHEDULED && job.cron === '* * * * *') {
        await this.notificationQueue.removeRepeatableByKey(job.key);
      }
    }
    await this.notificationQueue.add(
      NotificationJobName.PROCESS_SCHEDULED,
      {},
      {
        repeat: {
          every: 15000,
        },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );

    this.logger.log('Scheduled notification processor started', 'startScheduledProcessor');
  }

  // =========================================================================
  // CONVENIENCE METHODS (For other modules)
  // =========================================================================

  async notifyUser(
    userId: string,
    type: NotificationType | string,
    title: string,
    body: string,
    options: {
      /** Producer school; defaults to the request tenant context. Required for async jobs. */
      schoolId?: string;
      priority?: NotificationPriority | string;
      titleAr?: string;
      data?: Record<string, any>;
      actionUrl?: string;
      imageUrl?: string;
    } = {},
  ): Promise<NotificationEntity> {
    return this.send(
      {
        userId,
        type: type as NotificationType,
        title,
        body,
        priority: (options.priority as NotificationPriority) || NotificationPriority.Medium,
        titleAr: options.titleAr,
        data: options.data,
        actionUrl: options.actionUrl,
        imageUrl: options.imageUrl,
      },
      { schoolId: options.schoolId },
    );
  }

  async notifyUsers(
    userIds: string[],
    type: NotificationType | string,
    title: string,
    body: string,
    options: {
      /** Producer school; defaults to the request tenant context. Required for async jobs. */
      schoolId?: string;
      priority?: NotificationPriority | string;
      titleAr?: string;
      data?: Record<string, any>;
      actionUrl?: string;
      imageUrl?: string;
    } = {},
  ): Promise<NotificationEntity[]> {
    return this.bulkSend(
      {
        userIds,
        type: type as NotificationType,
        title,
        body,
        priority: (options.priority as NotificationPriority) || NotificationPriority.Medium,
        titleAr: options.titleAr,
        data: options.data,
        actionUrl: options.actionUrl,
        imageUrl: options.imageUrl,
      },
      { schoolId: options.schoolId },
    );
  }

  // =========================================================================
  // ASYNC CONVENIENCE METHODS (Fire and Forget)
  // =========================================================================

  async notifyUserAsync(
    userId: string,
    type: NotificationType | string,
    title: string,
    body: string,
    options: {
      /** Producer school; defaults to the request tenant context. Required for async jobs. */
      schoolId?: string;
      priority?: NotificationPriority | string;
      titleAr?: string;
      data?: Record<string, any>;
      actionUrl?: string;
      imageUrl?: string;
    } = {},
  ): Promise<{ jobId: string | number }> {
    return this.sendAsync(
      {
        userId,
        type: type as NotificationType,
        title,
        body,
        priority: (options.priority as NotificationPriority) || NotificationPriority.Medium,
        titleAr: options.titleAr,
        data: options.data,
        actionUrl: options.actionUrl,
        imageUrl: options.imageUrl,
      },
      { schoolId: options.schoolId },
    );
  }

  async notifyUsersAsync(
    userIds: string[],
    type: NotificationType | string,
    title: string,
    body: string,
    options: {
      /** Producer school; defaults to the request tenant context. Required for async jobs. */
      schoolId?: string;
      priority?: NotificationPriority | string;
      titleAr?: string;
      data?: Record<string, any>;
      actionUrl?: string;
      imageUrl?: string;
    } = {},
  ): Promise<{ jobId: string | number }> {
    return this.bulkSendAsync(
      {
        userIds,
        type: type as NotificationType,
        title,
        body,
        priority: (options.priority as NotificationPriority) || NotificationPriority.Medium,
        titleAr: options.titleAr,
        data: options.data,
        actionUrl: options.actionUrl,
        imageUrl: options.imageUrl,
      },
      { schoolId: options.schoolId },
    );
  }

  // =========================================================================
  // QUEUE DELIVERY (Private)
  // =========================================================================

  private async queueDelivery(
    notification: NotificationEntity,
    options: {
      sendPushEnabled?: boolean;
      sendEmailEnabled?: boolean;
      sendSmsEnabled?: boolean;
    },
    context?: {
      schoolId?: string | null;
      idempotencyKey?: string;
    },
  ): Promise<void> {
    try {
      if (!notification.schoolId) {
        this.logger.error(
          `Delivery for notification ${notification.id} rejected: missing schoolId`,
          undefined,
          'queueDelivery',
        );
        return;
      }
      if (context?.schoolId && context.schoolId !== notification.schoolId) {
        this.logger.error(
          `Delivery for notification ${notification.id} rejected: school scope mismatch`,
          undefined,
          'queueDelivery',
        );
        return;
      }
      if (this.policy) {
        const policy = await this.policy.get(notification.schoolId);
        options = {
          sendPushEnabled: Boolean(options.sendPushEnabled && policy.notificationPushEnabled),
          sendEmailEnabled: Boolean(options.sendEmailEnabled && policy.notificationEmailEnabled),
          sendSmsEnabled: Boolean(options.sendSmsEnabled && policy.notificationSmsEnabled),
        };
      }
      if (!options.sendPushEnabled && !options.sendEmailEnabled && !options.sendSmsEnabled) return;
      const baseData = {
        schoolId: notification.schoolId,
        notificationId: notification.id,
        userId: notification.userId,
        title: notification.title,
        titleAr: notification.titleAr,
        body: notification.body,
        data: notification.data,
        actionUrl: notification.actionUrl,
        imageUrl: notification.imageUrl,
      };

      // Resolve recipient contacts once at enqueue time to avoid repeated DB reads per retry.
      const shouldResolveContacts =
        Boolean(options.sendEmailEnabled) || Boolean(options.sendSmsEnabled);
      let recipientUser: {
        schoolId?: string | null;
        email?: string | null;
        phone?: string | null;
      } | null = null;

      if (shouldResolveContacts) {
        try {
          recipientUser = await this.validationService.validateUserExists(notification.userId);
          if (recipientUser.schoolId !== notification.schoolId) {
            this.logger.warn(
              `Recipient ${notification.userId} is outside notification school scope; contacts not used`,
              'queueDelivery',
            );
            recipientUser = null;
          }
        } catch (error: any) {
          // Contact resolution must not block other channels (e.g., push).
          this.logger.warn(
            `Failed to resolve recipient contacts for user ${notification.userId}: ${error.message}`,
            'queueDelivery',
          );
        }
      }

      const enqueueChannel = async (
        channel: 'push' | 'email' | 'sms',
        jobName: NotificationJobName,
      ) => {
        const jobPayload =
          channel === 'email'
            ? { ...baseData, userEmail: recipientUser?.email ?? undefined }
            : channel === 'sms'
              ? { ...baseData, userPhone: recipientUser?.phone ?? undefined }
              : baseData;

        const outbox = await this.outboxService.createEvent({
          aggregateType: 'UserNotification',
          aggregateId: notification.id,
          eventType: `notification.delivery.${channel}`,
          payload: jobPayload,
          schoolId: notification.schoolId,
          idempotencyScope: context?.idempotencyKey
            ? this.buildIdempotencyScope('delivery', context?.schoolId, notification.userId)
            : undefined,
          idempotencyKey: context?.idempotencyKey,
          maxRetries: DELIVERY_JOB_OPTIONS.attempts,
        });

        await this.notificationQueue.add(
          jobName,
          { ...jobPayload, outboxEventId: outbox.id },
          { ...DELIVERY_JOB_OPTIONS, jobId: `delivery-${outbox.id}` },
        );
      };

      // Queue Push Notification
      if (options.sendPushEnabled) {
        await enqueueChannel('push', NotificationJobName.DELIVER_PUSH);
      }

      // Queue Email
      if (options.sendEmailEnabled && recipientUser?.email) {
        await enqueueChannel('email', NotificationJobName.DELIVER_EMAIL);
      } else if (options.sendEmailEnabled) {
        this.logger.warn(
          `Skipping email delivery for notification ${notification.id}: user has no email`,
          'queueDelivery',
        );
      }

      // Queue SMS
      if (options.sendSmsEnabled && recipientUser?.phone) {
        await enqueueChannel('sms', NotificationJobName.DELIVER_SMS);
      } else if (options.sendSmsEnabled) {
        this.logger.warn(
          `Skipping SMS delivery for notification ${notification.id}: user has no phone`,
          'queueDelivery',
        );
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to queue delivery for notification ${notification.id}: ${error.message}`,
        error.stack,
        'queueDelivery',
      );
      // Don't throw - notification was created, delivery failure is non-critical
    }
  }

  private buildIdempotencyScope(
    operation: 'single' | 'bulk' | 'delivery',
    schoolId?: string | null,
    userId?: string | null,
  ): string {
    const normalizedSchool = schoolId ?? 'company';
    const normalizedUser = userId ?? 'all';
    return `notifications:${operation}:${normalizedSchool}:${normalizedUser}`;
  }
}
