import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Events, EventType, EventStatus, NotificationPriority } from '@prisma/client';
import { PrismaTransaction } from './announcement.repository';

// Re-export for services
export type { PrismaTransaction };

export interface CreateEventData {
  schoolId: string;
  title: string;
  titleAr?: string;
  description?: string;
  descriptionAr?: string;
  summary?: string;
  eventType: EventType;
  eventStatus?: EventStatus;
  priority?: NotificationPriority;
  startTime: Date;
  endTime: Date;
  timezone?: string;
  isAllDay?: boolean;
  venue?: string;
  venueAr?: string;
  room?: string;
  address?: string;
  mapsLink?: string;
  audience?: any;
  requireRsvp?: boolean;
  rsvpDeadline?: Date;
  maxAttendees?: number;
  allowWaitlist?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  allowPhotos?: boolean;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  createdBy: string;
}

export interface UpdateEventData {
  title?: string;
  titleAr?: string;
  description?: string;
  descriptionAr?: string;
  summary?: string;
  eventType?: EventType;
  eventStatus?: EventStatus;
  priority?: NotificationPriority;
  startTime?: Date;
  endTime?: Date;
  timezone?: string;
  isAllDay?: boolean;
  venue?: string;
  venueAr?: string;
  room?: string;
  address?: string;
  mapsLink?: string;
  audience?: any;
  requireRsvp?: boolean;
  rsvpDeadline?: Date;
  maxAttendees?: number;
  currentAttendees?: number;
  allowWaitlist?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  allowPhotos?: boolean;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  // Workflow
  confirmedBy?: string;
  confirmedAt?: Date;
  cancelledBy?: string;
  cancelledAt?: Date;
  cancellationReason?: string;
}

export interface EventFilters {
  schoolId: string;
  eventType?: EventType;
  eventStatus?: EventStatus;
  priority?: NotificationPriority;
  search?: string;
  createdBy?: string;
  includeDeleted?: boolean;
  upcomingOnly?: boolean;
  startDate?: Date;
  endDate?: Date;
}

const eventInclude = {
  schools: { select: { id: true, name: true, nameAr: true } },
  creator: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
  _count: {
    select: {
      comments: { where: { isDeleted: false } },
      reactions: true,
      rsvps: true,
      attendees: true,
      photos: { where: { isDeleted: false, isApproved: true } },
    },
  },
};

