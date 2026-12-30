import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  Prisma,
  Announcements,
  AnnouncementType,
  AnnouncementStatus,
  NotificationPriority,
} from '@prisma/client';

export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

export interface CreateAnnouncementData {
  schoolId: string;
  title: string;
  titleAr?: string;
  content: string;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  announcementType: AnnouncementType;
  announcementStatus?: AnnouncementStatus;
  priority?: NotificationPriority;
  audience?: any;
  publishAt?: Date;
  expireAt?: Date;
  isPinned?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  createdBy: string;
}

export interface UpdateAnnouncementData {
  title?: string;
  titleAr?: string;
  content?: string;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  announcementType?: AnnouncementType;
  announcementStatus?: AnnouncementStatus;
  priority?: NotificationPriority;
  audience?: any;
  publishAt?: Date;
  expireAt?: Date;
  isPinned?: boolean;
  pinnedAt?: Date;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  // Workflow
  approvedBy?: string | null;
  approvedAt?: Date | null;
  rejectedBy?: string | null;
  rejectedAt?: Date | null;
  rejectionReason?: string | null;
  publishedBy?: string | null;
  publishedAt?: Date | null;
}

export interface AnnouncementFilters {
  schoolId: string;
  announcementType?: AnnouncementType;
  announcementStatus?: AnnouncementStatus;
  priority?: NotificationPriority;
  isPinned?: boolean;
  search?: string;
  createdBy?: string;
  includeDeleted?: boolean;
  publishedOnly?: boolean;
  startDate?: Date;
  endDate?: Date;
}

const announcementInclude = {
  schools: { select: { id: true, name: true, nameAr: true } },
  creator: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
  approver: { select: { id: true, fullName: true, nameAr: true } },
  _count: {
    select: {
      comments: { where: { isDeleted: false } },
      reactions: true,
      readStatus: true,
    },
  },
};

