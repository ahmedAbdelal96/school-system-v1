import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AcademicCalendarRepository } from '../repositories/academic-calendar.repository';
import { AcademicCalendarValidationService } from './academic-calendar-validation.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { QueryAcademicCalendarDto } from '../dto';
import {
  AcademicCalendarEntity,
  AcademicCalendarListResponse,
  CalendarStatsEntity,
  AttendanceConstraintsResponse,
  AttendanceImpactEntity,
} from '../entities';
import { CalendarEventType } from '../../../../shared/constants/calendar-event-type.enum';

@Injectable()
export class AcademicCalendarQueryService {
  private readonly CACHE_PREFIX = 'academic_calendar';
  private readonly LIST_CACHE_TTL = 300000; // 5 minutes
  private readonly ITEM_CACHE_TTL = 120000; // 2 minutes

  constructor(
    private readonly repository: AcademicCalendarRepository,
    private readonly validationService: AcademicCalendarValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(AcademicCalendarQueryService.name);
  }

  /**
   * Get all academic calendar events with filtering and pagination
   */
  async findAll(
    query: QueryAcademicCalendarDto,
    currentUser: { schoolId: string },
  ): Promise<AcademicCalendarListResponse> {
    this.logger.log('Fetching academic calendar events with filters', 'findAll');

    const {
      page = 1,
      limit = 10,
      academicYearId,
      eventType,
      dateFrom,
      dateTo,
      date,
      recurringOnly,
      sortBy = 'startDate',
      sortOrder = 'asc',
    } = query;

    const skip = (page - 1) * limit;
    const cacheKey = this.buildCacheKey('list', currentUser.schoolId, query);

    // Try cache
    const cached = await this.cacheManager.get<AcademicCalendarListResponse>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for event list', 'findAll');
      return cached;
    }

