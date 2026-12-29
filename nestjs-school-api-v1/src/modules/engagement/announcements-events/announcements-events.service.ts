import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  QueryAnnouncementsEventsDto,
  CreateAnnouncementDto,
  CreateEventDto,
  UpdateAnnouncementDto,
  UpdateEventDto,
  CreateCommentDto,
  UpdateCommentDto,
  CreateReactionDto,
  RsvpDto,
  ModerateCommentDto,
} from './dto';
import {
  AnnouncementEntity,
  AnnouncementWithInteractionsEntity,
  PaginatedAnnouncementsResponse,
  EventEntity,
  EventWithInteractionsEntity,
  PaginatedEventsResponse,
  EventRsvpEntity,
} from './entities';
import {
  AnnouncementType,
  AnnouncementStatus,
  EventType,
  EventStatus,
  ReactionType,
  CommentStatus,
  RecurrenceType,
  PriorityLevel,
} from '../../../shared/constants/announcement-event.enums';

@Injectable()
export class AnnouncementsEventsService {
  // Temporary in-memory storage until database tables are created
  private comments: any[] = [];
  private reactions: any[] = [];
  private rsvps: any[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AnnouncementsEventsService.name);
  }

  private assertAnnouncementOwner(announcement: { createdBy: string | null }, user: any): void {
    const roles = new Set((user.roles || []).map((role: string) => role.toLowerCase()));
    if (!['superadmin', 'itsupport', 'admin'].some((role) => roles.has(role)) &&
        (!user.id || announcement.createdBy !== user.id)) {
      throw new ForbiddenException('You can only manage announcements that you created');
    }
  }

  private async assertAudienceInSchool(audience: { classes?: string[]; students?: string[]; parents?: string[] } | undefined, schoolId: string): Promise<void> {
    const classes = [...new Set(audience?.classes || [])];
    const students = [...new Set(audience?.students || [])];
    const parents = [...new Set(audience?.parents || [])];
    const [classCount, studentCount, parentCount] = await Promise.all([
      classes.length ? this.prisma.classes.count({ where: { schoolId, id: { in: classes }, isDeleted: false } }) : 0,
      students.length ? this.prisma.students.count({ where: { schoolId, id: { in: students }, isDeleted: false } }) : 0,
      parents.length ? this.prisma.users.count({ where: { schoolId, id: { in: parents }, isDeleted: false, roles: { name: 'Parent' } } }) : 0,
    ]);
    if (classCount !== classes.length || studentCount !== students.length || parentCount !== parents.length) {
      throw new ForbiddenException('Announcement audience must belong to the current school');
    }
  }

  // Temporary Prisma-like methods for missing tables
  /**
   * @desc Create a new comment
   * @param data - The data for creating the comment
   * @returns The created comment
   */
  private async prismaCommentsCreate(data: any) {
    const comment = {
      ...data,
      id: `comment-${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.comments.push(comment);
    return comment;
  }

  /**
   * @desc Find a reaction by its ID
   * @param where - The where clause
   * @returns The found reaction
   */
  private async prismaReactionsFindFirst(where: any) {
    return this.reactions.find(
      (r) =>
        (!where.announcementId || r.announcementId === where.announcementId) &&
        (!where.eventId || r.eventId === where.eventId) &&
        r.userId === where.userId,
    );
  }

  /**
   * @desc Update a reaction
   * @param where - The where clause
   * @param data - The data for updating the reaction
   * @returns The updated reaction
   */
  private async prismaReactionsUpdate(where: any, data: any) {
    const index = this.reactions.findIndex((r) => r.id === where.id);
    if (index >= 0) {
      this.reactions[index] = { ...this.reactions[index], ...data, updatedAt: new Date() };
    }
  }

  /**
   * @desc Create a new reaction
   * @param data - The data for creating the reaction
   * @returns The created reaction
   */
  private async prismaReactionsCreate(data: any) {
    const reaction = {
      ...data,
      id: `reaction-${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.reactions.push(reaction);
    return reaction;
  }

  /**
   * @desc Find a RSVP by its ID
   * @param where - The where clause
   * @returns The found RSVP
   */
  private async prismaEventRsvpsFindFirst(where: any) {
    return this.rsvps.find((r) => r.eventId === where.eventId && r.userId === where.userId);
  }

  /**
   * @desc Update a RSVP
   * @param where - The where clause
   * @param data - The data for updating the RSVP
   * @returns The updated RSVP
   */
  private async prismaEventRsvpsUpdate(where: any, data: any) {
    const index = this.rsvps.findIndex((r) => r.id === where.id);
    if (index >= 0) {
      this.rsvps[index] = { ...this.rsvps[index], ...data, updatedAt: new Date() };
    }
  }

  /**
   * @desc Create a new RSVP
   * @param data - The data for creating the RSVP
   * @returns The created RSVP
   */
  private async prismaEventRsvpsCreate(data: any) {
    const rsvp = {
      ...data,
      id: `rsvp-${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rsvps.push(rsvp);
    return rsvp;
  }

  /**
   * @desc Find many comments
   * @param where - The where clause
   * @returns The found comments
   */
  private async prismaCommentsFindMany(where: any) {
    let filtered = [...this.comments];

    if (where.announcementId) {
      filtered = filtered.filter((c) => c.announcementId === where.announcementId);
    }
    if (where.eventId) {
      filtered = filtered.filter((c) => c.eventId === where.eventId);
    }
    if (where.status) {
      filtered = filtered.filter((c) => c.status === where.status);
    }

    if (where.orderBy?.createdAt === 'desc') {
      filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    if (where.take) {
      filtered = filtered.slice(0, where.take);
    }

    return filtered;
  }

  /**
   * @desc Find many RSVPs
   * @param where - The where clause
   * @returns The found RSVPs
   */
  private async prismaEventRsvpsFindMany(where: any) {
    let filtered = [...this.rsvps];

    if (where.eventId) {
      filtered = filtered.filter((r) => r.eventId === where.eventId);
    }

    if (where.take) {
      filtered = filtered.slice(0, where.take);
    }

    return filtered;
  }

  // ===============================
  // ANNOUNCEMENTS MANAGEMENT
  // ===============================

  /**
   * @desc Create a new announcement
   * @param createDto - The data for creating the announcement
   * @param currentUser - The current user
   * @returns The created announcement
   */
  async createAnnouncement(
    createDto: CreateAnnouncementDto,
    currentUser: any,
  ): Promise<AnnouncementEntity> {
    this.logger.log(`Creating announcement: ${createDto.title}`, 'createAnnouncement');

    if (!currentUser.schoolId || !currentUser.id) throw new ForbiddenException('School and user context are required');
    await this.assertAudienceInSchool(createDto.targetAudience, currentUser.schoolId);

    // Set publish date
    const publishAt = createDto.publishAt ? new Date(createDto.publishAt) : new Date();

    try {
      const announcement = await this.prisma.announcements.create({
        data: {
          schoolId: currentUser.schoolId,
          createdBy: currentUser.id,
          title: createDto.title,
          titleAr: createDto.titleAr || '',
          content: createDto.content,
          audience: JSON.stringify(createDto.targetAudience), // Store target audience as JSON
          publishAt: publishAt,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        include: {
          schools: true,
        },
      });

      this.logger.log(
        `Announcement created successfully: ${announcement.id}`,
        'createAnnouncement',
      );
      return this.mapAnnouncementToEntity(announcement);
    } catch (error) {
      this.logger.error(
        `Failed to create announcement: ${error.message}`,
        error.stack,
        'createAnnouncement',
      );
      throw error;
    }
  }

  /**
   * @desc Find announcements
   * @param query - The query parameters
   * @param currentUser - The current user
   * @returns The found announcements
   */
  async findAnnouncements(
    query: QueryAnnouncementsEventsDto,
    currentUser: any,
  ): Promise<PaginatedAnnouncementsResponse> {
    this.logger.log('Finding announcements', 'findAnnouncements');

    const { page = 1, limit = 10, search, activeOnly = true } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      schoolId: currentUser.schoolId,
      isDeleted: false,
    };

    // Filter by search
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Filter active only (published and not expired)
    if (activeOnly) {
      const now = new Date();
      where.announcementStatus = 'Published';
      where.publishAt = { lte: now };
      where.AND = [{ OR: [{ expireAt: null }, { expireAt: { gt: now } }] }];
    }

    try {
      const [announcements, total] = await Promise.all([
        this.prisma.announcements.findMany({
          where,
          skip,
          take: limit,
          orderBy: { publishAt: 'desc' },
          include: {
            schools: true,
          },
        }),
        this.prisma.announcements.count({ where }),
      ]);

      const data = await Promise.all(
        announcements.map((announcement) =>
          this.mapAnnouncementWithInteractions(announcement, currentUser),
        ),
      );

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        meta: {
          unreadCount: 0, // TODO: Implement unread tracking
          urgentCount: 0, // TODO: Implement priority system
        },
      };
    } catch (error) {
      this.logger.error(
        `Failed to find announcements: ${error.message}`,
        error.stack,
        'findAnnouncements',
      );
      throw error;
    }
  }

  /**
   * @desc Find an announcement by its ID
   * @param id - The ID of the announcement
   * @param currentUser - The current user
   * @returns The found announcement
   */
  async findOneAnnouncement(
    id: string,
    currentUser: any,
  ): Promise<AnnouncementWithInteractionsEntity> {
    this.logger.log(`Finding announcement: ${id}`, 'findOneAnnouncement');

    const announcement = await this.prisma.announcements.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
      },
      include: {
        schools: true,
      },
    });

    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    return this.mapAnnouncementWithInteractions(announcement, currentUser);
  }

  /**
   * @desc Update an announcement
   * @param id - The ID of the announcement
   * @param updateDto - The data for updating the announcement
   * @param currentUser - The current user
   * @returns The updated announcement
   */
  async updateAnnouncement(
    id: string,
    updateDto: UpdateAnnouncementDto,
    currentUser: any,
  ): Promise<AnnouncementEntity> {
    this.logger.log(`Updating announcement: ${id}`, 'updateAnnouncement');

    const announcement = await this.prisma.announcements.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
        isDeleted: false,
      },
    });

    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    this.assertAnnouncementOwner(announcement, currentUser);
    await this.assertAudienceInSchool(updateDto.targetAudience, currentUser.schoolId);

    try {
      const updatedAnnouncement = await this.prisma.announcements.update({
        where: { id },
        data: {
          title: updateDto.title,
          titleAr: updateDto.titleAr,
          content: updateDto.content,
          audience: updateDto.targetAudience ? JSON.stringify(updateDto.targetAudience) : undefined,
          updatedAt: new Date(),
        },
        include: {
          schools: true,
        },
      });

      this.logger.log(`Announcement updated successfully: ${id}`, 'updateAnnouncement');
      return this.mapAnnouncementToEntity(updatedAnnouncement);
    } catch (error) {
      this.logger.error(
        `Failed to update announcement: ${error.message}`,
        error.stack,
        'updateAnnouncement',
      );
      throw error;
    }
  }

  // ===============================
  // EVENTS MANAGEMENT
  // ===============================

  /**
   * @desc Create a new event
   * @param createDto - The data for creating the event
   * @param currentUser - The current user
   * @returns The created event
   */
  async createEvent(createDto: CreateEventDto, currentUser: any): Promise<EventEntity> {
    this.logger.log(`Creating event: ${createDto.title}`, 'createEvent');

    // Validate schedule
    if (new Date(createDto.schedule.startDate) >= new Date(createDto.schedule.endDate)) {
      throw new BadRequestException('Event end date must be after start date');
    }

    try {
      const event = await this.prisma.events.create({
        data: {
          schoolId: currentUser.schoolId,
          title: createDto.title,
          titleAr: createDto.titleAr || '',
          description: createDto.description,
          startTime: new Date(createDto.schedule.startDate),
          endTime: new Date(createDto.schedule.endDate),
          audience: JSON.stringify(createDto.targetAudience),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        include: {
          schools: true,
        },
      });

      this.logger.log(`Event created successfully: ${event.id}`, 'createEvent');
      return this.mapEventToEntity(event);
    } catch (error) {
      this.logger.error(`Failed to create event: ${error.message}`, error.stack, 'createEvent');
      throw error;
    }
  }

  /**
   * @desc Find events
   * @param query - The query parameters
   * @param currentUser - The current user
   * @returns The found events
   */
  async findEvents(
    query: QueryAnnouncementsEventsDto,
    currentUser: any,
  ): Promise<PaginatedEventsResponse> {
    this.logger.log('Finding events', 'findEvents');

    const { page = 1, limit = 10, search, startDate, endDate, activeOnly = true } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      schoolId: currentUser.schoolId,
    };

    // Filter by search
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Filter by date range
    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) {
        where.startTime.gte = new Date(startDate);
      }
      if (endDate) {
        where.endTime = { lte: new Date(endDate) };
      }
    }

    // Filter active only (future events)
    if (activeOnly) {
      where.startTime = { ...where.startTime, gte: new Date() };
    }

    try {
      const [events, total] = await Promise.all([
        this.prisma.events.findMany({
          where,
          skip,
          take: limit,
          orderBy: { startTime: 'asc' },
          include: {
            schools: true,
          },
        }),
        this.prisma.events.count({ where }),
      ]);

      const data = await Promise.all(
        events.map((event) => this.mapEventWithInteractions(event, currentUser)),
      );

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        meta: {
          upcomingCount: await this.prisma.events.count({
            where: {
              schoolId: currentUser.schoolId,
              startTime: { gt: new Date() },
            },
          }),
          thisWeekCount: await this.prisma.events.count({
            where: {
              schoolId: currentUser.schoolId,
              startTime: {
                gte: new Date(),
                lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              },
            },
          }),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to find events: ${error.message}`, error.stack, 'findEvents');
      throw error;
    }
  }

  // ===============================
  // INTERACTIONS MANAGEMENT
  // ===============================

  /**
   * @desc Add a comment to an announcement or event
   * @param announcementId - The ID of the announcement
   * @param eventId - The ID of the event
   * @param commentDto - The data for adding the comment
   * @param currentUser - The current user
   * @returns The added comment
   */
  async addComment(
    announcementId: string | undefined,
    eventId: string | undefined,
    commentDto: CreateCommentDto,
    currentUser: any,
  ): Promise<any> {
    this.logger.log(`Adding comment to ${announcementId || eventId}`, 'addComment');

    // Validate that either announcementId or eventId is provided
    if ((!announcementId && !eventId) || (announcementId && eventId)) {
      throw new BadRequestException('Provide either announcementId or eventId, not both');
    }

    try {
      const comment = await this.prismaCommentsCreate({
        data: {
          schoolId: currentUser.schoolId,
          announcementId: announcementId || null,
          eventId: eventId || null,
          userId: currentUser.id,
          content: commentDto.content,
          parentId: commentDto.parentId,
          status: CommentStatus.Approved,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
      });

      this.logger.log(`Comment added successfully: ${comment.id}`, 'addComment');
      return {
        id: comment.id,
        content: comment.content,
        authorName: comment.users?.fullName || 'Unknown',
        createdAt: comment.createdAt,
      };
    } catch (error) {
      this.logger.error(`Failed to add comment: ${error.message}`, error.stack, 'addComment');
      throw error;
    }
  }

  /**
   * @desc Add a reaction to an announcement or event
   * @param announcementId - The ID of the announcement
   * @param eventId - The ID of the event
   * @param reactionDto - The data for adding the reaction
   * @param currentUser - The current user
   * @returns The added reaction
   */
  async addReaction(
    announcementId: string | undefined,
    eventId: string | undefined,
    reactionDto: CreateReactionDto,
    currentUser: any,
  ): Promise<void> {
    this.logger.log(`Adding reaction to ${announcementId || eventId}`, 'addReaction');

    if ((!announcementId && !eventId) || (announcementId && eventId)) {
      throw new BadRequestException('Provide either announcementId or eventId, not both');
    }

    try {
      // Check if reaction already exists
      const existingReaction = await this.prismaReactionsFindFirst({
        where: {
          schoolId: currentUser.schoolId,
          announcementId: announcementId || null,
          eventId: eventId || null,
          userId: currentUser.id,
        },
      });

      if (existingReaction) {
        // Update existing reaction
        await this.prismaReactionsUpdate(
          { id: existingReaction.id },
          {
            type: reactionDto.type,
            updatedAt: new Date(),
          },
        );
      } else {
        // Create new reaction
        await this.prismaReactionsCreate({
          data: {
            schoolId: currentUser.schoolId,
            announcementId: announcementId || null,
            eventId: eventId || null,
            userId: currentUser.id,
            type: reactionDto.type,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }

      this.logger.log(`Reaction added successfully`, 'addReaction');
    } catch (error) {
      this.logger.error(`Failed to add reaction: ${error.message}`, error.stack, 'addReaction');
      throw error;
    }
  }

  /**
   * @desc RSVP to an event
   * @param eventId - The ID of the event
   * @param rsvpDto - The data for RSVPing to the event
   * @param currentUser - The current user
   * @returns The RSVPed event
   */
  async rsvpToEvent(eventId: string, rsvpDto: RsvpDto, currentUser: any): Promise<void> {
    this.logger.log(`RSVP to event: ${eventId}`, 'rsvpToEvent');

    const event = await this.prisma.events.findFirst({
      where: {
        id: eventId,
        schoolId: currentUser.schoolId,
      },
    });

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    try {
      // Check if RSVP already exists
      const existingRsvp = await this.prismaEventRsvpsFindFirst({
        where: {
          eventId,
          userId: currentUser.id,
        },
      });

      if (existingRsvp) {
        // Update existing RSVP
        await this.prismaEventRsvpsUpdate(
          { id: existingRsvp.id },
          {
            status: rsvpDto.status,
            attendeesCount: rsvpDto.attendeesCount,
            updatedAt: new Date(),
          },
        );
      } else {
        // Create new RSVP
        await this.prismaEventRsvpsCreate({
          data: {
            eventId,
            userId: currentUser.id,
            status: rsvpDto.status,
            attendeesCount: rsvpDto.attendeesCount,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }

      this.logger.log(`RSVP submitted successfully for event: ${eventId}`, 'rsvpToEvent');
    } catch (error) {
      this.logger.error(`Failed to submit RSVP: ${error.message}`, error.stack, 'rsvpToEvent');
      throw error;
    }
  }

  /**
   * @desc Remove an announcement
   * @param id - The ID of the announcement
   * @param currentUser - The current user
   * @returns The removed announcement
   */
  async removeAnnouncement(id: string, currentUser: any): Promise<void> {
    this.logger.log(`Removing announcement: ${id}`, 'removeAnnouncement');

    const announcement = await this.prisma.announcements.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
        isDeleted: false,
      },
    });

    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    this.assertAnnouncementOwner(announcement, currentUser);

    try {
      await this.prisma.announcements.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date(), deletedBy: currentUser.id },
      });

      this.logger.log(`Announcement removed successfully: ${id}`, 'removeAnnouncement');
    } catch (error) {
      this.logger.error(
        `Failed to remove announcement: ${error.message}`,
        error.stack,
        'removeAnnouncement',
      );
      throw error;
    }
  }

  /**
   * @desc Publish an announcement
   * @param id - The ID of the announcement
   * @param currentUser - The current user
   * @returns The published announcement
   */
  async publishAnnouncement(id: string, currentUser: any): Promise<AnnouncementEntity> {
    this.logger.log(`Publishing announcement: ${id}`, 'publishAnnouncement');

    const announcement = await this.prisma.announcements.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
        isDeleted: false,
      },
    });

    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    this.assertAnnouncementOwner(announcement, currentUser);

    try {
      const updatedAnnouncement = await this.prisma.announcements.update({
        where: { id },
        data: {
          publishAt: new Date(),
          publishedAt: new Date(),
          publishedBy: currentUser.id,
          announcementStatus: 'Published',
        },
        include: {
          schools: true,
        },
      });

      this.logger.log(`Announcement published successfully: ${id}`, 'publishAnnouncement');
      return this.mapAnnouncementToEntity(updatedAnnouncement);
    } catch (error) {
      this.logger.error(
        `Failed to publish announcement: ${error.message}`,
        error.stack,
        'publishAnnouncement',
      );
      throw error;
    }
  }

  /**
   * @desc Archive an announcement
   * @param id - The ID of the announcement
   * @param currentUser - The current user
   * @returns The archived announcement
   */
  async archiveAnnouncement(id: string, currentUser: any): Promise<AnnouncementEntity> {
    this.logger.log(`Archiving announcement: ${id}`, 'archiveAnnouncement');

    const announcement = await this.prisma.announcements.findFirst({ where: { id, schoolId: currentUser.schoolId, isDeleted: false } });
    if (!announcement) throw new NotFoundException('Announcement not found');
    this.assertAnnouncementOwner(announcement, currentUser);
    const archived = await this.prisma.announcements.update({ where: { id }, data: { announcementStatus: 'Archived' }, include: { schools: true } });
    return this.mapAnnouncementToEntity(archived);
  }

  /**
   * @desc Find an event by its ID
   * @param id - The ID of the event
   * @param currentUser - The current user
   * @returns The found event
   */
  async findOneEvent(id: string, currentUser: any): Promise<EventWithInteractionsEntity> {
    this.logger.log(`Finding event: ${id}`, 'findOneEvent');

    const event = await this.prisma.events.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
      },
      include: {
        schools: true,
      },
    });

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    return this.mapEventWithInteractions(event, currentUser);
  }

  /**
   * @desc Update an event
   * @param id - The ID of the event
   * @param updateDto - The data for updating the event
   * @param currentUser - The current user
   * @returns The updated event
   */
  async updateEvent(id: string, updateDto: UpdateEventDto, currentUser: any): Promise<EventEntity> {
    this.logger.log(`Updating event: ${id}`, 'updateEvent');

    const event = await this.prisma.events.findFirst({
      where: {
        id,
        schoolId: currentUser.schoolId,
      },
    });

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    try {
      const updatedEvent = await this.prisma.events.update({
        where: { id },
        data: {
          title: updateDto.title,
          titleAr: updateDto.titleAr,
          description: updateDto.description,
          startTime: updateDto.schedule ? new Date(updateDto.schedule.startDate) : undefined,
          endTime: updateDto.schedule ? new Date(updateDto.schedule.endDate) : undefined,
          audience: updateDto.targetAudience ? JSON.stringify(updateDto.targetAudience) : undefined,
          updatedAt: new Date(),
        },
        include: {
          schools: true,
        },
      });

      this.logger.log(`Event updated successfully: ${id}`, 'updateEvent');
      return this.mapEventToEntity(updatedEvent);
    } catch (error) {
      this.logger.error(`Failed to update event: ${error.message}`, error.stack, 'updateEvent');
      throw error;
    }
  }

  // ===============================
  // MAPPING METHODS
  // ===============================
  /**
   * @desc Map an announcement to an announcement entity
   * @param announcement - The announcement to map
   * @returns The mapped announcement entity
   */
  private mapAnnouncementToEntity(announcement: any): AnnouncementEntity {
    return {
      id: announcement.id,
      type: announcement.announcementType ?? AnnouncementType.General,
      status: announcement.announcementStatus ?? AnnouncementStatus.Draft,
      priority: announcement.priority ?? PriorityLevel.Medium,
      title: announcement.title,
      titleAr: announcement.titleAr,
      content: announcement.content,
      targetAudience: typeof announcement.audience === 'string' ? JSON.parse(announcement.audience) : (announcement.audience ?? {}),
      publishAt: announcement.publishAt,
      expireAt: announcement.expireAt ?? undefined,
      autoArchive: true, // Default
      allowComments: announcement.allowComments,
      requireCommentModeration: announcement.requireCommentModeration,
      allowReactions: announcement.allowReactions,
      createdBy: announcement.createdBy ?? '',
      schoolId: announcement.schoolId,
      createdAt: announcement.createdAt,
      updatedAt: announcement.updatedAt,
    };
  }

  /**
   * @desc Map an announcement with interactions to an announcement with interactions entity
   * @param announcement - The announcement to map
   * @param currentUser - The current user
   * @returns The mapped announcement with interactions entity
   */
  private async mapAnnouncementWithInteractions(
    announcement: any,
    currentUser: any,
  ): Promise<AnnouncementWithInteractionsEntity> {
    const baseEntity = this.mapAnnouncementToEntity(announcement);

    // Get user reaction
    const userReaction = await this.prismaReactionsFindFirst({
      where: {
        announcementId: announcement.id,
        userId: currentUser.id,
      },
      select: { type: true },
    });

    // Get recent comments
    const recentComments = await this.prismaCommentsFindMany({
      where: {
        announcementId: announcement.id,
        status: CommentStatus.Approved,
      },
      take: 3,
      orderBy: { createdAt: 'desc' },
      include: {
        users: { select: { fullName: true } },
      },
    });

    return {
      ...baseEntity,
      userReaction: userReaction?.type,
      userRsvp: undefined, // Announcements don't have RSVP
      recentComments: recentComments.map((comment) => ({
        id: comment.id,
        content: comment.content,
        authorName: comment.users?.fullName || 'Unknown',
        createdAt: comment.createdAt,
      })),
    };
  }

  /**
   * @desc Map an event to an event entity
   * @param event - The event to map
   * @returns The mapped event entity
   */
  private mapEventToEntity(event: any): EventEntity {
    return {
      id: event.id,
      type: EventType.SchoolEvent, // Default type since not stored in DB
      status: EventStatus.Confirmed, // Default status since not stored in DB
      priority: PriorityLevel.Medium, // Default priority since not stored in DB
      title: event.title,
      titleAr: event.titleAr,
      description: event.description,
      schedule: {
        startDate: event.startTime,
        endDate: event.endTime,
        timezone: 'UTC', // Default
      },
      targetAudience: event.audience ? JSON.parse(event.audience) : {},
      maxAttendees: undefined, // Not stored in DB
      requireRsvp: false, // Default
      rsvpDeadline: undefined, // Not stored in DB
      allowComments: true, // Default
      requireCommentModeration: false, // Default
      allowReactions: true, // Default
      createdBy: 'system', // Not stored in DB
      createdByName: 'System', // Default
      schoolId: event.schoolId,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    };
  }

  /**
   * @desc Map an event with interactions to an event with interactions entity
   * @param event - The event to map
   * @param currentUser - The current user
   * @returns The mapped event with interactions entity
   */
  private async mapEventWithInteractions(
    event: any,
    currentUser: any,
  ): Promise<EventWithInteractionsEntity> {
    const baseEntity = this.mapEventToEntity(event);

    // Get user reaction
    const userReaction = await this.prismaReactionsFindFirst({
      where: {
        eventId: event.id,
        userId: currentUser.id,
      },
      select: { type: true },
    });

    // Get user RSVP
    const userRsvp = await this.prismaEventRsvpsFindFirst({
      where: {
        eventId: event.id,
        userId: currentUser.id,
      },
      select: { status: true },
    });

    // Get RSVP list
    const rsvpList = await this.prismaEventRsvpsFindMany({
      where: { eventId: event.id },
      take: 20,
      include: {
        users: { select: { fullName: true } },
      },
    });

    // Get recent comments
    const recentComments = await this.prismaCommentsFindMany({
      where: {
        eventId: event.id,
        status: CommentStatus.Approved,
      },
      take: 3,
      orderBy: { createdAt: 'desc' },
      include: {
        users: { select: { fullName: true } },
      },
    });

    return {
      ...baseEntity,
      userReaction: userReaction?.type,
      userRsvp: userRsvp?.status,
      rsvpList: rsvpList.map((rsvp) => ({
        id: rsvp.id,
        userId: rsvp.userId,
        userName: rsvp.users?.fullName || 'Unknown',
        status: rsvp.status,
        attendeesCount: rsvp.attendeesCount,
        createdAt: rsvp.createdAt,
        notes: '',
      })),
      recentComments: recentComments.map((comment) => ({
        id: comment.id,
        content: comment.content,
        authorName: comment.users?.fullName || 'Unknown',
        createdAt: comment.createdAt,
      })),
    };
  }
}