@Injectable()
export class EventRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new event
   */
  async create(data: CreateEventData, tx?: PrismaTransaction): Promise<Events> {
    const client = tx || this.prisma;

    return client.events.create({
      data: {
        schoolId: data.schoolId,
        title: data.title,
        titleAr: data.titleAr,
        description: data.description,
        descriptionAr: data.descriptionAr,
        summary: data.summary,
        eventType: data.eventType,
        eventStatus: data.eventStatus || EventStatus.Draft,
        priority: data.priority || NotificationPriority.Medium,
        startTime: data.startTime,
        endTime: data.endTime,
        timezone: data.timezone || 'UTC',
        isAllDay: data.isAllDay || false,
        venue: data.venue,
        venueAr: data.venueAr,
        room: data.room,
        address: data.address,
        mapsLink: data.mapsLink,
        audience: data.audience,
        requireRsvp: data.requireRsvp || false,
        rsvpDeadline: data.rsvpDeadline,
        maxAttendees: data.maxAttendees,
        allowWaitlist: data.allowWaitlist || false,
        allowComments: data.allowComments ?? true,
        requireCommentModeration: data.requireCommentModeration ?? false,
        allowReactions: data.allowReactions ?? true,
        allowPhotos: data.allowPhotos ?? true,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        createdBy: data.createdBy,
      },
    });
  }

  /**
   * Find all events with filters
   */
  async findAll(
    filters: EventFilters,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: any[]; total: number }> {
    const where = this.buildWhereClause(filters);
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.events.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startTime: 'asc' },
        include: eventInclude,
      }),
      this.prisma.events.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find event by ID
   */
  async findById(id: string, schoolId?: string): Promise<any | null> {
    const where: any = { id, isDeleted: false };
    if (schoolId) where.schoolId = schoolId;

    return this.prisma.events.findFirst({
      where,
      include: {
        ...eventInclude,
        photos: {
          where: { isDeleted: false, isApproved: true },
          orderBy: { order: 'asc' },
          take: 20,
        },
      },
    });
  }

  /**
   * Update event
   */
  async update(id: string, data: UpdateEventData, tx?: PrismaTransaction): Promise<Events> {
    const client = tx || this.prisma;

    return client.events.update({
      where: { id },
      data: {
        ...data,
        audience: data.audience !== undefined ? data.audience : undefined,
      },
    });
  }

  /**
   * Soft delete event
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Events> {
    const client = tx || this.prisma;

    return client.events.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Restore deleted event
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Events> {
    const client = tx || this.prisma;

    return client.events.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Hard delete event
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;
    await client.events.delete({ where: { id } });
  }

  /**
   * Count events
   */
  async count(filters: EventFilters): Promise<number> {
    const where = this.buildWhereClause(filters);
    return this.prisma.events.count({ where });
  }

  /**
   * Get upcoming events
   */
  async findUpcoming(schoolId: string, limit: number = 10): Promise<any[]> {
    return this.prisma.events.findMany({
      where: {
        schoolId,
        isDeleted: false,
        eventStatus: { in: [EventStatus.Confirmed, EventStatus.Draft] },
        startTime: { gte: new Date() },
      },
      take: limit,
      orderBy: { startTime: 'asc' },
      include: eventInclude,
    });
  }

  /**
   * Get events for calendar (by month)
   */
  async findByMonth(schoolId: string, year: number, month: number): Promise<any[]> {
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    return this.prisma.events.findMany({
      where: {
        schoolId,
        isDeleted: false,
        eventStatus: { not: EventStatus.Cancelled },
        OR: [
          {
            startTime: { gte: startOfMonth, lte: endOfMonth },
          },
          {
            endTime: { gte: startOfMonth, lte: endOfMonth },
          },
          {
            AND: [{ startTime: { lte: startOfMonth } }, { endTime: { gte: endOfMonth } }],
          },
        ],
      },
      orderBy: { startTime: 'asc' },
      include: eventInclude,
    });
  }

  /**
   * Get events by date range
   */
  async findByDateRange(schoolId: string, startDate: Date, endDate: Date): Promise<any[]> {
    return this.prisma.events.findMany({
      where: {
        schoolId,
        isDeleted: false,
        eventStatus: { not: EventStatus.Cancelled },
        OR: [
          {
            startTime: { gte: startDate, lte: endDate },
          },
          {
            endTime: { gte: startDate, lte: endDate },
          },
        ],
      },
      orderBy: { startTime: 'asc' },
      include: eventInclude,
    });
  }

  /**
   * Update status
   */
  async updateStatus(id: string, status: EventStatus, tx?: PrismaTransaction): Promise<Events> {
    const client = tx || this.prisma;
    return client.events.update({
      where: { id },
      data: { eventStatus: status },
    });
  }

  /**
   * Increment attendee count
   */
  async incrementAttendeeCount(
    id: string,
    count: number = 1,
    tx?: PrismaTransaction,
  ): Promise<void> {
    const client = tx || this.prisma;
    await client.events.update({
      where: { id },
      data: { currentAttendees: { increment: count } },
    });
  }

  /**
   * Decrement attendee count
   */
  async decrementAttendeeCount(
    id: string,
    count: number = 1,
    tx?: PrismaTransaction,
  ): Promise<void> {
    const client = tx || this.prisma;
    await client.events.update({
      where: { id },
      data: { currentAttendees: { decrement: count } },
    });
  }

  /**
   * Get event statistics
   */
  async getStatistics(schoolId: string): Promise<{
    total: number;
    upcoming: number;
    thisMonth: number;
    cancelled: number;
    byType: Record<string, number>;
  }> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const [total, upcoming, thisMonth, cancelled, typeStats] = await Promise.all([
      this.prisma.events.count({
        where: { schoolId, isDeleted: false },
      }),
      this.prisma.events.count({
        where: {
          schoolId,
          isDeleted: false,
          startTime: { gte: now },
          eventStatus: { not: EventStatus.Cancelled },
        },
      }),
      this.prisma.events.count({
        where: {
          schoolId,
          isDeleted: false,
          startTime: { gte: startOfMonth, lte: endOfMonth },
        },
      }),
      this.prisma.events.count({
        where: {
          schoolId,
          isDeleted: false,
          eventStatus: EventStatus.Cancelled,
        },
      }),
      this.prisma.events.groupBy({
        by: ['eventType'],
        where: { schoolId, isDeleted: false },
        _count: true,
      }),
    ]);

    const byType: Record<string, number> = {};
    typeStats.forEach((stat) => {
      byType[stat.eventType] = stat._count;
    });

    return { total, upcoming, thisMonth, cancelled, byType };
  }

  /**
   * Build where clause from filters
   */
  private buildWhereClause(filters: EventFilters): any {
    const where: any = {
      schoolId: filters.schoolId,
    };

    if (!filters.includeDeleted) {
      where.isDeleted = false;
    }

    if (filters.eventType) {
      where.eventType = filters.eventType;
    }

    if (filters.eventStatus) {
      where.eventStatus = filters.eventStatus;
    }

    if (filters.priority) {
      where.priority = filters.priority;
    }

    if (filters.createdBy) {
      where.createdBy = filters.createdBy;
    }

    if (filters.upcomingOnly) {
      where.startTime = { gte: new Date() };
      where.eventStatus = { not: EventStatus.Cancelled };
    }

    if (filters.startDate || filters.endDate) {
      if (filters.startDate) {
        where.startTime = { ...where.startTime, gte: filters.startDate };
      }
      if (filters.endDate) {
        where.endTime = { lte: filters.endDate };
      }
    }

    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { titleAr: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { descriptionAr: { contains: filters.search, mode: 'insensitive' } },
        { venue: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return where;
  }
}
