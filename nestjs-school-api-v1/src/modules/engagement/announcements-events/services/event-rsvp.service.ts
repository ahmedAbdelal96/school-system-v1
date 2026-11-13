import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { EventRepository, PrismaTransaction } from '../repositories/event.repository';
import {
  EventRsvpRepository,
  EventAttendeeRepository,
} from '../repositories/interaction.repository';
import { EventValidationService } from './event-validation.service';
import { RsvpStatus, EventRsvps, EventAttendees } from '@prisma/client';

/**
 * ============================================================================
 * EVENT RSVP SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: RSVP & Attendance Management
 *
 * **Purpose**:
 * - Handle RSVP submissions (Going, Maybe, Not Going)
 * - Manage waitlist
 * - Track actual attendance (check-in)
 * - Promote from waitlist when spots open
 *
 * ============================================================================
 */

export interface RsvpInput {
  eventId: string;
  userId: string;
  status: RsvpStatus;
  note?: string;
  guestCount?: number;
}

@Injectable()
export class EventRsvpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventRepository: EventRepository,
    private readonly rsvpRepository: EventRsvpRepository,
    private readonly attendeeRepository: EventAttendeeRepository,
    private readonly validationService: EventValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(EventRsvpService.name);
  }

  // =========================================================================
  // RSVP OPERATIONS
  // =========================================================================

  /**
   * Submit or update RSVP
   */
  async submitRsvp(input: RsvpInput): Promise<EventRsvps> {
    this.logger.log(
      `RSVP submission: event=${input.eventId}, user=${input.userId}, status=${input.status}`,
    );

    // Get event and validate
    const event = await this.validationService.validateExists(input.eventId);
    this.validationService.validateRsvpAllowed(event);

    // Check capacity
    const { canAttend, waitlist } = await this.validationService.validateRsvpCapacity(
      event,
      input.userId,
    );

    // Determine final status
    let finalStatus = input.status;
    if (input.status === RsvpStatus.Going && waitlist) {
      finalStatus = RsvpStatus.Waitlist;
      this.logger.log(`User ${input.userId} placed on waitlist for event ${input.eventId}`);
    }

    // Check if user already has RSVP
    const existingRsvp = await this.rsvpRepository.findByEventAndUser(
      event.schoolId,
      input.eventId,
      input.userId,
    );

    let result: EventRsvps;

    if (existingRsvp) {
      // Update existing RSVP
      const wasGoing = existingRsvp.rsvpStatus === RsvpStatus.Going;
      const nowGoing = finalStatus === RsvpStatus.Going;

      result = await this.rsvpRepository.update(existingRsvp.id, {
        rsvpStatus: finalStatus,
        note: input.note,
        guestCount: input.guestCount,
      });

      // Update attendee count if status changed
      if (wasGoing && !nowGoing) {
        await this.eventRepository.decrementAttendeeCount(input.eventId);
        // Try to promote from waitlist
        await this.promoteFromWaitlist(input.eventId);
      } else if (!wasGoing && nowGoing) {
        await this.eventRepository.incrementAttendeeCount(input.eventId);
      }
    } else {
      // Create new RSVP
      result = await this.rsvpRepository.create({
        schoolId: event.schoolId,
        eventId: input.eventId,
        userId: input.userId,
        rsvpStatus: finalStatus,
        note: input.note,
        guestCount: input.guestCount,
      });

      // Update attendee count if Going
      if (finalStatus === RsvpStatus.Going) {
        await this.eventRepository.incrementAttendeeCount(input.eventId);
      }
    }

    this.logger.log(`RSVP saved: ${result.id} with status ${finalStatus}`);
    return result;
  }

  /**
   * Cancel RSVP
   */
  async cancelRsvp(eventId: string, userId: string): Promise<void> {
    this.logger.log(`Cancelling RSVP: event=${eventId}, user=${userId}`);

    const event = await this.validationService.validateExists(eventId);
    await this.validationService.validateCanCancelRsvp(event, userId);

    const rsvp = await this.rsvpRepository.findByEventAndUser(event.schoolId, eventId, userId);
    if (!rsvp) return;

    const wasGoing = rsvp.rsvpStatus === RsvpStatus.Going;

    await this.rsvpRepository.delete(rsvp.id);

    // Update count and promote if needed
    if (wasGoing) {
      await this.eventRepository.decrementAttendeeCount(eventId);
      await this.promoteFromWaitlist(eventId);
    }

    this.logger.log(`RSVP cancelled for user ${userId} on event ${eventId}`);
  }

  /**
   * Get user's RSVP for an event
   */
  async getUserRsvp(eventId: string, userId: string): Promise<EventRsvps | null> {
    const event = await this.validationService.validateExists(eventId);
    return this.rsvpRepository.findByEventAndUser(event.schoolId, eventId, userId);
  }

  /**
   * Promote next person from waitlist
   */
  private async promoteFromWaitlist(eventId: string): Promise<void> {
    const event = await this.eventRepository.findById(eventId);
    if (!event || !event.allowWaitlist) return;

    // Check if there's room
    const currentCount = event.currentAttendees || 0;
    if (event.maxAttendees && currentCount >= event.maxAttendees) return;

    // Get first person on waitlist
    const waitlistRsvps = await this.prisma.eventRsvps.findMany({
      where: {
        schoolId: event.schoolId,
        eventId,
        rsvpStatus: RsvpStatus.Waitlist,
      },
      orderBy: { respondedAt: 'asc' },
      take: 1,
    });

    if (waitlistRsvps.length > 0) {
      const promoted = waitlistRsvps[0];
      await this.rsvpRepository.update(promoted.id, {
        rsvpStatus: RsvpStatus.Going,
      });
      await this.eventRepository.incrementAttendeeCount(eventId);
      this.logger.log(`Promoted user ${promoted.userId} from waitlist for event ${eventId}`);
    }
  }

  // =========================================================================
  // ATTENDANCE (Check-in)
  // =========================================================================

  /**
   * Record attendee (manual or from RSVP)
   */
  async addAttendee(
    eventId: string,
    userId: string,
    addedBy: string,
    notes?: string,
  ): Promise<EventAttendees> {
    this.logger.log(`Adding attendee: event=${eventId}, user=${userId}`);

    // Check if already attendee
    const event = await this.validationService.validateExists(eventId);
    const existing = await this.attendeeRepository.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );
    if (existing) {
      return existing;
    }

    return this.attendeeRepository.create({
      schoolId: event.schoolId,
      eventId,
      userId,
      addedBy,
      notes,
    });
  }

  /**
   * Check-in attendee
   */
  async checkIn(eventId: string, userId: string, checkedInBy: string): Promise<EventAttendees> {
    this.logger.log(`Checking in: event=${eventId}, user=${userId}`);

    const event = await this.validationService.validateExists(eventId);
    let attendee = await this.attendeeRepository.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );

    if (!attendee) {
      // Auto-create attendee record on check-in
      attendee = await this.addAttendee(eventId, userId, checkedInBy);
    }

    return this.attendeeRepository.update(attendee.id, {
      checkedInAt: new Date(),
      checkedInBy,
    });
  }

  /**
   * Check-out attendee
   */
  async checkOut(eventId: string, userId: string): Promise<EventAttendees> {
    this.logger.log(`Checking out: event=${eventId}, user=${userId}`);

    const event = await this.validationService.validateExists(eventId);
    const attendee = await this.attendeeRepository.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );
    if (!attendee) {
      throw new NotFoundException('Attendee not found');
    }

    return this.attendeeRepository.update(attendee.id, {
      checkedOutAt: new Date(),
    });
  }

  /**
   * Remove attendee
   */
  async removeAttendee(eventId: string, userId: string): Promise<void> {
    const event = await this.validationService.validateExists(eventId);
    const attendee = await this.attendeeRepository.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );
    if (attendee) {
      await this.attendeeRepository.delete(attendee.id);
      this.logger.log(`Removed attendee ${userId} from event ${eventId}`);
    }
  }

  /**
   * Bulk check-in from RSVPs
   */
  async bulkCheckInFromRsvps(
    eventId: string,
    checkedInBy: string,
  ): Promise<{
    checkedIn: number;
    failed: number;
  }> {
    this.logger.log(`Bulk check-in from RSVPs: event=${eventId}`);

    const event = await this.validationService.validateExists(eventId);
    const rsvps = await this.prisma.eventRsvps.findMany({
      where: {
        schoolId: event.schoolId,
        eventId,
        rsvpStatus: RsvpStatus.Going,
      },
    });

    let checkedIn = 0;
    let failed = 0;

    for (const rsvp of rsvps) {
      try {
        await this.checkIn(eventId, rsvp.userId, checkedInBy);
        checkedIn++;
      } catch {
        failed++;
      }
    }

    return { checkedIn, failed };
  }
}
