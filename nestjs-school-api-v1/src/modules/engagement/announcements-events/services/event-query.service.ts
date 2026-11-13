import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { EventRepository } from '../repositories/event.repository';
import {
  EventCommentRepository,
  EventReactionRepository,
  EventRsvpRepository,
  EventAttendeeRepository,
} from '../repositories/interaction.repository';
import { EventValidationService } from './event-validation.service';
import { EventType, EventStatus, NotificationPriority, CommentStatus } from '@prisma/client';

/**
 * ============================================================================
 * EVENT QUERY SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Read Operations for Events
 *
 * **Purpose**:
 * - List events with filters and pagination
 * - Get event details
 * - Calendar views (upcoming, by month, by date range)
 * - Get statistics
 *
 * **Design Pattern**: CQRS - Query Side
 * - Optimized for read operations
 * - No mutations to event data
 *
 * ============================================================================
 */

export interface EventListQuery {
  schoolId: string;
  eventType?: EventType;
  eventStatus?: EventStatus;
  priority?: NotificationPriority;
  search?: string;
  createdBy?: string;
  includeDeleted?: boolean;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

@Injectable()
export class EventQueryService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  constructor(
    private readonly repository: EventRepository,
    private readonly commentRepository: EventCommentRepository,
    private readonly reactionRepository: EventReactionRepository,
    private readonly rsvpRepository: EventRsvpRepository,
    private readonly attendeeRepository: EventAttendeeRepository,
    private readonly validationService: EventValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(EventQueryService.name);
  }

  // =========================================================================
  // LIST OPERATIONS
  // =========================================================================

  /**
   * Get events with filters and pagination
   */
  async findAll(query: EventListQuery): Promise<PaginatedResult<any>> {
    this.logger.debug(`Finding events for school: ${query.schoolId}`);

    const page = this.normalizePage(query.page);
    const limit = this.normalizeLimit(query.limit, 20);

    const { data, total } = await this.repository.findAll(
      {
        schoolId: query.schoolId,
        eventType: query.eventType,
        eventStatus: query.eventStatus,
        priority: query.priority,
        search: query.search,
        createdBy: query.createdBy,
        includeDeleted: query.includeDeleted,
        startDate: query.startDate,
        endDate: query.endDate,
      },
      page,
      limit,
    );
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  /**
   * Get a single event by ID
   */
  async findById(id: string, schoolId: string): Promise<any> {
    this.logger.debug(`Finding event: ${id}`);
    return this.validationService.validateExists(id, schoolId);
  }

  // =========================================================================
  // CALENDAR VIEWS
  // =========================================================================

  /**
   * Get upcoming events
   */
  async findUpcoming(schoolId: string, limit = 10): Promise<any[]> {
    this.logger.debug(`Finding upcoming events for school: ${schoolId}`);
    return this.repository.findUpcoming(schoolId, this.normalizeLimit(limit, 10));
  }

  /**
   * Get events for a specific month
   */
  async findByMonth(schoolId: string, year: number, month: number): Promise<any[]> {
    this.logger.debug(`Finding events for ${year}-${month} in school: ${schoolId}`);
    return this.repository.findByMonth(schoolId, year, month);
  }

  /**
   * Get events within a date range
   */
  async findByDateRange(schoolId: string, startDate: Date, endDate: Date): Promise<any[]> {
    this.logger.debug(`Finding events between ${startDate} and ${endDate}`);
    return this.repository.findByDateRange(schoolId, startDate, endDate);
  }

  /**
   * Get today's events
   */
  async findToday(schoolId: string): Promise<any[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return this.findByDateRange(schoolId, today, tomorrow);
  }

  /**
   * Get this week's events
   */
  async findThisWeek(schoolId: string): Promise<any[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(today);
    endOfWeek.setDate(endOfWeek.getDate() + 7);

    return this.findByDateRange(schoolId, today, endOfWeek);
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get event statistics for a school
   */
  async getStatistics(schoolId: string): Promise<{
    total: number;
    confirmed: number;
    draft: number;
    completed: number;
    cancelled: number;
    byType: Record<string, number>;
    upcoming: number;
  }> {
    this.logger.debug(`Getting event statistics: ${schoolId}`);
    const stats = await this.repository.getStatistics(schoolId);
    return {
      total: stats.total,
      confirmed: 0, // Not tracked in repository stats
      draft: 0, // Not tracked in repository stats
      completed: 0, // Not tracked in repository stats
      cancelled: stats.cancelled,
      byType: stats.byType,
      upcoming: stats.upcoming,
    };
  }

  /**
   * Get count of events
   */
  async count(query: Omit<EventListQuery, 'page' | 'limit'>): Promise<number> {
    return this.repository.count({
      schoolId: query.schoolId,
      eventType: query.eventType,
      eventStatus: query.eventStatus,
      priority: query.priority,
      search: query.search,
      createdBy: query.createdBy,
      includeDeleted: query.includeDeleted,
      startDate: query.startDate,
      endDate: query.endDate,
    });
  }

  // =========================================================================
  // RSVP & ATTENDEES (Read Only)
  // =========================================================================

  /**
   * Get RSVPs for an event
   */
  async getRsvps(eventId: string, page = 1, limit = 50): Promise<PaginatedResult<any>> {
    const event = await this.validationService.validateExists(eventId);
    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 50);
    const { data, total } = await this.rsvpRepository.findByEvent(
      event.schoolId,
      eventId,
      undefined,
      safePage,
      safeLimit,
    );
    const totalPages = Math.ceil(total / safeLimit);

    return {
      data,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      },
    };
  }

