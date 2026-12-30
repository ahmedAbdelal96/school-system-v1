import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  CommentStatus,
  ReactionType,
  RsvpStatus,
  AnnouncementComments,
  AnnouncementReactions,
  AnnouncementReadStatus,
  EventComments,
  EventReactions,
  EventRsvps,
  EventAttendees,
  EventPhotos,
} from '@prisma/client';

// =====================
// ANNOUNCEMENT COMMENTS
// =====================

@Injectable()
export class AnnouncementCommentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    schoolId: string;
    announcementId: string;
    userId: string;
    content: string;
    contentAr?: string;
    parentId?: string;
    commentStatus?: CommentStatus;
  }): Promise<AnnouncementComments> {
    return this.prisma.announcementComments.create({
      data: {
        schoolId: data.schoolId,
        announcementId: data.announcementId,
        userId: data.userId,
        content: data.content,
        parentId: data.parentId,
        commentStatus: data.commentStatus || CommentStatus.Pending,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      content: string;
      contentAr: string;
      commentStatus: CommentStatus;
      isEdited: boolean;
    }>,
  ): Promise<AnnouncementComments> {
    return this.prisma.announcementComments.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.softDelete(id);
  }

  async findByAnnouncement(
    schoolId: string,
    announcementId: string,
    status?: CommentStatus,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: any[]; total: number }> {
    const where: any = {
      schoolId,
      announcementId,
      isDeleted: false,
      parentId: null, // Top-level comments only
    };
    if (status) where.commentStatus = status;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.announcementComments.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
          replies: {
            where: { isDeleted: false },
            include: {
              user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      this.prisma.announcementComments.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string, schoolId?: string): Promise<AnnouncementComments | null> {
    return this.prisma.announcementComments.findFirst({ where: { id, schoolId } });
  }

  async updateStatus(
    id: string,
    status: CommentStatus,
    moderatedBy: string,
  ): Promise<AnnouncementComments> {
    return this.prisma.announcementComments.update({
      where: { id },
      data: {
        commentStatus: status,
        moderatedBy,
        moderatedAt: new Date(),
      },
    });
  }

  async softDelete(id: string): Promise<AnnouncementComments> {
    return this.prisma.announcementComments.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });
  }

  async countPending(announcementId: string): Promise<number> {
    return this.prisma.announcementComments.count({
      where: {
        announcementId,
        commentStatus: CommentStatus.Pending,
        isDeleted: false,
      },
    });
  }
}

// =====================
// ANNOUNCEMENT REACTIONS
// =====================

@Injectable()
export class AnnouncementReactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(
    schoolId: string,
    announcementId: string,
    userId: string,
    reactionType: ReactionType,
  ): Promise<AnnouncementReactions> {
    return this.prisma.announcementReactions.upsert({
      where: {
        announcementId_userId: { announcementId, userId },
      },
      create: {
        schoolId,
        announcementId,
        userId,
        reactionType,
      },
      update: {
        reactionType,
      },
    });
  }

  async remove(announcementId: string, userId: string): Promise<void> {
    await this.prisma.announcementReactions.deleteMany({
      where: { announcementId, userId },
    });
  }

  async findByAnnouncement(
    schoolId: string,
    announcementId: string,
  ): Promise<{
    total: number;
    byType: Record<string, number>;
  }> {
    const [total, groupedReactions] = await Promise.all([
      this.prisma.announcementReactions.count({ where: { schoolId, announcementId } }),
      this.prisma.announcementReactions.groupBy({
        by: ['reactionType'],
        where: { schoolId, announcementId },
        _count: true,
      }),
    ]);

    const byType: Record<string, number> = {};
    groupedReactions.forEach((r) => {
      byType[r.reactionType] = r._count;
    });

    return { total, byType };
  }

  async getUserReaction(announcementId: string, userId: string): Promise<ReactionType | null> {
    const reaction = await this.prisma.announcementReactions.findUnique({
      where: { announcementId_userId: { announcementId, userId } },
    });
    return reaction?.reactionType || null;
  }

  async findByAnnouncementAndUser(
    schoolId: string,
    announcementId: string,
    userId: string,
  ): Promise<AnnouncementReactions | null> {
    return this.prisma.announcementReactions.findFirst({
      where: { schoolId, announcementId, userId },
    });
  }

  async create(data: {
    schoolId: string;
    announcementId: string;
    userId: string;
    reactionType: ReactionType;
  }): Promise<AnnouncementReactions> {
    return this.prisma.announcementReactions.create({
      data,
    });
  }

  async update(id: string, data: { reactionType: ReactionType }): Promise<AnnouncementReactions> {
    return this.prisma.announcementReactions.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.announcementReactions.delete({
      where: { id },
    });
  }

  async countByType(schoolId: string, announcementId: string): Promise<Record<string, number>> {
    const result = await this.findByAnnouncement(schoolId, announcementId);
    return result.byType;
  }
}

