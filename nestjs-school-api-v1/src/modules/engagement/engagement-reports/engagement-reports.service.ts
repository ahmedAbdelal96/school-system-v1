import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  EngagementChannelFilter,
  EngagementDetailsSortBy,
  EngagementDetailsSortOrder,
  EngagementOverviewTimeGrain,
  QueryEngagementOverviewDto,
} from './dto';
import {
  EngagementAudienceBreakdownEntity,
  EngagementChannelBreakdownEntity,
  EngagementOverviewBreakdownEntity,
  EngagementOverviewBreakdownResponseEntity,
  EngagementOverviewDetailRowEntity,
  EngagementOverviewDetailsResponseEntity,
  EngagementOverviewResponseEntity,
  EngagementOverviewSummaryEntity,
  EngagementOverviewTrendPointEntity,
  EngagementOverviewTrendResponseEntity,
  EngagementReportAlertEntity,
  EngagementReportMetadataEntity,
  EngagementTypeBreakdownEntity,
} from './entities';

type InternalAnnouncement = {
  id: string;
  title: string;
  type: string;
  audience: any;
  createdAt: Date;
  readCount: number;
};

type InternalNotification = {
  id: string;
  type: string;
  title: string;
  createdAt: Date;
  isSent: boolean;
  isRead: boolean;
  priority: string;
  roleName: string;
};

type InternalMessage = {
  id: string;
  chatId: string;
  messageType: string;
  createdAt: Date;
};

type InternalContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: EngagementOverviewTimeGrain;
  channelFilter?: EngagementChannelFilter;
  sortBy: EngagementDetailsSortBy;
  sortOrder: EngagementDetailsSortOrder;
  page: number;
  limit: number;
  announcements: InternalAnnouncement[];
  notifications: InternalNotification[];
  messages: InternalMessage[];
  activeChatMembers: number;
  activeChats: number;
  activeUsers: number;
};

