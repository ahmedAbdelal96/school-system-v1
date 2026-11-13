import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { CalendarEventType } from '@prisma/client';
import { AcademicCalendarRepository } from '../repositories/academic-calendar.repository';
import { AppLoggerService } from '../../../../logger/logger.service';
import { CalendarEventType as CalendarEventTypeEnum } from '../../../../shared/constants/calendar-event-type.enum';

@Injectable()
export class AcademicCalendarValidationService {
  constructor(
    private readonly repository: AcademicCalendarRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AcademicCalendarValidationService.name);
  }

  /**
   * Validate that an event exists and belongs to the school
   */
  async validateEventExists(id: string, schoolId: string): Promise<void> {
    const event = await this.repository.findById(id, schoolId);
    if (!event) {
      this.logger.warn(`Event not found: ${id}`, 'validateEventExists');
      throw new NotFoundException('Academic calendar event not found');
    }
  }

  /**
   * Validate academic year exists and belongs to the school
   */
  async validateAcademicYear(academicYearId: string, schoolId: string): Promise<void> {
    const exists = await this.repository.academicYearExists(academicYearId, schoolId);
    if (!exists) {
      this.logger.warn(`Academic year not found: ${academicYearId}`, 'validateAcademicYear');
      throw new NotFoundException('Academic year not found or does not belong to your school');
    }
  }

  /**
   * Validate date range (end date must be >= start date)
   */
  validateDateRange(startDate: Date, endDate: Date | null): void {
    if (endDate && endDate < startDate) {
      throw new BadRequestException('End date cannot be before start date');
    }
  }

  /**
   * Validate no overlapping events for same type (except holidays)
   */
  async validateNoOverlap(
    schoolId: string,
    eventType: CalendarEventType,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ): Promise<void> {
    // Holidays can overlap
    if (eventType === CalendarEventTypeEnum.Holiday) {
      return;
    }

    const overlappingEvent = await this.repository.findOverlappingEvent(
      schoolId,
      eventType,
      startDate,
      endDate,
      excludeId,
    );

    if (overlappingEvent) {
      this.logger.warn(
        `Event overlaps with existing event: ${overlappingEvent.title}`,
        'validateNoOverlap',
      );
      throw new ConflictException(`Event overlaps with existing event "${overlappingEvent.title}"`);
    }
  }

  /**
   * Parse and validate date string to Date object
   */
  parseDate(dateString: string): Date {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      throw new BadRequestException(`Invalid date format: ${dateString}`);
    }
    return date;
  }

  /**
   * Validate dates for update operation
   * Returns the validated start and end dates
   */
  validateUpdateDates(
    existingStartDate: Date,
    existingEndDate: Date | null,
    newStartDate?: string,
    newEndDate?: string,
  ): { startDate: Date; endDate: Date | null } {
    let startDate = existingStartDate;
    let endDate = existingEndDate;

    if (newStartDate) {
      startDate = this.parseDate(newStartDate);
    }

    if (newEndDate) {
      endDate = this.parseDate(newEndDate);
    } else if (newStartDate && !existingEndDate) {
      endDate = startDate;
    }

    this.validateDateRange(startDate, endDate);

    return { startDate, endDate };
  }

  /**
   * Validate create input
   */
  async validateCreateInput(
    schoolId: string,
    academicYearId: string | undefined,
    eventType: CalendarEventType,
    startDateStr: string,
    endDateStr?: string,
  ): Promise<{ startDate: Date; endDate: Date }> {
    // Validate academic year if provided
    if (academicYearId) {
      await this.validateAcademicYear(academicYearId, schoolId);
    }

    // Parse dates
    const startDate = this.parseDate(startDateStr);
    const endDate = endDateStr ? this.parseDate(endDateStr) : startDate;

    // Validate date range
    this.validateDateRange(startDate, endDate);

    // Validate no overlap
    await this.validateNoOverlap(schoolId, eventType, startDate, endDate);

    return { startDate, endDate };
  }

  /**
   * Get existing event for update validation
   */
  async getExistingEventForUpdate(
    id: string,
    schoolId: string,
  ): Promise<{
    id: string;
    startDate: Date;
    endDate: Date | null;
    eventType: CalendarEventType;
  }> {
    const event = await this.repository.findById(id, schoolId);
    if (!event) {
      throw new NotFoundException('Academic calendar event not found');
    }
    return {
      id: event.id,
      startDate: event.startDate,
      endDate: event.endDate,
      eventType: event.eventType,
    };
  }
}
