import { Injectable, Inject, ForbiddenException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationTemplateRepository } from '../repositories/notification-template.repository';
import {
  QueryNotificationsDto,
  QueryNotificationRecipientsDto,
  QueryNotificationTemplatesDto,
} from '../dto';
import {
  NotificationEntity,
  NotificationRecipientEntity,
  PaginatedNotificationRecipientsResponse,
  PaginatedNotificationsResponse,
  NotificationTemplateEntity,
  PaginatedNotificationTemplatesResponse,
} from '../entities';
import { Prisma, RoleType, UserStatus } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';

@Injectable()
export class NotificationQueryService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  private readonly CACHE_TTL = {
    UNREAD_COUNT: 30000, // 30 seconds
    LIST: 60000, // 1 minute
    TEMPLATES: 300000, // 5 minutes
  };

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly prisma: PrismaService,
    private readonly notificationRepo: NotificationRepository,
    private readonly templateRepo: NotificationTemplateRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationQueryService.name);
  }

  // =========================================================================
  // NOTIFICATIONS
  // =========================================================================

  async findUserNotifications(
    userId: string,
    query: QueryNotificationsDto,
  ): Promise<PaginatedNotificationsResponse> {
    const {
      page = 1,
      limit = 10,
      type,
      isRead,
      isSent,
      search,
      scheduledOnly,
      includeExpired,
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const skip = (safePage - 1) * safeLimit;

    // Build where clause
    const where: Prisma.UserNotificationsWhereInput = { userId, isSent: true, inAppVisible: true };

    if (type) where.type = type as any;
    if (isRead !== undefined) where.isRead = isRead;
    // Unreleased scheduled notifications never appear in the recipient inbox.
    if (isSent === false) where.AND = [{ isSent: false }];
    if (scheduledOnly) where.scheduledFor = { not: null };

    if (!includeExpired) {
      where.OR = [{ expiresAt: null }, { expiresAt: { gt: new Date() } }];
    }

    if (search) {
      const searchConditions = [
        { title: { contains: search, mode: 'insensitive' as const } },
        { body: { contains: search, mode: 'insensitive' as const } },
        { titleAr: { contains: search, mode: 'insensitive' as const } },
      ];

      if (where.OR) {
        where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), { OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const [notifications, totalItems, unreadCount] = await Promise.all([
      this.notificationRepo.findMany(where, {
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
      }),
      this.notificationRepo.count(where),
      this.notificationRepo.getUnreadCount(userId),
    ]);

    const totalPages = Math.ceil(totalItems / safeLimit);

    return {
      data: notifications.map(this.mapNotificationToEntity),
      page: safePage,
      limit: safeLimit,
      totalPages,
      totalItems,
      unreadCount,
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    const cacheKey = `notifications:unread:${userId}`;
    const cached = await this.cacheManager.get<number>(cacheKey);

    if (cached !== undefined && cached !== null) {
      return cached;
    }

    const count = await this.notificationRepo.getUnreadCount(userId);
    await this.cacheManager.set(cacheKey, count, this.CACHE_TTL.UNREAD_COUNT);

    return count;
  }

  async invalidateUnreadCountCache(userId: string): Promise<void> {
    await this.cacheManager.del(`notifications:unread:${userId}`);
  }

  // =========================================================================
  // RECIPIENT TARGETING
  // =========================================================================

  async findRecipients(
    query: QueryNotificationRecipientsDto,
    currentUser?: { schoolId?: string },
  ): Promise<PaginatedNotificationRecipientsResponse> {
    if (!currentUser?.schoolId) {
      throw new ForbiddenException('School context is required for recipient targeting');
    }

    const {
      page = 1,
      limit = 20,
      search,
      role,
      status,
      classId,
      gradeLevelId,
      requiresEmail,
      requiresPhone,
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 20);
    const skip = (safePage - 1) * safeLimit;

    const and: Prisma.UsersWhereInput[] = [{ isDeleted: false }];

    and.push({ schoolId: currentUser.schoolId });

    if (role) {
      and.push({
        roles: {
          is: { name: role },
        },
      });
    }

    if (status) {
      and.push({ status });
    }

    if (requiresEmail) {
      and.push({
        AND: [{ email: { not: null } }, { email: { not: '' } }],
      });
    }

    if (requiresPhone) {
      and.push({
        AND: [{ phone: { not: null } }, { phone: { not: '' } }],
      });
    }

    if (search) {
      and.push({
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { nameAr: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (classId || gradeLevelId) {
      const studentScope: Prisma.StudentsWhereInput = {
        isDeleted: false,
        ...(classId && { classId }),
        ...(gradeLevelId && { gradeLevelId }),
      };

      if (role === RoleType.Student) {
        and.push({
          students: {
            some: studentScope,
          },
        });
      } else if (role === RoleType.Parent) {
        and.push({
          parentStudents: {
            some: {
              students: {
                is: studentScope,
              },
            },
          },
        });
      } else {
        and.push({
          OR: [
            {
              students: {
                some: studentScope,
              },
            },
            {
              parentStudents: {
                some: {
                  students: {
                    is: studentScope,
                  },
                },
              },
            },
          ],
        });
      }
    }

    const where: Prisma.UsersWhereInput = and.length === 1 ? and[0] : { AND: and };

    const [users, totalItems] = await Promise.all([
      this.prisma.users.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          nameAr: true,
          email: true,
          phone: true,
          status: true,
          roles: {
            select: {
              name: true,
            },
          },
          students: {
            where: { isDeleted: false },
            take: 1,
            select: {
              classId: true,
              gradeLevelId: true,
              classes: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
              gradeLevels: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
            },
          },
          _count: {
            select: {
              parentStudents: true,
            },
          },
        },
      }),
      this.prisma.users.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / safeLimit);
    const data: NotificationRecipientEntity[] = users.map((user) => {
      const student = user.students[0];
      return {
        id: user.id,
        fullName: user.fullName,
        nameAr: user.nameAr || undefined,
        email: user.email || undefined,
        phone: user.phone || undefined,
        role: (user.roles?.name as RoleType) || RoleType.Other,
        status: (user.status as UserStatus) || UserStatus.Active,
        classId: student?.classId || undefined,
        className: student?.classes?.name || undefined,
        classNameAr: student?.classes?.nameAr || undefined,
        gradeLevelId: student?.gradeLevelId || undefined,
        gradeLevelName: student?.gradeLevels?.name || undefined,
        gradeLevelNameAr: student?.gradeLevels?.nameAr || undefined,
        parentLinkedStudentsCount: user._count.parentStudents,
      };
    });

    return {
      data,
      page: safePage,
      limit: safeLimit,
      totalPages,
      totalItems,
    };
  }

  // =========================================================================
  // TEMPLATES
  // =========================================================================

  async findTemplates(
    query: QueryNotificationTemplatesDto,
    currentUser?: { schoolId?: string },
  ): Promise<PaginatedNotificationTemplatesResponse> {
    const { page = 1, limit = 10, type, search, isActive, systemOnly, schoolOnly } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const skip = (safePage - 1) * safeLimit;

    // Build where clause
    const where: Prisma.NotificationTemplatesWhereInput = {};

    if (type) where.type = type as any;
    if (isActive !== undefined) where.isActive = isActive;

    if (systemOnly) {
      where.schoolId = null;
    } else if (schoolOnly && currentUser?.schoolId) {
      where.schoolId = currentUser.schoolId;
    } else if (currentUser?.schoolId) {
      where.OR = [{ schoolId: null }, { schoolId: currentUser.schoolId }];
    }

    if (search) {
      const searchConditions = [
        { titleEn: { contains: search, mode: 'insensitive' as const } },
        { titleAr: { contains: search, mode: 'insensitive' as const } },
        { bodyEn: { contains: search, mode: 'insensitive' as const } },
        { bodyAr: { contains: search, mode: 'insensitive' as const } },
      ];

      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const [templates, totalItems] = await Promise.all([
      this.templateRepo.findMany(where, {
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
      }),
      this.templateRepo.count(where),
    ]);

    const totalPages = Math.ceil(totalItems / safeLimit);

    return {
      data: templates.map(this.mapTemplateToEntity),
      page: safePage,
      limit: safeLimit,
      totalPages,
      totalItems,
    };
  }

  async findTemplateById(
    templateId: string,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationTemplateEntity | null> {
    const template = await this.templateRepo.findById(templateId);
    if (!template) {
      return null;
    }

    const currentSchoolId = currentUser?.schoolId ?? null;
    const isSystemTemplate = template.schoolId === null;
    const isSameSchoolTemplate =
      template.schoolId !== null && template.schoolId === currentSchoolId;

    if (!isSystemTemplate && !isSameSchoolTemplate) {
      throw new ForbiddenException('Cross-tenant notification template access is not allowed');
    }

    return template ? this.mapTemplateToEntity(template) : null;
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  private mapNotificationToEntity(notification: any): NotificationEntity {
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

  private mapTemplateToEntity(template: any): NotificationTemplateEntity {
    return {
      id: template.id,
      schoolId: template.schoolId,
      type: template.type,
      titleEn: template.titleEn,
      titleAr: template.titleAr,
      bodyEn: template.bodyEn,
      bodyAr: template.bodyAr,
      variables: template.variables,
      isActive: template.isActive,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return NotificationQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), NotificationQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(
      Math.max(normalized, NotificationQueryService.MIN_LIMIT),
      NotificationQueryService.MAX_LIMIT,
    );
  }
}