  /**
   * Get RSVP summary for an event
   */
  async getRsvpSummary(eventId: string): Promise<Record<string, number>> {
    const event = await this.validationService.validateExists(eventId);
    return this.rsvpRepository.countByStatus(event.schoolId, eventId);
  }

  /**
   * Get attendees for an event
   */
  async getAttendees(eventId: string, page = 1, limit = 50): Promise<PaginatedResult<any>> {
    const event = await this.validationService.validateExists(eventId);
    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 50);
    const { data, total } = await this.attendeeRepository.findByEvent(
      event.schoolId,
      eventId,
      safePage,
      safeLimit,
    );
    const totalPages = Math.ceil(total / safeLimit);

    return {
      data,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      },
    };
  }

  /**
   * Get attendee count for an event
   */
  async getAttendeeCount(eventId: string): Promise<{ total: number; checkedIn: number }> {
    const event = await this.validationService.validateExists(eventId);
    const total = await this.attendeeRepository.countByEvent(event.schoolId, eventId);
    const checkedIn = await this.attendeeRepository.countCheckedIn(event.schoolId, eventId);
    return { total, checkedIn };
  }

  // =========================================================================
  // COMMENTS & REACTIONS (Read Only)
  // =========================================================================

  /**
   * Get comments for an event
   */
  async getComments(eventId: string, page = 1, limit = 20): Promise<PaginatedResult<any>> {
    const event = await this.validationService.validateExists(eventId);
    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 20);
    const { data, total } = await this.commentRepository.findByEvent(
      event.schoolId,
      eventId,
      CommentStatus.Approved,
      safePage,
      safeLimit,
    );
    const totalPages = Math.ceil(total / safeLimit);

    return {
      data,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      },
    };
  }

  /**
   * Get reaction summary for an event
   */
  async getReactionSummary(eventId: string): Promise<Record<string, number>> {
    const event = await this.validationService.validateExists(eventId);
    return this.reactionRepository.countByType(event.schoolId, eventId);
  }

  /**
   * Check if user has reacted to an event
   */
  async getUserReaction(eventId: string, userId: string): Promise<string | null> {
    const event = await this.validationService.validateExists(eventId);
    const reaction = await this.reactionRepository.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );
    return reaction?.reactionType || null;
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return EventQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), EventQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(Math.max(normalized, EventQueryService.MIN_LIMIT), EventQueryService.MAX_LIMIT);
  }
}
