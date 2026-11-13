import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  EventRepository,
  CreateEventData,
  UpdateEventData,
  PrismaTransaction,
} from '../repositories/event.repository';
import { EventValidationService } from './event-validation.service';
import { NotificationEventsService } from '../../notifications/services/notification-events.service';
import { Events, EventType, EventStatus, NotificationPriority } from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * EVENT SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: CRUD Operations for Events
 *
 * **Purpose**:
 * - Create new events
 * - Update event details
 * - Soft delete / restore events
 * - Manage event status (confirm, cancel, complete, postpone)
 *
 * **Delegates To**:
 * - EventValidationService: All validation logic
 * - EventRepository: Database operations
 * - EventRsvpService: RSVP management (separate service)
 * - EventPhotoService: Photo management (separate service)
 *
 * **Design Pattern**: Service Layer Pattern with CQRS
 * - This service handles Commands (mutations)
 * - EventQueryService handles Queries (reads)
 *
 * ============================================================================
 */

export interface CreateEventInput {
  schoolId: string;
  title: string;
  titleAr?: string;
  description?: string;
  descriptionAr?: string;
  summary?: string;
  eventType: EventType;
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
  isDraft?: boolean;
}

export interface UpdateEventInput {
  title?: string;
  titleAr?: string;
  description?: string;
  descriptionAr?: string;
  summary?: string;
  eventType?: EventType;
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
  allowWaitlist?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  allowPhotos?: boolean;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

@Injectable()
export class EventService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: EventRepository,
    private readonly validationService: EventValidationService,
    private readonly logger: AppLoggerService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(EventService.name);
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  /**
   * Create a new event
   *
   * @param input - Event creation data
   * @returns Created event
   */
  async create(input: CreateEventInput): Promise<Events> {
    this.logger.log(`Creating event: ${input.title} for school ${input.schoolId}`);

    // Validate creation requirements
    await this.validationService.validateCreate(
      input.schoolId,
      input.createdBy,
      input.startTime,
      input.endTime,
    );

    // Validate RSVP deadline if provided
    if (input.rsvpDeadline) {
      this.validationService.validateRsvpDeadline(input.rsvpDeadline, input.startTime);
    }

    // Determine initial status
    const initialStatus = input.isDraft ? EventStatus.Draft : EventStatus.Draft;

    const event = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      const createdEvent = await this.repository.create(
        {
          schoolId: input.schoolId,
          title: input.title,
          titleAr: input.titleAr,
          description: input.description,
          descriptionAr: input.descriptionAr,
          summary: input.summary,
          eventType: input.eventType,
          eventStatus: initialStatus,
          priority: input.priority || NotificationPriority.Medium,
          startTime: input.startTime,
          endTime: input.endTime,
          timezone: input.timezone || 'UTC',
          isAllDay: input.isAllDay,
          venue: input.venue,
          venueAr: input.venueAr,
          room: input.room,
          address: input.address,
          mapsLink: input.mapsLink,
          audience: input.audience,
          requireRsvp: input.requireRsvp,
          rsvpDeadline: input.rsvpDeadline,
          maxAttendees: input.maxAttendees,
          allowWaitlist: input.allowWaitlist,
          allowComments: input.allowComments,
          requireCommentModeration: input.requireCommentModeration,
          allowReactions: input.allowReactions,
          allowPhotos: input.allowPhotos,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          createdBy: input.createdBy,
        },
        tx,
      );
      await this.countersService.incrementCounters(
        input.schoolId,
        'events',
        {
          total: 1,
          [String(initialStatus).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );
      return createdEvent;
    });

    this.logger.log(`Event created: ${event.id}`);
    return event;
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  /**
   * Update an event
   *
   * @param id - Event UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param input - Update data
   * @returns Updated event
   */
  async update(id: string, schoolId: string, input: UpdateEventInput): Promise<Events> {
    this.logger.log(`Updating event: ${id}`);

    // Validate update is allowed
    await this.validationService.validateUpdate(id, schoolId, {
      startTime: input.startTime,
      endTime: input.endTime,
    });

    // Validate RSVP deadline if provided
    if (input.rsvpDeadline && input.startTime) {
      this.validationService.validateRsvpDeadline(input.rsvpDeadline, input.startTime);
    }

    const event = await this.repository.update(id, {
      title: input.title,
      titleAr: input.titleAr,
      description: input.description,
      descriptionAr: input.descriptionAr,
      summary: input.summary,
      eventType: input.eventType,
      priority: input.priority,
      startTime: input.startTime,
      endTime: input.endTime,
      timezone: input.timezone,
      isAllDay: input.isAllDay,
      venue: input.venue,
      venueAr: input.venueAr,
      room: input.room,
      address: input.address,
      mapsLink: input.mapsLink,
      audience: input.audience,
      requireRsvp: input.requireRsvp,
      rsvpDeadline: input.rsvpDeadline,
      maxAttendees: input.maxAttendees,
      allowWaitlist: input.allowWaitlist,
      allowComments: input.allowComments,
      requireCommentModeration: input.requireCommentModeration,
      allowReactions: input.allowReactions,
      allowPhotos: input.allowPhotos,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
    });

    this.logger.log(`Event updated: ${id}`);
    return event;
  }

  // =========================================================================
  // DELETE & RESTORE
  // =========================================================================

  /**
   * Soft delete an event
   *
   * @param id - Event UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param deletedBy - User performing the deletion
   * @returns Deleted event
   */
  async delete(id: string, schoolId: string, deletedBy: string): Promise<Events> {
    this.logger.log(`Deleting event: ${id}`);

    // Validate event exists
    const event = await this.validationService.validateExists(id, schoolId);

    // Validate can delete
    await this.validationService.validateCanDelete(event);

    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      const deletedEvent = await this.repository.softDelete(id, deletedBy, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'events',
        {
          deleted: 1,
          [String(event.eventStatus).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );
      return deletedEvent;
    });

    this.logger.log(`Event soft deleted: ${id}`);
    return result;
  }

  /**
   * Restore a soft-deleted event
   *
   * @param id - Event UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @returns Restored event
   */
  async restore(id: string, schoolId: string): Promise<Events> {
    this.logger.log(`Restoring event: ${id}`);

    // Validate can restore
    const event = await this.validationService.validateCanRestore(id);

    // Validate school ownership
    if (event.schoolId !== schoolId) {
      throw new ForbiddenException('Event does not belong to this school');
    }

    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      const restoredEvent = await this.repository.restore(id, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'events',
        {
          deleted: -1,
          [String(restoredEvent.eventStatus).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );
      return restoredEvent;
    });

    this.logger.log(`Event restored: ${id}`);
    return result;
  }

  /**
   * Hard delete an event (permanent)
   *
   * @param id - Event UUID
   * @param schoolId - School UUID for multi-tenant validation
   */
  async hardDelete(id: string, schoolId: string): Promise<void> {
    this.logger.warn(`Hard deleting event: ${id}`);

    // Validate event exists (include deleted)
    const event = await this.prisma.events.findUnique({
      where: { id },
    });

    if (!event || event.schoolId !== schoolId) {
      throw new NotFoundException('Event not found');
    }

    // Delete all related data in transaction
    await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      // Delete comments
      await tx.eventComments.deleteMany({
        where: { eventId: id },
      });

      // Delete reactions
      await tx.eventReactions.deleteMany({
        where: { eventId: id },
      });

      // Delete RSVPs
      await tx.eventRsvps.deleteMany({
        where: { eventId: id },
      });

      // Delete attendees
      await tx.eventAttendees.deleteMany({
        where: { eventId: id },
      });

      // Delete photos
      await tx.eventPhotos.deleteMany({
        where: { eventId: id },
      });

      // Finally delete event
      await this.repository.hardDelete(id, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'events',
        {
          total: -1,
          deleted: event.isDeleted ? -1 : 0,
          [String(event.eventStatus).toLowerCase()]: event.isDeleted ? 0 : -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.warn(`Event permanently deleted: ${id}`);
  }

  // =========================================================================
  // STATUS MANAGEMENT
  // =========================================================================

  /**
   * Confirm an event (make it official/scheduled)
   *
   * **Transition**: Draft/Postponed → Confirmed
   *
   * @param id - Event UUID
   * @param schoolId - School UUID
   * @param confirmedBy - User confirming the event
   * @returns Updated event
   */
  async confirm(id: string, schoolId: string, confirmedBy: string): Promise<Events> {
    this.logger.log(`Confirming event: ${id}`);

    const event = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanConfirm(event);

    const result = await this.repository.update(id, {
      eventStatus: EventStatus.Confirmed,
      confirmedBy,
      confirmedAt: new Date(),
    });
    await this.countersService.transitionStatus(
      schoolId,
      'events',
      String(event.eventStatus),
      String(EventStatus.Confirmed),
    );

    this.logger.log(`Event confirmed: ${id}`);

    // Send notification (async, non-blocking)
    this.sendEventNotification(result).catch((err) =>
      this.logger.error(`Failed to send event notification: ${err.message}`, 'confirm'),
    );

    return result;
  }

  /**
   * Send notification when event is confirmed/published
   */
  private async sendEventNotification(event: Events): Promise<void> {
    const audience = event.audience as any;
    const targetType = audience?.targetType || 'school';

    await this.notificationEvents.onEventCreated({
      eventId: event.id,
      title: event.title,
      eventDate: event.startTime,
      schoolId: event.schoolId,
      targetType: targetType as 'school' | 'class' | 'grade',
      targetIds: audience?.targetIds,
    });
  }

  /**
   * Cancel an event
   *
   * **Transition**: Draft/Confirmed/Postponed → Cancelled
   *
   * @param id - Event UUID
   * @param schoolId - School UUID
   * @param cancelledBy - User cancelling the event
   * @param reason - Cancellation reason
   * @returns Updated event
   */
  async cancel(
    id: string,
    schoolId: string,
    cancelledBy: string,
    reason?: string,
  ): Promise<Events> {
    this.logger.log(`Cancelling event: ${id}`);

    const event = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanCancel(event, reason);

    const result = await this.repository.update(id, {
      eventStatus: EventStatus.Cancelled,
      cancelledBy,
      cancelledAt: new Date(),
      cancellationReason: reason,
    });
    await this.countersService.transitionStatus(
      schoolId,
      'events',
      String(event.eventStatus),
      String(EventStatus.Cancelled),
    );

    this.logger.log(`Event cancelled: ${id}`);
    return result;
  }

  /**
   * Mark event as completed
   *
   * **Transition**: Confirmed → Completed
   *
   * @param id - Event UUID
   * @param schoolId - School UUID
   * @returns Updated event
   */
  async complete(id: string, schoolId: string): Promise<Events> {
    this.logger.log(`Completing event: ${id}`);

    const event = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanComplete(event);

    const result = await this.repository.updateStatus(id, EventStatus.Completed);
    await this.countersService.transitionStatus(
      schoolId,
      'events',
      String(event.eventStatus),
      String(EventStatus.Completed),
    );

    this.logger.log(`Event completed: ${id}`);
    return result;
  }

  /**
   * Postpone an event
   *
   * **Transition**: Confirmed → Postponed
   *
   * @param id - Event UUID
   * @param schoolId - School UUID
   * @param newStartTime - Optional new start time
   * @param newEndTime - Optional new end time
   * @returns Updated event
   */
  async postpone(
    id: string,
    schoolId: string,
    newStartTime?: Date,
    newEndTime?: Date,
  ): Promise<Events> {
    this.logger.log(`Postponing event: ${id}`);

    const event = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanPostpone(event, newStartTime, newEndTime);

    const updateData: UpdateEventData = {
      eventStatus: EventStatus.Postponed,
    };

    if (newStartTime) updateData.startTime = newStartTime;
    if (newEndTime) updateData.endTime = newEndTime;

    const result = await this.repository.update(id, updateData);
    await this.countersService.transitionStatus(
      schoolId,
      'events',
      String(event.eventStatus),
      String(EventStatus.Postponed),
    );

    this.logger.log(`Event postponed: ${id}`);
    return result;
  }

  /**
   * Reschedule a postponed event
   *
   * @param id - Event UUID
   * @param schoolId - School UUID
   * @param newStartTime - New start time
   * @param newEndTime - New end time
   * @param confirmedBy - User confirming the reschedule
   * @returns Updated event
   */
  async reschedule(
    id: string,
    schoolId: string,
    newStartTime: Date,
    newEndTime: Date,
    confirmedBy: string,
  ): Promise<Events> {
    this.logger.log(`Rescheduling event: ${id}`);

    const event = await this.validationService.validateExists(id, schoolId);

    if (event.eventStatus !== EventStatus.Postponed) {
      throw new BadRequestException(
        `Cannot reschedule event. Current status: ${event.eventStatus}. ` +
          `Only Postponed events can be rescheduled.`,
      );
    }

    // Validate new dates
    this.validationService.validateEventDates(newStartTime, newEndTime, true);

    const result = await this.repository.update(id, {
      eventStatus: EventStatus.Confirmed,
      startTime: newStartTime,
      endTime: newEndTime,
      confirmedBy,
      confirmedAt: new Date(),
    });
    await this.countersService.transitionStatus(
      schoolId,
      'events',
      String(event.eventStatus),
      String(EventStatus.Confirmed),
    );

    this.logger.log(`Event rescheduled: ${id}`);
    return result;
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk confirm events
   *
   * @param ids - Array of event UUIDs
   * @param schoolId - School UUID
   * @param confirmedBy - User confirming the events
   * @returns Results for each event
   */
  async bulkConfirm(
    ids: string[],
    schoolId: string,
    confirmedBy: string,
  ): Promise<{
    successful: Events[];
    failed: Array<{ id: string; error: string }>;
  }> {
    this.logger.log(`Bulk confirming ${ids.length} events`);

    const successful: Events[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const event = await this.confirm(id, schoolId, confirmedBy);
        successful.push(event);
      } catch (error: any) {
        failed.push({ id, error: error.message });
      }
    }

    return { successful, failed };
  }

  /**
   * Bulk cancel events
   *
   * @param ids - Array of event UUIDs
   * @param schoolId - School UUID
   * @param cancelledBy - User cancelling the events
   * @param reason - Cancellation reason
   * @returns Results for each event
   */
  async bulkCancel(
    ids: string[],
    schoolId: string,
    cancelledBy: string,
    reason: string,
  ): Promise<{
    successful: Events[];
    failed: Array<{ id: string; error: string }>;
  }> {
    this.logger.log(`Bulk cancelling ${ids.length} events`);

    const successful: Events[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const event = await this.cancel(id, schoolId, cancelledBy, reason);
        successful.push(event);
      } catch (error: any) {
        failed.push({ id, error: error.message });
      }
    }

    return { successful, failed };
  }
}