    const options = {
      schoolId: currentUser.schoolId,
      academicYearId,
      eventType,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      date: date ? new Date(date) : undefined,
      recurringOnly,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder } as Record<string, 'asc' | 'desc'>,
    };

    const [events, total] = await Promise.all([
      this.repository.findAll(options),
      this.repository.count(options),
    ]);

    const result: AcademicCalendarListResponse = {
      data: events.map((e) => this.mapToEntity(e)),
      total,
      page,
      limit,
    };

    await this.cacheManager.set(cacheKey, result, this.LIST_CACHE_TTL);

    return result;
  }

  /**
   * Get a single academic calendar event by ID
   */
  async findOne(id: string, currentUser: { schoolId: string }): Promise<AcademicCalendarEntity> {
    this.logger.log(`Fetching academic calendar event: ${id}`, 'findOne');

    const cacheKey = this.buildCacheKey('item', currentUser.schoolId, { id });

    // Try cache
    const cached = await this.cacheManager.get<AcademicCalendarEntity>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for event', 'findOne');
      return cached;
    }

    // Validate and get event
    await this.validationService.validateEventExists(id, currentUser.schoolId);
    const event = await this.repository.findById(id, currentUser.schoolId);

    const result = this.mapToEntity(event!);
    await this.cacheManager.set(cacheKey, result, this.ITEM_CACHE_TTL);

    return result;
  }

  /**
   * Get calendar statistics
   */
  async getStats(
    currentUser: { schoolId: string },
    academicYearId?: string,
  ): Promise<CalendarStatsEntity> {
    this.logger.log(`Fetching calendar statistics for school: ${currentUser.schoolId}`, 'getStats');

    const cacheKey = this.buildCacheKey('stats', currentUser.schoolId, { academicYearId });

    // Try cache
    const cached = await this.cacheManager.get<CalendarStatsEntity>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for stats', 'getStats');
      return cached;
    }

    // Get event counts by type
    const eventStats = await this.repository.getEventStatsByType(
      currentUser.schoolId,
      academicYearId,
    );

    const holidaysCount =
      eventStats.find((s) => s.eventType === CalendarEventType.Holiday)?._count || 0;
    const examsCount = eventStats.find((s) => s.eventType === CalendarEventType.Exam)?._count || 0;
    const activitiesCount =
      eventStats.find((s) => s.eventType === CalendarEventType.Activity)?._count || 0;
    const meetingsCount =
      eventStats.find((s) => s.eventType === CalendarEventType.Meeting)?._count || 0;
    const eventsCount =
      eventStats.find((s) => s.eventType === CalendarEventType.Event)?._count || 0;

    const totalEvents = holidaysCount + examsCount + activitiesCount + meetingsCount + eventsCount;

    // Calculate total holiday days
    const holidayEvents = await this.repository.getHolidayEvents(
      currentUser.schoolId,
      academicYearId,
    );

    let totalHolidayDays = 0;
    for (const holiday of holidayEvents) {
      const start = new Date(holiday.startDate);
      const end = holiday.endDate ? new Date(holiday.endDate) : start;
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      totalHolidayDays += days;
    }

    // Get upcoming events count (next 30 days)
    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    const upcomingEventsCount = await this.repository.countUpcomingEvents(
      currentUser.schoolId,
      now,
      thirtyDaysFromNow,
      academicYearId,
    );

    // Get monthly breakdown
    const monthlyBreakdown = await this.getMonthlyBreakdown(currentUser.schoolId, academicYearId);

    const result: CalendarStatsEntity = {
      totalEvents,
      holidaysCount,
      examsCount,
      activitiesCount,
      meetingsCount,
      totalHolidayDays,
      upcomingEventsCount,
      monthlyBreakdown,
    };

    await this.cacheManager.set(cacheKey, result, this.LIST_CACHE_TTL);

    return result;
  }

  /**
   * Get attendance constraints for a date range
   */
  async getAttendanceConstraints(
    startDateStr: string,
    endDateStr: string,
    currentUser: { schoolId: string },
    academicYearId?: string,
  ): Promise<AttendanceConstraintsResponse> {
    this.logger.log(
      `Getting attendance constraints from ${startDateStr} to ${endDateStr}`,
      'getAttendanceConstraints',
    );

    const startDate = this.validationService.parseDate(startDateStr);
    const endDate = this.validationService.parseDate(endDateStr);

    // Get all events in the date range
    const events = await this.repository.getEventsInDateRange(
      currentUser.schoolId,
      startDate,
      endDate,
      academicYearId,
    );

    // Get academic year name
    let academicYearName = 'All Years';
    if (academicYearId) {
      const name = await this.repository.getAcademicYearName(academicYearId);
      academicYearName = name || 'Unknown Year';
    }

    // Calculate total days and holiday days
    const totalDays =
      Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    let totalHolidayDays = 0;

    const attendanceEvents: AttendanceImpactEntity[] = [];

    for (const event of events) {
      const eventStart = new Date(event.startDate);
      const eventEnd = event.endDate ? new Date(event.endDate) : eventStart;

      // Calculate holiday days for this event
      if (event.eventType === CalendarEventType.Holiday) {
        const overlapStart = eventStart > startDate ? eventStart : startDate;
        const overlapEnd = eventEnd < endDate ? eventEnd : endDate;
        if (overlapStart <= overlapEnd) {
          const days =
            Math.ceil((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          totalHolidayDays += days;
        }
      }

      // Create attendance impact info
      const { attendanceImpact, affectsAttendance } = this.getAttendanceImpact(
        event.eventType as CalendarEventType,
      );

      // Add event for each day it spans
      const currentDate = new Date(eventStart);
      while (currentDate <= eventEnd) {
        if (currentDate >= startDate && currentDate <= endDate) {
          attendanceEvents.push({
            date: currentDate.toISOString().split('T')[0],
            eventType: event.eventType as CalendarEventType,
            title: event.title,
            attendanceImpact,
            affectsAttendance,
          });
        }
        currentDate.setDate(currentDate.getDate() + 1);
      }
    }

    const totalActiveDays = totalDays - totalHolidayDays;

    return {
      startDate: startDateStr,
      endDate: endDateStr,
      events: attendanceEvents,
      totalActiveDays,
      totalHolidayDays,
      academicYearName,
    };
  }

  /**
   * Invalidate cache for a school
   */
  async invalidateCache(schoolId: string): Promise<void> {
    this.logger.log(`Invalidating cache for school: ${schoolId}`, 'invalidateCache');
    // Note: Pattern-based cache invalidation depends on cache store implementation
    // For simple cache stores, we clear specific known keys
    try {
      await this.cacheManager.del(`${this.CACHE_PREFIX}:${schoolId}:list:*`);
      await this.cacheManager.del(`${this.CACHE_PREFIX}:${schoolId}:stats:*`);
    } catch {
      // Silently handle if cache deletion fails
    }
  }

  /**
   * Get monthly breakdown of events
   */
  private async getMonthlyBreakdown(
    schoolId: string,
    academicYearId?: string,
  ): Promise<Record<string, number>> {
    const events = await this.repository.getEventsForMonthlyBreakdown(schoolId, academicYearId);

    const monthlyCount: Record<string, number> = {};

    for (const event of events) {
      const start = new Date(event.startDate);
      const end = event.endDate ? new Date(event.endDate) : start;

      const current = new Date(start);
      while (current <= end) {
        const monthKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
        monthlyCount[monthKey] = (monthlyCount[monthKey] || 0) + 1;
        current.setMonth(current.getMonth() + 1);
      }
    }

    return monthlyCount;
  }

  /**
   * Get attendance impact based on event type
   */
  private getAttendanceImpact(eventType: CalendarEventType): {
    attendanceImpact: string;
    affectsAttendance: boolean;
  } {
    switch (eventType) {
      case CalendarEventType.Holiday:
        return {
          attendanceImpact: 'No attendance required - Holiday',
          affectsAttendance: false,
        };
      case CalendarEventType.Exam:
        return {
          attendanceImpact: 'Attendance required - Exam day',
          affectsAttendance: true,
        };
      case CalendarEventType.Event:
        return {
          attendanceImpact: 'Special attendance rules may apply',
          affectsAttendance: true,
        };
      case CalendarEventType.Activity:
        return {
          attendanceImpact: 'Activity attendance may be tracked separately',
          affectsAttendance: true,
        };
      case CalendarEventType.Meeting:
        return {
          attendanceImpact: 'Meeting attendance may be tracked separately',
          affectsAttendance: true,
        };
      default:
        return {
          attendanceImpact: 'Standard attendance rules apply',
          affectsAttendance: true,
        };
    }
  }

  /**
   * Build cache key
   */
  private buildCacheKey(type: string, schoolId: string, params: any): string {
    const paramStr = JSON.stringify(params);
    return `${this.CACHE_PREFIX}:${schoolId}:${type}:${paramStr}`;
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
