import { Injectable } from '@nestjs/common';
import { CalendarEventType } from '@prisma/client';
import { AcademicCalendarRepository } from '../repositories/academic-calendar.repository';
import { AcademicCalendarValidationService } from './academic-calendar-validation.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { CreateAcademicCalendarDto, UpdateAcademicCalendarDto } from '../dto';
import { AcademicCalendarEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class AcademicCalendarService {
  constructor(
    private readonly repository: AcademicCalendarRepository,
    private readonly validationService: AcademicCalendarValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(AcademicCalendarService.name);
  }

  /**
   * Create a new academic calendar event
   */
  async create(
    createDto: CreateAcademicCalendarDto,
    currentUser: { schoolId: string },
  ): Promise<AcademicCalendarEntity> {
    this.logger.log(`Creating academic calendar event: ${createDto.title}`, 'create');

    // Validate input
    const { startDate, endDate } = await this.validationService.validateCreateInput(
      currentUser.schoolId,
      createDto.academicYearId,
      createDto.eventType,
      createDto.startDate,
      createDto.endDate,
    );

    // Create the event
    const event = await this.repository.create({
      schoolId: currentUser.schoolId,
      academicYearId: createDto.academicYearId,
      eventType: createDto.eventType,
      title: createDto.title,
      titleAr: createDto.titleAr,
      description: createDto.description,
      startDate,
      endDate: createDto.endDate ? endDate : null,
      isRecurring: createDto.isRecurring || false,
      recurringRule: createDto.recurringRule,
      color: createDto.color,
    });
    await this.countersService.incrementCounters(
      currentUser.schoolId,
      'academic-calendar',
      {
        total: 1,
        [String(event.eventType).toLowerCase()]: 1,
      },
      'list',
    );

    this.logger.log(`Academic calendar event created: ${event.id}`, 'create');

    return this.mapToEntity(event);
  }

  /**
   * Update an academic calendar event
   */
  async update(
    id: string,
    updateDto: UpdateAcademicCalendarDto,
    currentUser: { schoolId: string },
  ): Promise<AcademicCalendarEntity> {
    this.logger.log(`Updating academic calendar event: ${id}`, 'update');

    // Get existing event
    const existingEvent = await this.validationService.getExistingEventForUpdate(
      id,
      currentUser.schoolId,
    );

    // Validate and get dates
    const { startDate, endDate } = this.validationService.validateUpdateDates(
      existingEvent.startDate,
      existingEvent.endDate,
      updateDto.startDate,
      updateDto.endDate,
    );

    // Check for overlapping events if dates or type changed
    if (updateDto.startDate || updateDto.endDate || updateDto.eventType) {
      const eventType = (updateDto.eventType || existingEvent.eventType) as CalendarEventType;
      await this.validationService.validateNoOverlap(
        currentUser.schoolId,
        eventType,
        startDate,
        endDate || startDate,
        id,
      );
    }

    // Update the event
    const updatedEvent = await this.repository.update(id, {
      academicYearId: updateDto.academicYearId,
      eventType: updateDto.eventType,
      title: updateDto.title,
      titleAr: updateDto.titleAr,
      description: updateDto.description,
      startDate,
      endDate,
      isRecurring: updateDto.isRecurring,
      recurringRule: updateDto.recurringRule,
      color: updateDto.color,
    });

    this.logger.log(`Academic calendar event updated: ${id}`, 'update');

    return this.mapToEntity(updatedEvent);
  }

  /**
   * Delete an academic calendar event (hard delete)
   */
  async remove(id: string, currentUser: { schoolId: string }): Promise<void> {
    this.logger.log(`Deleting academic calendar event: ${id}`, 'remove');

    // Validate event exists
    await this.validationService.validateEventExists(id, currentUser.schoolId);
    const existingEvent = await this.repository.findById(id, currentUser.schoolId);

    // Delete the event
    await this.repository.delete(id);
    if (existingEvent) {
      await this.countersService.incrementCounters(
        currentUser.schoolId,
        'academic-calendar',
        {
          total: -1,
          [String(existingEvent.eventType).toLowerCase()]: -1,
        },
        'list',
      );
    }

    this.logger.log(`Academic calendar event deleted: ${id}`, 'remove');
  }

  /**
   * Map database entity to response entity
   */
  private mapToEntity(event: any): AcademicCalendarEntity {
    return new AcademicCalendarEntity({
      id: event.id,
      schoolId: event.schoolId,
      academicYearId: event.academicYearId,
      eventType: event.eventType,
      title: event.title,
      titleAr: event.titleAr,
      description: event.description,
      startDate: event.startDate,
      endDate: event.endDate,
      isRecurring: event.isRecurring,
      recurringRule: event.recurringRule,
      color: event.color,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
      academicYearName: event.academicYear?.name,
      academicYearNameAr: event.academicYear?.nameAr,
    });
  }
}