// =====================
// ANNOUNCEMENT READ STATUS
// =====================

@Injectable()
export class AnnouncementReadStatusRepository {
  constructor(private readonly prisma: PrismaService) {}

  async markAsRead(
    schoolId: string,
    announcementId: string,
    userId: string,
  ): Promise<AnnouncementReadStatus> {
    return this.prisma.announcementReadStatus.upsert({
      where: {
        announcementId_userId: { announcementId, userId },
      },
      create: {
        schoolId,
        announcementId,
        userId,
      },
      update: {
        readAt: new Date(),
      },
    });
  }

  async isRead(announcementId: string, userId: string): Promise<boolean> {
    const status = await this.prisma.announcementReadStatus.findUnique({
      where: { announcementId_userId: { announcementId, userId } },
    });
    return !!status;
  }

  async getReadCount(schoolId: string, announcementId: string): Promise<number> {
    return this.prisma.announcementReadStatus.count({
      where: { schoolId, announcementId },
    });
  }

  async getReadUsers(
    schoolId: string,
    announcementId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<{ data: any[]; total: number }> {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.announcementReadStatus.findMany({
        where: { schoolId, announcementId },
        skip,
        take: limit,
        orderBy: { readAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
        },
      }),
      this.prisma.announcementReadStatus.count({ where: { schoolId, announcementId } }),
    ]);

    return { data, total };
  }

  async findByAnnouncementAndUser(
    schoolId: string,
    announcementId: string,
    userId: string,
  ): Promise<AnnouncementReadStatus | null> {
    return this.prisma.announcementReadStatus.findFirst({
      where: { schoolId, announcementId, userId },
    });
  }

  async create(data: {
    schoolId: string;
    announcementId: string;
    userId: string;
  }): Promise<AnnouncementReadStatus> {
    return this.prisma.announcementReadStatus.create({
      data,
    });
  }

  async findUnreadForUser(schoolId: string, userId: string, limit?: number): Promise<any[]> {
    const now = new Date();
    return this.prisma.announcements.findMany({
      where: {
        schoolId,
        isDeleted: false,
        announcementStatus: 'Published',
        AND: [
          { OR: [{ publishAt: null }, { publishAt: { lte: now } }] },
          { OR: [{ expireAt: null }, { expireAt: { gt: now } }] },
        ],
        readStatus: {
          none: { userId },
        },
      },
      take: limit,
      orderBy: { publishAt: 'desc' },
    });
  }

  async countByAnnouncement(schoolId: string, announcementId: string): Promise<number> {
    return this.getReadCount(schoolId, announcementId);
  }
}

// =====================
// EVENT COMMENTS
// =====================

@Injectable()
export class EventCommentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    schoolId: string;
    eventId: string;
    userId: string;
    content: string;
    parentId?: string;
    commentStatus?: CommentStatus;
  }): Promise<EventComments> {
    return this.prisma.eventComments.create({
      data: {
        schoolId: data.schoolId,
        eventId: data.eventId,
        userId: data.userId,
        content: data.content,
        parentId: data.parentId,
        commentStatus: data.commentStatus || CommentStatus.Pending,
      },
    });
  }

  async findByEvent(
    schoolId: string,
    eventId: string,
    status?: CommentStatus,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: any[]; total: number }> {
    const where: any = {
      schoolId,
      eventId,
      isDeleted: false,
      parentId: null,
    };
    if (status) where.commentStatus = status;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.eventComments.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
          replies: {
            where: { isDeleted: false },
            include: {
              user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      this.prisma.eventComments.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string, schoolId?: string): Promise<EventComments | null> {
    return this.prisma.eventComments.findFirst({ where: { id, schoolId } });
  }

  async updateStatus(
    id: string,
    status: CommentStatus,
    moderatedBy: string,
  ): Promise<EventComments> {
    return this.prisma.eventComments.update({
      where: { id },
      data: {
        commentStatus: status,
        moderatedBy,
        moderatedAt: new Date(),
      },
    });
  }

  async softDelete(id: string): Promise<EventComments> {
    return this.prisma.eventComments.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      content: string;
      contentAr: string;
      commentStatus: CommentStatus;
      isEdited: boolean;
    }>,
  ): Promise<EventComments> {
    return this.prisma.eventComments.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.softDelete(id);
  }
}