@Injectable()
export class EngagementReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(EngagementReportsService.name);
  }

  async getOverview(
    query: QueryEngagementOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<EngagementOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'engagement-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryEngagementOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<EngagementOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'engagement-overview-trend'),
      summary,
      trend: this.buildTrend(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryEngagementOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<EngagementOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'engagement-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QueryEngagementOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<EngagementOverviewDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    const rows = this.sortRows(this.buildDetailsRows(context), context.sortBy, context.sortOrder);
    const total = rows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'engagement-overview-details'),
      summary,
      rows: rows.slice(start, start + context.limit),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages,
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QueryEngagementOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<InternalContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const { dateFrom, dateTo } = this.resolveDateRange(query.dateFrom, query.dateTo);

    const shouldLoadAnnouncements =
      !query.channel || query.channel === EngagementChannelFilter.Announcements;
    const shouldLoadNotifications =
      !query.channel || query.channel === EngagementChannelFilter.Notifications;
    const shouldLoadMessaging =
      !query.channel || query.channel === EngagementChannelFilter.Messaging;

    const announcementsPromise = shouldLoadAnnouncements
      ? this.prisma.announcements.findMany({
          where: {
            schoolId,
            isDeleted: false,
            createdAt: {
              gte: dateFrom,
              lte: dateTo,
            },
          },
          select: {
            id: true,
            title: true,
            announcementType: true,
            audience: true,
            createdAt: true,
            _count: {
              select: {
                readStatus: true,
              },
            },
          },
        })
      : Promise.resolve([] as any[]);

    const notificationsPromise = shouldLoadNotifications
      ? this.prisma.userNotifications.findMany({
          where: {
            schoolId,
            inAppVisible: true,
            createdAt: {
              gte: dateFrom,
              lte: dateTo,
            },
          },
          select: {
            id: true,
            type: true,
            title: true,
            createdAt: true,
            isSent: true,
            isRead: true,
            priority: true,
            user: {
              select: {
                roles: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        })
      : Promise.resolve([] as any[]);

    const messagesPromise = shouldLoadMessaging
      ? this.prisma.chatMessages.findMany({
          where: {
            schoolId,
            createdAt: {
              gte: dateFrom,
              lte: dateTo,
            },
          },
          select: {
            id: true,
            chatId: true,
            messageType: true,
            createdAt: true,
          },
        })
      : Promise.resolve([] as any[]);

    const [
      announcementsRaw,
      notificationsRaw,
      messagesRaw,
      activeChatMembers,
      activeChats,
      activeUsers,
    ] = await Promise.all([
      announcementsPromise,
      notificationsPromise,
      messagesPromise,
      shouldLoadMessaging
        ? this.prisma.chatMembers.count({ where: { schoolId, leftAt: null } })
        : Promise.resolve(0),
      shouldLoadMessaging
        ? this.prisma.chats.count({ where: { schoolId, isActive: true } })
        : Promise.resolve(0),
      this.prisma.users.count({ where: { schoolId, isDeleted: false } }),
    ]);

    const announcements: InternalAnnouncement[] = announcementsRaw.map((row) => ({
      id: row.id,
      title: row.title,
      type: row.announcementType,
      audience: row.audience,
      createdAt: row.createdAt,
      readCount: row._count?.readStatus || 0,
    }));

    const notifications: InternalNotification[] = notificationsRaw.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      createdAt: row.createdAt,
      isSent: row.isSent,
      isRead: row.isRead,
      priority: row.priority,
      roleName: row.user?.roles?.name || 'Unknown',
    }));

    const messages: InternalMessage[] = messagesRaw.map((row) => ({
      id: row.id,
      chatId: row.chatId,
      messageType: row.messageType,
      createdAt: row.createdAt,
    }));

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? EngagementOverviewTimeGrain.Day,
      channelFilter: query.channel,
      sortBy: query.sortBy ?? EngagementDetailsSortBy.CreatedAt,
      sortOrder: query.sortOrder ?? EngagementDetailsSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      announcements,
      notifications,
      messages,
      activeChatMembers,
      activeChats,
      activeUsers,
    };
  }

  private buildSummary(context: InternalContext): EngagementOverviewSummaryEntity {
    const announcementCount = context.announcements.length;
    const announcementReadCount = context.announcements.reduce(
      (sum, row) => sum + row.readCount,
      0,
    );

    const notificationCount = context.notifications.length;
    const notificationSentCount = context.notifications.filter((row) => row.isSent).length;
    const notificationReadCount = context.notifications.filter((row) => row.isRead).length;

    const messagingChatCount = context.activeChats;
    const messagingMessageCount = context.messages.length;

    return {
      announcementCount,
      announcementReadCount,
      announcementReadRate:
        announcementCount === 0
          ? 0
          : this.toPercent((announcementReadCount / announcementCount) * 100),
      notificationCount,
      notificationSentCount,
      notificationDeliveryRate:
        notificationCount === 0
          ? 0
          : this.toPercent((notificationSentCount / notificationCount) * 100),
      notificationReadCount,
      notificationReadRate:
        notificationCount === 0
          ? 0
          : this.toPercent((notificationReadCount / notificationCount) * 100),
      messagingChatCount,
      messagingMessageCount,
      messagingActiveMemberCount: context.activeChatMembers,
      messagingAdoptionRate:
        context.activeUsers === 0
          ? 0
          : this.toPercent((context.activeChatMembers / context.activeUsers) * 100),
    };
  }

  private buildTrend(context: InternalContext): EngagementOverviewTrendPointEntity[] {
    const buckets = new Map<
      string,
      {
        announcements: number;
        announcementReads: number;
        notifications: number;
        notificationsSent: number;
        notificationsRead: number;
        messages: number;
      }
    >();

    for (const row of context.announcements) {
      const key = this.getBucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        announcements: 0,
        announcementReads: 0,
        notifications: 0,
        notificationsSent: 0,
        notificationsRead: 0,
        messages: 0,
      };
      bucket.announcements += 1;
      bucket.announcementReads += row.readCount;
      buckets.set(key, bucket);
    }

    for (const row of context.notifications) {
      const key = this.getBucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        announcements: 0,
        announcementReads: 0,
        notifications: 0,
        notificationsSent: 0,
        notificationsRead: 0,
        messages: 0,
      };
      bucket.notifications += 1;
      if (row.isSent) bucket.notificationsSent += 1;
      if (row.isRead) bucket.notificationsRead += 1;
      buckets.set(key, bucket);
    }

    for (const row of context.messages) {
      const key = this.getBucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        announcements: 0,
        announcementReads: 0,
        notifications: 0,
        notificationsSent: 0,
        notificationsRead: 0,
        messages: 0,
      };
      bucket.messages += 1;
      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucket]) => ({
        bucketKey,
        label: this.getBucketLabel(bucketKey, context.timeGrain),
        announcements: bucket.announcements,
        announcementReads: bucket.announcementReads,
        notifications: bucket.notifications,
        notificationsSent: bucket.notificationsSent,
        notificationsRead: bucket.notificationsRead,
        messages: bucket.messages,
      }));
  }

  private buildBreakdown(context: InternalContext): EngagementOverviewBreakdownEntity {
    const summary = this.buildSummary(context);

    const byChannel: EngagementChannelBreakdownEntity[] = [
      {
        channel: EngagementChannelFilter.Announcements,
        total: summary.announcementCount,
        deliveredOrRead: summary.announcementReadCount,
        rate: summary.announcementReadRate,
      },
      {
        channel: EngagementChannelFilter.Notifications,
        total: summary.notificationCount,
        deliveredOrRead: summary.notificationReadCount,
        rate: summary.notificationReadRate,
      },
      {
        channel: EngagementChannelFilter.Messaging,
        total: summary.messagingMessageCount,
        deliveredOrRead: summary.messagingActiveMemberCount,
        rate: summary.messagingAdoptionRate,
      },
    ];

    const typeMap = new Map<string, number>();

    for (const row of context.announcements) {
      const key = `${EngagementChannelFilter.Announcements}:${row.type}`;
      typeMap.set(key, (typeMap.get(key) || 0) + 1);
    }

    for (const row of context.notifications) {
      const key = `${EngagementChannelFilter.Notifications}:${row.type}`;
      typeMap.set(key, (typeMap.get(key) || 0) + 1);
    }

    for (const row of context.messages) {
      const key = `${EngagementChannelFilter.Messaging}:${row.messageType || 'text'}`;
      typeMap.set(key, (typeMap.get(key) || 0) + 1);
    }

    const byType: EngagementTypeBreakdownEntity[] = Array.from(typeMap.entries())
      .map(([key, count]) => {
        const [channel, type] = key.split(':');
        return {
          channel: channel as EngagementChannelFilter,
          type,
          count,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    const audienceMap = new Map<string, number>();

    for (const row of context.announcements) {
      const audience = row.audience as Record<string, unknown> | null;
      if (!audience || typeof audience !== 'object') {
        audienceMap.set('general', (audienceMap.get('general') || 0) + 1);
        continue;
      }

      const keys: Array<[string, string]> = [
        ['roles', 'roles'],
        ['classes', 'classes'],
        ['gradeLevels', 'gradeLevels'],
        ['students', 'students'],
        ['parents', 'parents'],
      ];

      let hasAudience = false;
      for (const [sourceKey, label] of keys) {
        const value = (audience as any)[sourceKey];
        if (Array.isArray(value) && value.length > 0) {
          audienceMap.set(label, (audienceMap.get(label) || 0) + 1);
          hasAudience = true;
        }
      }

      if (!hasAudience) {
        audienceMap.set('general', (audienceMap.get('general') || 0) + 1);
      }
    }

    for (const row of context.notifications) {
      const role = row.roleName || 'Unknown';
      audienceMap.set(`notifications:${role}`, (audienceMap.get(`notifications:${role}`) || 0) + 1);
    }

    const byAudience: EngagementAudienceBreakdownEntity[] = Array.from(audienceMap.entries())
      .map(([audience, count]) => ({ audience, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    return {
      byChannel,
      byType,
      byAudience,
    };
  }

  private buildDetailsRows(context: InternalContext): EngagementOverviewDetailRowEntity[] {
    const rows: EngagementOverviewDetailRowEntity[] = [];

    for (const row of context.announcements) {
      const engagementRate = row.readCount <= 0 ? 0 : this.toPercent((row.readCount / 1) * 100);
      if (row.readCount === 0 || row.readCount < 5) {
        rows.push({
          id: row.id,
          channel: EngagementChannelFilter.Announcements,
          type: row.type,
          title: row.title,
          audience: this.formatAnnouncementAudience(row.audience),
          createdAt: row.createdAt.toISOString(),
          engagementRate,
          level: row.readCount === 0 ? 'critical' : 'warning',
          reason: row.readCount === 0 ? 'No reads yet' : 'Low read reach',
        });
      }
    }

    for (const row of context.notifications) {
      if (!row.isSent || !row.isRead) {
        rows.push({
          id: row.id,
          channel: EngagementChannelFilter.Notifications,
          type: row.type,
          title: row.title,
          audience: row.roleName,
          createdAt: row.createdAt.toISOString(),
          engagementRate: row.isRead ? 100 : 0,
          level: !row.isSent ? 'critical' : row.priority === 'High' ? 'warning' : 'info',
          reason: !row.isSent ? 'Delivery pending' : 'Unread notification',
        });
      }
    }

    const messagesByChat = new Map<string, number>();
    for (const row of context.messages) {
      messagesByChat.set(row.chatId, (messagesByChat.get(row.chatId) || 0) + 1);
    }

    for (const [chatId, count] of messagesByChat.entries()) {
      if (count <= 1) {
        rows.push({
          id: chatId,
          channel: EngagementChannelFilter.Messaging,
          type: 'chat_activity',
          title: `Chat ${chatId}`,
          audience: 'members',
          createdAt: new Date().toISOString(),
          engagementRate: this.toPercent((count / Math.max(context.messages.length, 1)) * 100),
          level: 'warning',
          reason: 'Low chat activity',
        });
      }
    }

    return rows;
  }

  private sortRows(
    rows: EngagementOverviewDetailRowEntity[],
    sortBy: EngagementDetailsSortBy,
    sortOrder: EngagementDetailsSortOrder,
  ): EngagementOverviewDetailRowEntity[] {
    const direction = sortOrder === EngagementDetailsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case EngagementDetailsSortBy.EngagementRate:
          return (a.engagementRate - b.engagementRate) * direction;
        case EngagementDetailsSortBy.Audience:
          return a.audience.localeCompare(b.audience) * direction;
        case EngagementDetailsSortBy.Channel:
          return a.channel.localeCompare(b.channel) * direction;
        case EngagementDetailsSortBy.CreatedAt:
        default:
          return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * direction;
      }
    });
  }

  private buildAlerts(summary: EngagementOverviewSummaryEntity): EngagementReportAlertEntity[] {
    const alerts: EngagementReportAlertEntity[] = [];

    if (
      summary.announcementCount === 0 &&
      summary.notificationCount === 0 &&
      summary.messagingMessageCount === 0
    ) {
      alerts.push({
        level: 'info',
        code: 'NO_ENGAGEMENT_ACTIVITY',
        message: 'No engagement activity matched selected filters.',
      });
      return alerts;
    }

    if (summary.notificationDeliveryRate < 80 && summary.notificationCount > 0) {
      alerts.push({
        level: 'warning',
        code: 'LOW_NOTIFICATION_DELIVERY',
        message: `Notification delivery rate dropped to ${summary.notificationDeliveryRate.toFixed(1)}%.`,
      });
    }

    if (summary.announcementReadRate < 50 && summary.announcementCount > 0) {
      alerts.push({
        level: 'warning',
        code: 'LOW_ANNOUNCEMENT_REACH',
        message: `Announcement read reach is ${summary.announcementReadRate.toFixed(1)}%.`,
      });
    }

    if (summary.messagingAdoptionRate < 20 && summary.messagingChatCount > 0) {
      alerts.push({
        level: 'warning',
        code: 'LOW_MESSAGING_ADOPTION',
        message: `Messaging adoption is ${summary.messagingAdoptionRate.toFixed(1)}%.`,
      });
    }

    return alerts;
  }

  private buildMetadata(
    context: InternalContext,
    reportKey: string,
  ): EngagementReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private formatAnnouncementAudience(audience: any): string {
    if (!audience || typeof audience !== 'object') return 'general';

    const labels: string[] = [];
    if (Array.isArray(audience.roles) && audience.roles.length > 0) labels.push('roles');
    if (Array.isArray(audience.classes) && audience.classes.length > 0) labels.push('classes');
    if (Array.isArray(audience.gradeLevels) && audience.gradeLevels.length > 0)
      labels.push('gradeLevels');
    if (Array.isArray(audience.students) && audience.students.length > 0) labels.push('students');
    if (Array.isArray(audience.parents) && audience.parents.length > 0) labels.push('parents');

    return labels.length ? labels.join(', ') : 'general';
  }

  private resolveSchoolScope(
    requestedSchoolId: string | undefined,
    user: any,
    currentSchoolId?: string,
  ): string {
    const effectiveSchoolId = requestedSchoolId || currentSchoolId || user?.schoolId;

    if (!effectiveSchoolId) {
      throw new BadRequestException('School scope is required for engagement reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private resolveDateRange(
    dateFromRaw: string,
    dateToRaw: string,
  ): { dateFrom: Date; dateTo: Date } {
    const dateFrom = this.startOfDay(new Date(dateFromRaw));
    const dateTo = this.endOfDay(new Date(dateToRaw));

    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Valid dateFrom and dateTo are required');
    }

    if (dateFrom > dateTo) {
      throw new BadRequestException('dateFrom must be earlier than or equal to dateTo');
    }

    const maxRangeDays = 366;
    const diffDays = Math.ceil((dateTo.getTime() - dateFrom.getTime()) / 86_400_000);
    if (diffDays > maxRangeDays) {
      throw new BadRequestException(
        `Date range cannot exceed ${maxRangeDays} days for engagement reports`,
      );
    }

    return { dateFrom, dateTo };
  }

  private getBucketKey(date: Date, grain: EngagementOverviewTimeGrain): string {
    const current = new Date(date);

    if (grain === EngagementOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === EngagementOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: EngagementOverviewTimeGrain): string {
    if (grain === EngagementOverviewTimeGrain.Month) return bucketKey;
    if (grain === EngagementOverviewTimeGrain.Week) return `Week of ${bucketKey}`;
    return bucketKey;
  }

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }

  private startOfDay(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private endOfDay(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }

  private startOfWeek(date: Date): Date {
    const current = this.startOfDay(date);
    const day = current.getUTCDay() || 7;
    current.setUTCDate(current.getUTCDate() - day + 1);
    return current;
  }
}
