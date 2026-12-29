import { ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { NotificationPolicyService } from './notification-policy.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationValidationService } from './notification-validation.service';
import { SendNotificationDto } from '../dto';
import { NotificationEntity } from '../entities';
import { NotificationPriority, Prisma } from '@prisma/client';
import { DELIVERY_JOB_OPTIONS } from '../jobs/notification.jobs';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: NotificationRepository,
    private readonly validationService: NotificationValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
    @Optional() private readonly policy?: NotificationPolicyService,
  ) {
    this.logger.setContext(NotificationService.name);
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(
    dto: SendNotificationDto,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationEntity> {
    this.logger.log(`Creating notification for user: ${dto.userId}`, 'create');

    // Validate user exists
    const user = await this.validationService.validateUserExists(dto.userId);
    if (currentUser?.schoolId && user.schoolId !== currentUser.schoolId) {
      throw new ForbiddenException('Recipient does not belong to the active school');
    }

    // Validate scheduled date if provided
    if (dto.scheduledFor) {
      this.validationService.validateScheduledDate(new Date(dto.scheduledFor));
    }

    const wantsExternalDelivery = dto.sendPushEnabled || dto.sendEmailEnabled || dto.sendSmsEnabled;
    const channelPolicy = !dto.scheduledFor && wantsExternalDelivery && this.policy
      ? await this.policy.get(user.schoolId || currentUser?.schoolId!)
      : null;

    const notification = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          school: {
            connect: { id: user.schoolId || currentUser?.schoolId },
          },
          user: { connect: { id: dto.userId } },
          type: dto.type as any,
          priority: (dto.priority as NotificationPriority) || 'Medium',
          title: dto.title,
          titleAr: dto.titleAr || '',
          body: dto.body,
          data: dto.data || undefined,
          actionUrl: dto.actionUrl,
          imageUrl: dto.imageUrl,
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          sendPushEnabled: dto.sendPushEnabled ?? true,
          sendEmailEnabled: dto.sendEmailEnabled ?? false,
          sendSmsEnabled: dto.sendSmsEnabled ?? false,
          isSent: !dto.scheduledFor,
          sentAt: !dto.scheduledFor ? new Date() : null,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        created.schoolId,
        'notifications',
        {
          total: 1,
          unread: created.isRead ? 0 : 1,
          read: created.isRead ? 1 : 0,
          sent: created.isSent ? 1 : 0,
          scheduled: created.isSent ? 0 : 1,
        },
        'list',
        tx as any,
      );

      if (!dto.scheduledFor) {
        const channels = [
          dto.sendPushEnabled && (!channelPolicy || channelPolicy.notificationPushEnabled) && 'push',
          dto.sendEmailEnabled && (!channelPolicy || channelPolicy.notificationEmailEnabled) && 'email',
          dto.sendSmsEnabled && (!channelPolicy || channelPolicy.notificationSmsEnabled) && 'sms',
        ].filter((channel): channel is string => Boolean(channel));
        for (const channel of channels) {
          await tx.outboxEvents.create({ data: {
            aggregateType: 'UserNotification', aggregateId: created.id,
            eventType: `notification.delivery.${channel}`, schoolId: created.schoolId,
            payload: { schoolId: created.schoolId, notificationId: created.id, userId: created.userId,
              title: created.title, titleAr: created.titleAr, body: created.body,
              actionUrl: created.actionUrl, imageUrl: created.imageUrl, data: created.data } as Prisma.InputJsonValue,
            maxRetries: DELIVERY_JOB_OPTIONS.attempts,
          } });
        }
      }

      return created;
    });

    this.logger.log(`Notification created: ${notification.id}`, 'create');

    return this.mapToEntity(notification);
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async markAsRead(notificationId: string, userId: string): Promise<NotificationEntity> {
    this.logger.log(`Marking notification as read: ${notificationId}`, 'markAsRead');

    await this.validationService.validateNotificationOwnership(notificationId, userId);

    const existing = await this.repository.findById(notificationId);

    const notification = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.markAsRead(notificationId, tx);

      if (existing && !existing.isRead && updated.isRead) {
        await this.countersService.transitionStatus(
          updated.schoolId,
          'notifications',
          'unread',
          'read',
          'list',
          tx as any,
        );
      }

      return updated;
    });

    return this.mapToEntity(notification);
  }

  async markAllAsRead(userId: string): Promise<number> {
    this.logger.log(`Marking all notifications as read for user: ${userId}`, 'markAllAsRead');

    const result = await this.prisma.$transaction(async (tx) => {
      return this.repository.markAllAsRead(userId, tx);
    });

    this.logger.log(`Marked ${result.count} notifications as read`, 'markAllAsRead');

    return result.count;
  }

  async markAsSent(notificationId: string): Promise<NotificationEntity> {
    const existing = await this.repository.findById(notificationId);

    const notification = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.markAsSent(notificationId, tx);

      if (existing && !existing.isSent && updated.isSent) {
        await this.countersService.transitionStatus(
          updated.schoolId,
          'notifications',
          'scheduled',
          'sent',
          'list',
          tx as any,
        );
      }

      return updated;
    });

    return this.mapToEntity(notification);
  }

  // =========================================================================
  // DELETE
  // =========================================================================

  async delete(notificationId: string, userId: string): Promise<void> {
    this.logger.log(`Deleting notification: ${notificationId}`, 'delete');

    await this.validationService.validateNotificationOwnership(notificationId, userId);

    const existing = await this.repository.findById(notificationId);

    await this.prisma.$transaction(async (tx) => {
      await this.repository.delete(notificationId, tx);

      if (existing) {
        await this.countersService.incrementCounters(
          existing.schoolId,
          'notifications',
          {
            total: -1,
            [existing.isRead ? 'read' : 'unread']: -1,
            [existing.isSent ? 'sent' : 'scheduled']: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Notification deleted: ${notificationId}`, 'delete');
  }

  async deleteExpired(): Promise<number> {
    this.logger.log('Deleting expired notifications', 'deleteExpired');

    const result = await this.prisma.$transaction(async (tx) => {
      return this.repository.deleteExpired(tx);
    });

    this.logger.log(`Deleted ${result.count} expired notifications`, 'deleteExpired');

    return result.count;
  }

  // =========================================================================
  // HELPER
  // =========================================================================

  private mapToEntity(notification: any): NotificationEntity {
    return {
      id: notification.id,
      schoolId: notification.schoolId,
      userId: notification.userId,
      type: notification.type,
      priority: notification.priority,
      title: notification.title,
      titleAr: notification.titleAr,
      body: notification.body,
      data: notification.data,
      isRead: notification.isRead,
      readAt: notification.readAt,
      isSent: notification.isSent,
      sentAt: notification.sentAt,
      scheduledFor: notification.scheduledFor,
      expiresAt: notification.expiresAt,
      actionUrl: notification.actionUrl,
      imageUrl: notification.imageUrl,
      sendPushEnabled: notification.sendPushEnabled,
      sendEmailEnabled: notification.sendEmailEnabled,
      sendSmsEnabled: notification.sendSmsEnabled,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
      user: notification.user
        ? {
            id: notification.user.id,
            fullName: notification.user.fullName,
            nameAr: notification.user.nameAr,
            avatar: notification.user.avatar,
          }
        : undefined,
    };
  }
}
