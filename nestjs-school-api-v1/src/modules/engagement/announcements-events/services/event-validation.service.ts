import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { EventRepository } from '../repositories/event.repository';
import { EventRsvpRepository } from '../repositories/interaction.repository';
import { EventStatus, RsvpStatus, NotificationPriority } from '@prisma/client';

/**
 * ============================================================================
 * EVENT VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business Rules & Validation Logic ONLY
 *
 * **Purpose**:
 * - Validate existence of related entities (Event, School, User)
 * - Enforce event status transitions (Draft → Confirmed → Completed)
 * - Validate RSVP rules (capacity, deadline, waitlist)
 * - Validate date/time constraints
 * - Centralize validation logic for reuse
 *
 * **Event Statuses**:
 * - Draft: Initial state, can be edited freely
 * - Confirmed: Event is scheduled and RSVPs are open
 * - Cancelled: Event was cancelled
 * - Completed: Event has finished
 * - Postponed: Event delayed to a new date
 *
 * **Design Pattern**: Validation Service Pattern
 * - Throws exceptions on validation failure
 * - Returns validated entity on success
 * - No database mutations (read-only)
 *
 * ============================================================================
 */

@Injectable()
export class EventValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: EventRepository,
    private readonly rsvpRepository: EventRsvpRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(EventValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate event exists and return it
   *
   * @param id - Event UUID
   * @param schoolId - Optional school ID for multi-tenant validation
   * @returns Event entity
   * @throws NotFoundException if event not found
   */
  async validateExists(id: string, schoolId?: string) {
    this.logger.debug(`Validating event exists: ${id}`);

    const event = await this.repository.findById(id, schoolId);

    if (!event) {
      this.logger.error(`Event not found: ${id}`);
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return event;
  }

  /**
   * Validate school exists
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school not found
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true },
    });

    if (!school) {
      this.logger.error(`School not found: ${schoolId}`);
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate user exists
   *
   * @param userId - User UUID
   * @throws NotFoundException if user not found
   */
  async validateUserExists(userId: string): Promise<void> {
    this.logger.debug(`Validating user exists: ${userId}`);

    if (!userId) {
      throw new BadRequestException('Authenticated user context is missing user id');
    }

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      this.logger.error(`User not found: ${userId}`);
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
  }

  /**
   * Validate multiple events exist
   *
   * @param ids - Array of event UUIDs
   * @param schoolId - School ID for multi-tenant validation
   * @returns Array of valid event IDs
   * @throws NotFoundException if any ID is invalid
   */
  async validateMultipleExist(ids: string[], schoolId: string): Promise<string[]> {
    this.logger.debug(`Validating ${ids.length} events exist`);

    const events = await this.prisma.events.findMany({
      where: {
        id: { in: ids },
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    const foundIds = events.map((e) => e.id);
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      this.logger.error(`Events not found: ${missingIds.join(', ')}`);
      throw new NotFoundException(
        `The following event IDs were not found: ${missingIds.join(', ')}`,
      );
    }

    return foundIds;
  }

  // =========================================================================
  // STATUS VALIDATION
  // =========================================================================

  /**
   * Valid status transitions matrix
   *
   * **Workflow Flow**:
   * - Draft → Confirmed (schedule event)
   * - Draft → Cancelled (cancel before scheduling)
   * - Confirmed → Cancelled (cancel event)
   * - Confirmed → Completed (event finished)
   * - Confirmed → Postponed (delay event)
   * - Postponed → Confirmed (reschedule)
   * - Postponed → Cancelled (cancel delayed event)
   * - Completed/Cancelled are terminal
   */
  private readonly VALID_STATUS_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
    [EventStatus.Draft]: [EventStatus.Confirmed, EventStatus.Cancelled],
    [EventStatus.Confirmed]: [EventStatus.Cancelled, EventStatus.Completed, EventStatus.Postponed],
    [EventStatus.Postponed]: [
      EventStatus.Confirmed, // Reschedule
      EventStatus.Cancelled,
    ],
    [EventStatus.Completed]: [], // Terminal state
    [EventStatus.Cancelled]: [], // Terminal state
  };

  /**
   * Validate status transition is allowed
   *
   * @param currentStatus - Current event status
   * @param newStatus - Desired new status
   * @throws BadRequestException if transition invalid
   */
  validateStatusTransition(currentStatus: EventStatus, newStatus: EventStatus): void {
    this.logger.debug(`Validating status transition: ${currentStatus} → ${newStatus}`);

    // Same status is allowed (idempotent)
    if (currentStatus === newStatus) {
      return;
    }

    const allowedTransitions = this.VALID_STATUS_TRANSITIONS[currentStatus];

    if (!allowedTransitions.includes(newStatus)) {
      this.logger.error(`Invalid status transition: ${currentStatus} → ${newStatus}`);
      throw new BadRequestException(
        `Cannot change event status from "${currentStatus}" to "${newStatus}". ` +
          `Allowed transitions: ${allowedTransitions.join(', ') || 'None (terminal state)'}`,
      );
    }
  }

  // =========================================================================
  // DATE/TIME VALIDATION
  // =========================================================================

  /**
   * Validate event dates
   *
   * **Business Rules**:
   * - Start time must be before end time
   * - For new events, start time should be in the future
   *
   * @param startTime - Event start time
   * @param endTime - Event end time
   * @param isNew - Whether this is a new event (stricter validation)
   * @throws BadRequestException if dates invalid
   */
  validateEventDates(startTime: Date, endTime: Date, isNew = true): void {
    this.logger.debug(`Validating event dates: ${startTime} to ${endTime}`);

    if (startTime >= endTime) {
      throw new BadRequestException('Event start time must be before end time.');
    }

    if (isNew) {
      const now = new Date();
      // Allow some buffer (events can start within the hour)
      const buffer = new Date(now.getTime() - 60 * 60 * 1000);

      if (startTime < buffer) {
        throw new BadRequestException('Event start time must be in the future.');
      }
    }
  }

  /**
   * Validate RSVP deadline
   *
   * **Business Rules**:
   * - RSVP deadline must be before event start time
   * - RSVP deadline must be in the future (for new events)
   *
   * @param rsvpDeadline - RSVP deadline
   * @param eventStartTime - Event start time
   * @throws BadRequestException if deadline invalid
   */
  validateRsvpDeadline(rsvpDeadline: Date, eventStartTime: Date): void {
    this.logger.debug(`Validating RSVP deadline: ${rsvpDeadline}`);

    if (rsvpDeadline >= eventStartTime) {
      throw new BadRequestException('RSVP deadline must be before event start time.');
    }
  }

  // =========================================================================
  // RSVP VALIDATION
  // =========================================================================

  /**
   * Validate RSVP is allowed for event
   *
   * @param event - Event entity
   * @throws BadRequestException if RSVP not allowed
   */
  validateRsvpAllowed(event: any): void {
    this.logger.debug(`Validating RSVP allowed: ${event.id}`);

    if (!event.requireRsvp) {
      throw new BadRequestException('RSVP is not required for this event.');
    }

    if (event.eventStatus !== EventStatus.Confirmed) {
      throw new BadRequestException(
        `Cannot RSVP to event. Event status is "${event.eventStatus}". ` +
          `Only Confirmed events accept RSVPs.`,
      );
    }

    if (event.rsvpDeadline && new Date() > event.rsvpDeadline) {
      throw new BadRequestException('RSVP deadline has passed for this event.');
    }
  }

  /**
   * Validate RSVP capacity
   *
   * @param event - Event entity
   * @param userId - User attempting to RSVP
   * @returns { canAttend: boolean, waitlist: boolean }
   * @throws ConflictException if at capacity and no waitlist
   */
  async validateRsvpCapacity(
    event: any,
    userId: string,
  ): Promise<{ canAttend: boolean; waitlist: boolean }> {
    this.logger.debug(`Validating RSVP capacity: event=${event.id}, user=${userId}`);

    // Check if user already has RSVP
    const existingRsvp = await this.rsvpRepository.findByEventAndUser(
      event.schoolId,
      event.id,
      userId,
    );
    if (existingRsvp) {
      // Update existing RSVP is always allowed
      return { canAttend: true, waitlist: existingRsvp.rsvpStatus === RsvpStatus.Waitlist };
    }

    // No capacity limit
    if (!event.maxAttendees) {
      return { canAttend: true, waitlist: false };
    }

    // Check current attendee count
    const currentCount = event.currentAttendees || 0;

    if (currentCount < event.maxAttendees) {
      return { canAttend: true, waitlist: false };
    }

    // At capacity - check waitlist
    if (event.allowWaitlist) {
      return { canAttend: true, waitlist: true };
    }

    throw new ConflictException(
      `Event is at full capacity (${event.maxAttendees} attendees). ` + `Waitlist is not enabled.`,
    );
  }

  /**
   * Validate user can cancel their RSVP
   *
   * @param event - Event entity
   * @param userId - User attempting to cancel
   * @throws BadRequestException if cannot cancel
   */
  async validateCanCancelRsvp(event: any, userId: string): Promise<void> {
    this.logger.debug(`Validating can cancel RSVP: event=${event.id}, user=${userId}`);

    const rsvp = await this.rsvpRepository.findByEventAndUser(event.schoolId, event.id, userId);

    if (!rsvp) {
      throw new NotFoundException('You have not RSVPd to this event.');
    }

    if (event.eventStatus === EventStatus.Completed) {
      throw new BadRequestException('Cannot cancel RSVP for a completed event.');
    }
  }

  // =========================================================================
  // EDIT & DELETE VALIDATION
  // =========================================================================

  /**
   * Validate event can be edited
   *
   * **Business Rules**:
   * - Only Draft and Confirmed can be edited
   * - Completed/Cancelled cannot be modified
   *
   * @param event - Event entity
   * @throws BadRequestException if cannot edit
   */
  validateCanEdit(event: any): void {
    this.logger.debug(`Validating can edit: ${event.id}`);

    const editableStatuses = [EventStatus.Draft, EventStatus.Confirmed, EventStatus.Postponed];

    if (!editableStatuses.includes(event.eventStatus)) {
      throw new BadRequestException(
        `Cannot edit event. Current status: "${event.eventStatus}". ` +
          `Only Draft, Confirmed, or Postponed events can be edited.`,
      );
    }
  }

  /**
   * Validate event can be deleted
   *
   * **Business Rules**:
   * - Confirmed events with RSVPs should be cancelled first
   * - Completed events should not be deleted (historical data)
   *
   * @param event - Event entity
   * @throws BadRequestException if cannot delete
   */
  async validateCanDelete(event: any): Promise<void> {
    this.logger.debug(`Validating can delete: ${event.id}`);

    if (event.eventStatus === EventStatus.Completed) {
      throw new BadRequestException(
        'Cannot delete completed events. Historical data must be preserved.',
      );
    }

    if (event.eventStatus === EventStatus.Confirmed) {
      // Check if event has RSVPs
      const rsvpCount = await this.rsvpRepository.countByEvent(event.schoolId, event.id);
      if (rsvpCount > 0) {
        throw new BadRequestException(
          `Cannot delete event with ${rsvpCount} RSVP(s). ` +
            `Cancel the event first to notify attendees.`,
        );
      }
    }
  }

  /**
   * Validate event can be restored
   *
   * @param id - Event UUID
   * @returns Soft-deleted event entity
   * @throws NotFoundException if event not found
   * @throws BadRequestException if event is not deleted
   */
  async validateCanRestore(id: string) {
    this.logger.debug(`Validating can restore: ${id}`);

    const event = await this.prisma.events.findUnique({
      where: { id },
    });

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    if (!event.isDeleted) {
      throw new BadRequestException(`Event with ID ${id} is not deleted and cannot be restored`);
    }

    return event;
  }

  // =========================================================================
  // EVENT ACTION VALIDATION
  // =========================================================================

  /**
   * Validate event can be confirmed
   *
   * @param event - Event entity
   * @throws BadRequestException if cannot confirm
   */
  validateCanConfirm(event: any): void {
    this.logger.debug(`Validating can confirm: ${event.id}`);

    const validStatuses = [EventStatus.Draft, EventStatus.Postponed];

    if (!validStatuses.includes(event.eventStatus)) {
      throw new BadRequestException(
        `Cannot confirm event. Current status: "${event.eventStatus}". ` +
          `Only Draft or Postponed events can be confirmed.`,
      );
    }

    // Validate required fields
    if (!event.title || !event.startTime || !event.endTime) {
      throw new BadRequestException(
        'Cannot confirm event. Title, start time, and end time are required.',
      );
    }

    // Validate dates are in future
    if (new Date(event.startTime) < new Date()) {
      throw new BadRequestException('Cannot confirm event. Start time must be in the future.');
    }
  }

  /**
   * Validate event can be cancelled
   *
   * @param event - Event entity
   * @param reason - Cancellation reason (required)
   * @throws BadRequestException if cannot cancel
   */
  validateCanCancel(event: any, reason?: string): void {
    this.logger.debug(`Validating can cancel: ${event.id}`);

    const validStatuses = [EventStatus.Draft, EventStatus.Confirmed, EventStatus.Postponed];

    if (!validStatuses.includes(event.eventStatus)) {
      throw new BadRequestException(`Cannot cancel event. Current status: "${event.eventStatus}".`);
    }

    if (event.eventStatus === EventStatus.Confirmed && (!reason || reason.trim().length === 0)) {
      throw new BadRequestException('Cancellation reason is required for confirmed events.');
    }
  }

  /**
   * Validate event can be marked complete
   *
   * @param event - Event entity
   * @throws BadRequestException if cannot complete
   */
  validateCanComplete(event: any): void {
    this.logger.debug(`Validating can complete: ${event.id}`);

    if (event.eventStatus !== EventStatus.Confirmed) {
      throw new BadRequestException(
        `Cannot mark event as complete. Current status: "${event.eventStatus}". ` +
          `Only Confirmed events can be completed.`,
      );
    }

    // Event should have ended
    if (new Date() < new Date(event.endTime)) {
      throw new BadRequestException('Cannot mark event as complete before its end time.');
    }
  }

  /**
   * Validate event can be postponed
   *
   * @param event - Event entity
   * @param newStartTime - New start time
   * @param newEndTime - New end time
   * @throws BadRequestException if cannot postpone
   */
  validateCanPostpone(event: any, newStartTime?: Date, newEndTime?: Date): void {
    this.logger.debug(`Validating can postpone: ${event.id}`);

    if (event.eventStatus !== EventStatus.Confirmed) {
      throw new BadRequestException(
        `Cannot postpone event. Current status: "${event.eventStatus}". ` +
          `Only Confirmed events can be postponed.`,
      );
    }

    // If new dates provided, validate them
    if (newStartTime && newEndTime) {
      this.validateEventDates(newStartTime, newEndTime, true);
    }
  }

  // =========================================================================
  // PHOTO VALIDATION
  // =========================================================================

  /**
   * Validate photos are allowed for event
   *
   * @param event - Event entity
   * @throws BadRequestException if photos not allowed
   */
  validatePhotosAllowed(event: any): void {
    if (!event.allowPhotos) {
      throw new BadRequestException('Photos are disabled for this event.');
    }
  }

  // =========================================================================
  // INTERACTION VALIDATION
  // =========================================================================

  /**
   * Validate comments are allowed on event
   *
   * @param event - Event entity
   * @throws BadRequestException if comments not allowed
   */
  validateCommentsAllowed(event: any): void {
    if (!event.allowComments) {
      throw new BadRequestException('Comments are disabled for this event.');
    }
  }

  /**
   * Validate reactions are allowed on event
   *
   * @param event - Event entity
   * @throws BadRequestException if reactions not allowed
   */
  validateReactionsAllowed(event: any): void {
    if (!event.allowReactions) {
      throw new BadRequestException('Reactions are disabled for this event.');
    }
  }

  // =========================================================================
  // COMBINED VALIDATION (For Create/Update)
  // =========================================================================

  /**
   * Validate all requirements for creating an event
   *
   * @param schoolId - School UUID
   * @param createdBy - Creator user UUID
   * @param startTime - Event start time
   * @param endTime - Event end time
   */
  async validateCreate(
    schoolId: string,
    createdBy: string,
    startTime: Date,
    endTime: Date,
  ): Promise<void> {
    this.logger.debug(`Validating event creation: school=${schoolId}, creator=${createdBy}`);

    await Promise.all([this.validateSchoolExists(schoolId), this.validateUserExists(createdBy)]);

    this.validateEventDates(startTime, endTime, true);

    this.logger.debug('Event creation validation passed');
  }

  /**
   * Validate all requirements for updating an event
   *
   * @param id - Event UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param updates - Fields being updated
   * @returns Event entity
   */
  async validateUpdate(
    id: string,
    schoolId: string,
    updates?: { startTime?: Date; endTime?: Date },
  ) {
    this.logger.debug(`Validating event update: ${id}`);

    const event = await this.validateExists(id, schoolId);
    this.validateCanEdit(event);

    // Validate new dates if provided
    if (updates?.startTime && updates?.endTime) {
      this.validateEventDates(updates.startTime, updates.endTime, false);
    } else if (updates?.startTime) {
      this.validateEventDates(updates.startTime, new Date(event.endTime), false);
    } else if (updates?.endTime) {
      this.validateEventDates(new Date(event.startTime), updates.endTime, false);
    }

    this.logger.debug('Event update validation passed');
    return event;
  }
}