// =====================
// EVENT REACTIONS
// =====================

@Injectable()
export class EventReactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(
    schoolId: string,
    eventId: string,
    userId: string,
    reactionType: ReactionType,
  ): Promise<EventReactions> {
    return this.prisma.eventReactions.upsert({
      where: {
        eventId_userId: { eventId, userId },
      },
      create: {
        schoolId,
        eventId,
        userId,
        reactionType,
      },
      update: {
        reactionType,
      },
    });
  }

  async remove(eventId: string, userId: string): Promise<void> {
    await this.prisma.eventReactions.deleteMany({
      where: { eventId, userId },
    });
  }

  async findByEvent(
    schoolId: string,
    eventId: string,
  ): Promise<{
    total: number;
    byType: Record<string, number>;
  }> {
    const [total, groupedReactions] = await Promise.all([
      this.prisma.eventReactions.count({ where: { schoolId, eventId } }),
      this.prisma.eventReactions.groupBy({
        by: ['reactionType'],
        where: { schoolId, eventId },
        _count: true,
      }),
    ]);

    const byType: Record<string, number> = {};
    groupedReactions.forEach((r) => {
      byType[r.reactionType] = r._count;
    });

    return { total, byType };
  }

  async getUserReaction(eventId: string, userId: string): Promise<ReactionType | null> {
    const reaction = await this.prisma.eventReactions.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });
    return reaction?.reactionType || null;
  }

  async findByEventAndUser(
    schoolId: string,
    eventId: string,
    userId: string,
  ): Promise<EventReactions | null> {
    return this.prisma.eventReactions.findFirst({
      where: { schoolId, eventId, userId },
    });
  }

  async create(data: {
    schoolId: string;
    eventId: string;
    userId: string;
    reactionType: ReactionType;
  }): Promise<EventReactions> {
    return this.prisma.eventReactions.create({
      data,
    });
  }

  async update(id: string, data: { reactionType: ReactionType }): Promise<EventReactions> {
    return this.prisma.eventReactions.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.eventReactions.delete({
      where: { id },
    });
  }

  async countByType(schoolId: string, eventId: string): Promise<Record<string, number>> {
    const result = await this.findByEvent(schoolId, eventId);
    return result.byType;
  }
}

// =====================
// EVENT RSVP
// =====================