@Injectable()
export class AnnouncementRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new announcement
   */
  async create(data: CreateAnnouncementData, tx?: PrismaTransaction): Promise<Announcements> {
    const client = tx || this.prisma;

    return client.announcements.create({
      data: {
        schoolId: data.schoolId,
        title: data.title,
        titleAr: data.titleAr,
        content: data.content,
        contentAr: data.contentAr,
        summary: data.summary,
        summaryAr: data.summaryAr,
        announcementType: data.announcementType,
        announcementStatus: data.announcementStatus || AnnouncementStatus.Draft,
        priority: data.priority || NotificationPriority.Medium,
        audience: data.audience,
        publishAt: data.publishAt,
        expireAt: data.expireAt,
        isPinned: data.isPinned || false,
        allowComments: data.allowComments ?? true,
        requireCommentModeration: data.requireCommentModeration ?? false,
        allowReactions: data.allowReactions ?? true,
        createdBy: data.createdBy,
      },
    });
  }

  /**
   * Find all announcements with filters
   */
  async findAll(
    filters: AnnouncementFilters,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: any[]; total: number }> {
    const where = this.buildWhereClause(filters);
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.announcements.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: announcementInclude,
      }),
      this.prisma.announcements.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find announcement by ID
   */
  async findById(id: string, schoolId?: string): Promise<any | null> {
    const where: any = { id, isDeleted: false };
    if (schoolId) where.schoolId = schoolId;

    return this.prisma.announcements.findFirst({
      where,
      include: {
        ...announcementInclude,
        attachments: { orderBy: { order: 'asc' } },
      },
    });
  }

  /**
   * Find announcement by ID (include deleted)
   */
  async findByIdIncludeDeleted(id: string): Promise<Announcements | null> {
    return this.prisma.announcements.findUnique({
      where: { id },
    });
  }

  /**
   * Update announcement
   */
  async update(
    id: string,
    data: UpdateAnnouncementData,
    tx?: PrismaTransaction,
  ): Promise<Announcements> {
    const client = tx || this.prisma;

    return client.announcements.update({
      where: { id },
      data: {
        ...data,
        audience: data.audience !== undefined ? data.audience : undefined,
      },
    });
  }

  /**
   * Soft delete announcement
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Announcements> {
    const client = tx || this.prisma;

    return client.announcements.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Restore deleted announcement
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Announcements> {
    const client = tx || this.prisma;

    return client.announcements.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Hard delete announcement
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;
    await client.announcements.delete({ where: { id } });
  }

  /**
   * Count announcements
   */
  async count(filters: AnnouncementFilters): Promise<number> {
    const where = this.buildWhereClause(filters);
    return this.prisma.announcements.count({ where });
  }

  /**
   * Get pinned announcements
   */
  async findPinned(schoolId: string, limit: number = 5): Promise<any[]> {
    const now = new Date();
    return this.prisma.announcements.findMany({
      where: {
        schoolId,
        isPinned: true,
        isDeleted: false,
        announcementStatus: AnnouncementStatus.Published,
        AND: [
          { OR: [{ publishAt: null }, { publishAt: { lte: now } }] },
          { OR: [{ expireAt: null }, { expireAt: { gt: now } }] },
        ],
      },
      take: limit,
      orderBy: { pinnedAt: 'desc' },
      include: announcementInclude,
    });
  }

  /**
   * Get pending approval announcements
   */
  async findPendingApproval(schoolId: string): Promise<any[]> {
    return this.prisma.announcements.findMany({
      where: {
        schoolId,
        announcementStatus: AnnouncementStatus.PendingApproval,
        isDeleted: false,
      },
      orderBy: { createdAt: 'desc' },
      include: announcementInclude,
    });
  }

  /**
   * Increment view count
   */
  async incrementViewCount(id: string): Promise<void> {
    await this.prisma.announcements.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });
  }

  /**
   * Update status
   */
  async updateStatus(
    id: string,
    status: AnnouncementStatus,
    tx?: PrismaTransaction,
  ): Promise<Announcements> {
    const client = tx || this.prisma;
    return client.announcements.update({
      where: { id },
      data: { announcementStatus: status },
    });
  }

  /**
   * Pin/Unpin announcement
   */
  async setPinned(id: string, isPinned: boolean, tx?: PrismaTransaction): Promise<Announcements> {
    const client = tx || this.prisma;
    return client.announcements.update({
      where: { id },
      data: {
        isPinned,
        pinnedAt: isPinned ? new Date() : null,
      },
    });
  }

  /**
   * Get announcements statistics
   */
  async getStatistics(schoolId: string): Promise<{
    total: number;
    published: number;
    draft: number;
    pending: number;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
  }> {
    const [total, published, draft, pending, typeStats, priorityStats] = await Promise.all([
      this.prisma.announcements.count({
        where: { schoolId, isDeleted: false },
      }),
      this.prisma.announcements.count({
        where: {
          schoolId,
          isDeleted: false,
          announcementStatus: AnnouncementStatus.Published,
        },
      }),
      this.prisma.announcements.count({
        where: {
          schoolId,
          isDeleted: false,
          announcementStatus: AnnouncementStatus.Draft,
        },
      }),
      this.prisma.announcements.count({
        where: {
          schoolId,
          isDeleted: false,
          announcementStatus: AnnouncementStatus.PendingApproval,
        },
      }),
      this.prisma.announcements.groupBy({
        by: ['announcementType'],
        where: { schoolId, isDeleted: false },
        _count: true,
      }),
      this.prisma.announcements.groupBy({
        by: ['priority'],
        where: { schoolId, isDeleted: false },
        _count: true,
      }),
    ]);

    const byType: Record<string, number> = {};
    typeStats.forEach((stat) => {
      byType[stat.announcementType] = stat._count;
    });

    const byPriority: Record<string, number> = {};
    priorityStats.forEach((stat) => {
      byPriority[stat.priority] = stat._count;
    });

    return { total, published, draft, pending, byType, byPriority };
  }

  /**
   * Check if school exists
   */
  async schoolExists(schoolId: string): Promise<boolean> {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true },
    });
    return !!school;
  }

  /**
   * Check if user exists
   */
  async userExists(userId: string): Promise<boolean> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    return !!user;
  }

  /**
   * Build where clause from filters
   */
  private buildWhereClause(filters: AnnouncementFilters): any {
    const where: any = {
      schoolId: filters.schoolId,
    };

    if (!filters.includeDeleted) {
      where.isDeleted = false;
    }

    if (filters.announcementType) {
      where.announcementType = filters.announcementType;
    }

    if (filters.announcementStatus) {
      where.announcementStatus = filters.announcementStatus;
    }

    if (filters.priority) {
      where.priority = filters.priority;
    }

    if (filters.isPinned !== undefined) {
      where.isPinned = filters.isPinned;
    }

    if (filters.createdBy) {
      where.createdBy = filters.createdBy;
    }

    // Compose with AND so search cannot overwrite the published window
    // (previously both wrote where.OR and search silently dropped it).
    const and: any[] = [];
    if (filters.publishedOnly) {
      const now = new Date();
      where.announcementStatus = AnnouncementStatus.Published;
      and.push({ OR: [{ publishAt: null }, { publishAt: { lte: now } }] });
      and.push({ OR: [{ expireAt: null }, { expireAt: { gt: now } }] });
    }

    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) {
        where.createdAt.gte = filters.startDate;
      }
      if (filters.endDate) {
        where.createdAt.lte = filters.endDate;
      }
    }

    if (filters.search) {
      and.push({
        OR: [
          { title: { contains: filters.search, mode: 'insensitive' } },
          { titleAr: { contains: filters.search, mode: 'insensitive' } },
          { content: { contains: filters.search, mode: 'insensitive' } },
          { contentAr: { contains: filters.search, mode: 'insensitive' } },
        ],
      });
    }

    if (and.length) {
      where.AND = and;
    }

    return where;
  }
}
