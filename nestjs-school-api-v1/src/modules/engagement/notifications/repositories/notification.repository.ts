import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, UserNotifications } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class NotificationRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES
  // =========================================================================

  private defaultInclude(): Prisma.UserNotificationsInclude {
    return {
      user: {
        select: {
          id: true,
          fullName: true,
          nameAr: true,
          avatar: true,
          email: true,
          phone: true,
        },
      },
      school: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
    };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  async create(
    data: Prisma.UserNotificationsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<UserNotifications> {
    const client = tx || this.prisma;
    return client.userNotifications.create({
      data,
      include: this.defaultInclude(),
    });
  }

  async createMany(
    data: Prisma.UserNotificationsCreateManyInput[],
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.userNotifications.createMany({
      data,
      skipDuplicates: true,
    });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  async findById(id: string): Promise<UserNotifications | null> {
    return this.prisma.userNotifications.findUnique({
      where: { id },
      include: this.defaultInclude(),
    });
  }

  async findByIdAndUser(id: string, userId: string): Promise<UserNotifications | null> {
    return this.prisma.userNotifications.findFirst({
      where: { id, userId, isSent: true, inAppVisible: true },
      include: this.defaultInclude(),
    });
  }

  async findMany(
    where: Prisma.UserNotificationsWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.UserNotificationsOrderByWithRelationInput;
    },
  ): Promise<UserNotifications[]> {
    return this.prisma.userNotifications.findMany({
      where,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: this.defaultInclude(),
    });
  }

  async count(where: Prisma.UserNotificationsWhereInput): Promise<number> {
    return this.prisma.userNotifications.count({ where });
  }

  async findByUser(
    userId: string,
    options?: {
      skip?: number;
      take?: number;
      isRead?: boolean;
      type?: string;
      includeExpired?: boolean;
    },
  ): Promise<UserNotifications[]> {
    const where: Prisma.UserNotificationsWhereInput = { userId, isSent: true, inAppVisible: true };

    if (options?.isRead !== undefined) {
      where.isRead = options.isRead;
    }

    if (options?.type) {
      where.type = options.type as any;
    }

    if (!options?.includeExpired) {
      where.OR = [{ expiresAt: null }, { expiresAt: { gt: new Date() } }];
    }

    return this.findMany(where, {
      skip: options?.skip,
      take: options?.take,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.count({
      userId,
      isRead: false,
      isSent: true,
      inAppVisible: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    });
  }

  async findScheduledNotifications(): Promise<UserNotifications[]> {
    return this.prisma.userNotifications.findMany({
      where: {
        isSent: false,
        scheduledFor: { not: null, lte: new Date() },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }],
      take: 100,
      include: this.defaultInclude(),
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  async update(
    id: string,
    data: Prisma.UserNotificationsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<UserNotifications> {
    const client = tx || this.prisma;
    return client.userNotifications.update({
      where: { id },
      data,
      include: this.defaultInclude(),
    });
  }

  async markAsRead(id: string, tx?: PrismaTransaction): Promise<UserNotifications> {
    return this.update(
      id,
      {
        isRead: true,
        readAt: new Date(),
      },
      tx,
    );
  }

  async markAllAsRead(userId: string, tx?: PrismaTransaction): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.userNotifications.updateMany({
      where: { userId, isRead: false, isSent: true, inAppVisible: true },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAsSent(id: string, tx?: PrismaTransaction): Promise<UserNotifications> {
    return this.update(
      id,
      {
        isSent: true,
        sentAt: new Date(),
      },
      tx,
    );
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  async delete(id: string, tx?: PrismaTransaction): Promise<UserNotifications> {
    const client = tx || this.prisma;
    return client.userNotifications.delete({
      where: { id },
      include: this.defaultInclude(),
    });
  }

  async deleteMany(
    where: Prisma.UserNotificationsWhereInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.userNotifications.deleteMany({ where });
  }

  async deleteExpired(tx?: PrismaTransaction): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.userNotifications.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
  }
}