@Injectable()
export class EventRsvpRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(
    schoolId: string,
    eventId: string,
    userId: string,
    rsvpStatus: RsvpStatus,
    attendeesCount: number = 1,
    notes?: string,
  ): Promise<EventRsvps> {
    return this.prisma.eventRsvps.upsert({
      where: {
        eventId_userId: { eventId, userId },
      },
      create: {
        schoolId,
        eventId,
        userId,
        rsvpStatus,
        attendeesCount,
        notes,
      },
      update: {
        rsvpStatus,
        attendeesCount,
        notes,
      },
    });
  }

  async remove(eventId: string, userId: string): Promise<void> {
    await this.prisma.eventRsvps.deleteMany({
      where: { eventId, userId },
    });
  }

  async findByEvent(
    schoolId: string,
    eventId: string,
    status?: RsvpStatus,
    page: number = 1,
    limit: number = 50,
  ): Promise<{ data: any[]; total: number }> {
    const where: any = { schoolId, eventId };
    if (status) where.rsvpStatus = status;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.eventRsvps.findMany({
        where,
        skip,
        take: limit,
        orderBy: { respondedAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
        },
      }),
      this.prisma.eventRsvps.count({ where }),
    ]);

    return { data, total };
  }

  async getUserRsvp(schoolId: string, eventId: string, userId: string): Promise<EventRsvps | null> {
    return this.prisma.eventRsvps.findFirst({
      where: { schoolId, eventId, userId },
    });
  }

  async findByEventAndUser(
    schoolId: string,
    eventId: string,
    userId: string,
  ): Promise<EventRsvps | null> {
    return this.getUserRsvp(schoolId, eventId, userId);
  }

  async create(data: {
    schoolId: string;
    eventId: string;
    userId: string;
    rsvpStatus: RsvpStatus;
    note?: string;
    guestCount?: number;
  }): Promise<EventRsvps> {
    return this.prisma.eventRsvps.create({
      data: {
        schoolId: data.schoolId,
        eventId: data.eventId,
        userId: data.userId,
        rsvpStatus: data.rsvpStatus,
        notes: data.note,
        attendeesCount: data.guestCount || 1,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      rsvpStatus: RsvpStatus;
      note: string;
      guestCount: number;
    }>,
  ): Promise<EventRsvps> {
    return this.prisma.eventRsvps.update({
      where: { id },
      data: {
        rsvpStatus: data.rsvpStatus,
        notes: data.note,
        attendeesCount: data.guestCount,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.eventRsvps.delete({
      where: { id },
    });
  }

  async getRsvpStats(
    schoolId: string,
    eventId: string,
  ): Promise<{
    going: number;
    maybe: number;
    notGoing: number;
    waitlist: number;
    totalAttendees: number;
  }> {
    const [going, maybe, notGoing, waitlist, attendeesSum] = await Promise.all([
      this.prisma.eventRsvps.count({
        where: { schoolId, eventId, rsvpStatus: RsvpStatus.Going },
      }),
      this.prisma.eventRsvps.count({
        where: { schoolId, eventId, rsvpStatus: RsvpStatus.Maybe },
      }),
      this.prisma.eventRsvps.count({
        where: { schoolId, eventId, rsvpStatus: RsvpStatus.NotGoing },
      }),
      this.prisma.eventRsvps.count({
        where: { schoolId, eventId, rsvpStatus: RsvpStatus.Waitlist },
      }),
      this.prisma.eventRsvps.aggregate({
        where: { schoolId, eventId, rsvpStatus: RsvpStatus.Going },
        _sum: { attendeesCount: true },
      }),
    ]);

    return {
      going,
      maybe,
      notGoing,
      waitlist,
      totalAttendees: attendeesSum._sum.attendeesCount || 0,
    };
  }

  async countByEvent(schoolId: string, eventId: string): Promise<number> {
    return this.prisma.eventRsvps.count({ where: { schoolId, eventId } });
  }

  async countByStatus(schoolId: string, eventId: string): Promise<Record<string, number>> {
    const stats = await this.getRsvpStats(schoolId, eventId);
    return {
      going: stats.going,
      maybe: stats.maybe,
      notGoing: stats.notGoing,
      waitlist: stats.waitlist,
    };
  }
}

// =====================
// EVENT ATTENDEES
// =====================

@Injectable()
export class EventAttendeeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async checkIn(
    schoolId: string,
    eventId: string,
    userId: string,
    checkedInBy: string,
    notes?: string,
  ): Promise<EventAttendees> {
    return this.prisma.eventAttendees.upsert({
      where: {
        eventId_userId: { eventId, userId },
      },
      create: {
        schoolId,
        eventId,
        userId,
        checkedInAt: new Date(),
        checkedInBy,
        notes,
      },
      update: {
        checkedInAt: new Date(),
        checkedInBy,
        notes,
      },
    });
  }

  async findByEvent(
    schoolId: string,
    eventId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<{ data: any[]; total: number }> {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.eventAttendees.findMany({
        where: { schoolId, eventId },
        skip,
        take: limit,
        orderBy: { checkedInAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
        },
      }),
      this.prisma.eventAttendees.count({ where: { schoolId, eventId } }),
    ]);

    return { data, total };
  }

  async getAttendanceCount(schoolId: string, eventId: string): Promise<number> {
    return this.prisma.eventAttendees.count({ where: { schoolId, eventId } });
  }

  async isAttended(eventId: string, userId: string): Promise<boolean> {
    const attendee = await this.prisma.eventAttendees.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });
    return !!attendee;
  }

  async findByEventAndUser(
    schoolId: string,
    eventId: string,
    userId: string,
  ): Promise<EventAttendees | null> {
    return this.prisma.eventAttendees.findFirst({
      where: { schoolId, eventId, userId },
    });
  }

  async create(data: {
    schoolId: string;
    eventId: string;
    userId: string;
    addedBy: string;
    notes?: string;
  }): Promise<EventAttendees> {
    return this.prisma.eventAttendees.create({
      data: {
        schoolId: data.schoolId,
        eventId: data.eventId,
        userId: data.userId,
        checkedInBy: data.addedBy,
        notes: data.notes,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      checkedInAt: Date;
      checkedInBy: string;
      checkedOutAt: Date;
      notes: string;
    }>,
  ): Promise<EventAttendees> {
    return this.prisma.eventAttendees.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.eventAttendees.delete({
      where: { id },
    });
  }

  async countByEvent(schoolId: string, eventId: string): Promise<number> {
    return this.getAttendanceCount(schoolId, eventId);
  }

  async countCheckedIn(schoolId: string, eventId: string): Promise<number> {
    return this.prisma.eventAttendees.count({
      where: { schoolId, eventId, checkedInAt: { not: null } },
    });
  }
}

// =====================
// EVENT PHOTOS
// =====================

@Injectable()
export class EventPhotoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    schoolId: string;
    eventId: string;
    uploadedBy: string;
    fileName: string;
    fileUrl: string;
    thumbnailUrl?: string;
    caption?: string;
    captionAr?: string;
    order?: number;
  }): Promise<EventPhotos> {
    return this.prisma.eventPhotos.create({
      data: {
        schoolId: data.schoolId,
        eventId: data.eventId,
        uploadedBy: data.uploadedBy,
        fileName: data.fileName,
        fileUrl: data.fileUrl,
        thumbnailUrl: data.thumbnailUrl,
        caption: data.caption,
        captionAr: data.captionAr,
        order: data.order || 0,
      },
    });
  }

  async findByEvent(
    schoolId: string,
    eventId: string,
    includeUnapproved: boolean = false,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: any[]; total: number }> {
    const where: any = { schoolId, eventId, isDeleted: false };
    if (!includeUnapproved) where.isApproved = true;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.eventPhotos.findMany({
        where,
        skip,
        take: limit,
        orderBy: { order: 'asc' },
        include: {
          uploader: { select: { id: true, fullName: true, nameAr: true } },
        },
      }),
      this.prisma.eventPhotos.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string, schoolId?: string): Promise<EventPhotos | null> {
    return this.prisma.eventPhotos.findFirst({ where: { id, schoolId } });
  }

  async approve(id: string): Promise<EventPhotos> {
    return this.prisma.eventPhotos.update({
      where: { id },
      data: { isApproved: true },
    });
  }

  async softDelete(id: string): Promise<EventPhotos> {
    return this.prisma.eventPhotos.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });
  }

  async updateOrder(id: string, order: number): Promise<EventPhotos> {
    return this.prisma.eventPhotos.update({
      where: { id },
      data: { order },
    });
  }

  async update(
    id: string,
    data: Partial<{
      caption: string;
      captionAr: string;
      order: number;
      isApproved: boolean;
    }>,
  ): Promise<EventPhotos> {
    return this.prisma.eventPhotos.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.softDelete(id);
  }

  async unsetCover(eventId: string): Promise<void> {
    // Note: isCover field doesn't exist in schema - this is a no-op placeholder
    // If cover photo functionality is needed, add the field to the schema
  }

  async findCover(schoolId: string, eventId: string): Promise<EventPhotos | null> {
    // Return first photo as cover since isCover field doesn't exist
    return this.prisma.eventPhotos.findFirst({
      where: { schoolId, eventId, isDeleted: false, isApproved: true },
      orderBy: { order: 'asc' },
    });
  }

  async countByEvent(schoolId: string, eventId: string): Promise<number> {
    return this.prisma.eventPhotos.count({
      where: { schoolId, eventId, isDeleted: false },
    });
  }
}
