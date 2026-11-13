import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, AcademicCalendar, CalendarEventType } from '@prisma/client';

export interface AcademicCalendarWithYear extends AcademicCalendar {
  academicYear?: {
    name: string;
    nameAr: string | null;
  } | null;
}

export interface FindAllOptions {
  schoolId: string;
  academicYearId?: string;
  eventType?: CalendarEventType;
  dateFrom?: Date;
  dateTo?: Date;
  date?: Date;
  recurringOnly?: boolean;
  skip?: number;
  take?: number;
  orderBy?: Record<string, 'asc' | 'desc'>;
}

export interface EventStats {
  eventType: string;
  _count: number;
}

@Injectable()
export class AcademicCalendarRepository {
  private readonly includeAcademicYear = {
    academicYear: {
      select: {
        name: true,
        nameAr: true,
      },
    },
  };

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new academic calendar event
   */
  async create(
    data: Prisma.AcademicCalendarUncheckedCreateInput,
  ): Promise<AcademicCalendarWithYear> {
    return this.prisma.academicCalendar.create({
      data,
      include: this.includeAcademicYear,
    });
  }

  /**
   * Find all events with filtering and pagination
   */
  async findAll(options: FindAllOptions): Promise<AcademicCalendarWithYear[]> {
    const where = this.buildWhereClause(options);

    return this.prisma.academicCalendar.findMany({
      where,
      skip: options.skip,
      take: options.take,
      orderBy: options.orderBy || { startDate: 'asc' },
      include: this.includeAcademicYear,
    });
  }

  /**
   * Count events matching criteria
   */
  async count(options: Omit<FindAllOptions, 'skip' | 'take' | 'orderBy'>): Promise<number> {
    const where = this.buildWhereClause(options);
    return this.prisma.academicCalendar.count({ where });
  }

  /**
   * Find event by ID within a school
   */
  async findById(id: string, schoolId: string): Promise<AcademicCalendarWithYear | null> {
    return this.prisma.academicCalendar.findFirst({
      where: { id, schoolId },
      include: this.includeAcademicYear,
    });
  }

  /**
   * Find event by ID only (for internal checks)
   */
  async findByIdOnly(id: string): Promise<AcademicCalendar | null> {
    return this.prisma.academicCalendar.findUnique({
      where: { id },
    });
  }

  /**
   * Update an event
   */
  async update(
    id: string,
    data: Prisma.AcademicCalendarUncheckedUpdateInput,
  ): Promise<AcademicCalendarWithYear> {
    return this.prisma.academicCalendar.update({
      where: { id },
      data,
      include: this.includeAcademicYear,
    });
  }

  /**
   * Delete an event (hard delete)
   */
  async delete(id: string): Promise<void> {
    await this.prisma.academicCalendar.delete({
      where: { id },
    });
  }

  /**
   * Check for overlapping events
   */
  async findOverlappingEvent(
    schoolId: string,
    eventType: CalendarEventType,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ): Promise<{ id: string; title: string; startDate: Date; endDate: Date | null } | null> {
    const where: Prisma.AcademicCalendarWhereInput = {
      schoolId,
      eventType: eventType,
      OR: [
        {
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        {
          startDate: startDate,
          endDate: null,
        },
      ],
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    return this.prisma.academicCalendar.findFirst({
      where,
      select: { id: true, title: true, startDate: true, endDate: true },
    });
  }

  /**
   * Get event statistics grouped by type
   */
  async getEventStatsByType(schoolId: string, academicYearId?: string): Promise<EventStats[]> {
    const where: Prisma.AcademicCalendarWhereInput = { schoolId };
    if (academicYearId) where.academicYearId = academicYearId;

    const stats = await this.prisma.academicCalendar.groupBy({
      by: ['eventType'],
      where,
      _count: true,
    });

    return stats.map((s) => ({
      eventType: s.eventType,
      _count: s._count,
    }));
  }

  /**
   * Get holiday events for calculating total holiday days
   */
  async getHolidayEvents(
    schoolId: string,
    academicYearId?: string,
  ): Promise<{ startDate: Date; endDate: Date | null }[]> {
    const where: Prisma.AcademicCalendarWhereInput = {
      schoolId,
      eventType: 'Holiday',
    };
    if (academicYearId) where.academicYearId = academicYearId;

    return this.prisma.academicCalendar.findMany({
      where,
      select: { startDate: true, endDate: true },
    });
  }

  /**
   * Count upcoming events in a date range
   */
  async countUpcomingEvents(
    schoolId: string,
    fromDate: Date,
    toDate: Date,
    academicYearId?: string,
  ): Promise<number> {
    const where: Prisma.AcademicCalendarWhereInput = {
      schoolId,
      startDate: {
        gte: fromDate,
        lte: toDate,
      },
    };
    if (academicYearId) where.academicYearId = academicYearId;

    return this.prisma.academicCalendar.count({ where });
  }

  /**
   * Get all events for monthly breakdown calculation
   */
  async getEventsForMonthlyBreakdown(
    schoolId: string,
    academicYearId?: string,
  ): Promise<{ startDate: Date; endDate: Date | null }[]> {
    const where: Prisma.AcademicCalendarWhereInput = { schoolId };
    if (academicYearId) where.academicYearId = academicYearId;

    return this.prisma.academicCalendar.findMany({
      where,
      select: { startDate: true, endDate: true },
    });
  }

  /**
   * Get events in a date range for attendance constraints
   */
  async getEventsInDateRange(
    schoolId: string,
    startDate: Date,
    endDate: Date,
    academicYearId?: string,
  ): Promise<AcademicCalendar[]> {
    const where: Prisma.AcademicCalendarWhereInput = {
      schoolId,
      OR: [
        {
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        {
          startDate: { gte: startDate },
          endDate: null,
        },
      ],
    };
    if (academicYearId) where.academicYearId = academicYearId;

    return this.prisma.academicCalendar.findMany({
      where,
      orderBy: { startDate: 'asc' },
    });
  }

  /**
   * Check if academic year exists for a school
   */
  async academicYearExists(academicYearId: string, schoolId: string): Promise<boolean> {
    const academicYear = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, schoolId },
    });
    return !!academicYear;
  }

  /**
   * Get academic year name
   */
  async getAcademicYearName(academicYearId: string): Promise<string | null> {
    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id: academicYearId },
      select: { name: true },
    });
    return academicYear?.name || null;
  }

  /**
   * Build where clause from options
   */
  private buildWhereClause(
    options: Omit<FindAllOptions, 'skip' | 'take' | 'orderBy'>,
  ): Prisma.AcademicCalendarWhereInput {
    const where: Prisma.AcademicCalendarWhereInput = {
      schoolId: options.schoolId,
    };

    if (options.academicYearId) where.academicYearId = options.academicYearId;
    if (options.eventType) where.eventType = options.eventType;
    if (options.recurringOnly) where.isRecurring = true;

    // Handle date filtering
    if (options.date) {
      where.OR = [
        {
          startDate: { lte: options.date },
          endDate: { gte: options.date },
        },
        {
          startDate: options.date,
          endDate: null,
        },
      ];
    } else if (options.dateFrom || options.dateTo) {
      where.startDate = {};
      if (options.dateFrom) (where.startDate as any).gte = options.dateFrom;
      if (options.dateTo) (where.startDate as any).lte = options.dateTo;
    }

    return where;
  }
}
