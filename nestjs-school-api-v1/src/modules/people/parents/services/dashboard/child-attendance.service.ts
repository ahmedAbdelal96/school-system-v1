import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { ParentValidationService } from '../parent-validation.service';
import { AttendanceLocationType, AttendanceEventType } from '@prisma/client';

export interface AttendanceRecord {
  id: string;
  date: string;
  status: string | null;
  eventType: string;
  timestamp: string;
  locationType: string | null;
  locationName: string | null;
  sessionId: string;
}

export interface AttendanceSummary {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  excusedDays: number;
  attendanceRate: number;
}

export interface MonthlyAttendance {
  month: string;
  year: number;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  attendanceRate: number;
}

export interface ChildAttendanceResponse {
  studentId: string;
  studentName: string;
  dateRange: {
    from: string;
    to: string;
  };
  summary: AttendanceSummary;
  records: AttendanceRecord[];
}

export interface AttendanceSession {
  sessionId: string;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  locationType: string | null;
  status: string | null;
}

@Injectable()
export class ChildAttendanceService {
  private readonly CACHE_PREFIX = 'parent_dashboard:attendance';
  private readonly CACHE_TTL = 60000; // 1 minute

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: ParentValidationService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  /**
   * Get attendance records for a child
   */
  async getChildAttendance(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    query: {
      dateFrom?: string;
      dateTo?: string;
      status?: string;
      locationType?: AttendanceLocationType;
      page?: number;
      limit?: number;
    },
  ): Promise<ChildAttendanceResponse> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const { dateFrom, dateTo, status, locationType, page = 1, limit = 30 } = query;

    // Default to last 30 days if no date range
    const now = new Date();
    const defaultFrom = new Date();
    defaultFrom.setDate(defaultFrom.getDate() - 30);

    const fromDate = dateFrom ? new Date(dateFrom) : defaultFrom;
    const toDate = dateTo ? new Date(dateTo) : now;

    // Get student name
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      include: {
        users: { select: { fullName: true } },
      },
    });

    const where: any = {
      studentId,
      schoolId,
      timestamp: {
        gte: fromDate,
        lte: toDate,
      },
      isDeleted: false,
    };

    if (status) where.status = status;
    if (locationType) where.locationType = locationType;

    const skip = (page - 1) * limit;

    const records = await this.prisma.attendance.findMany({
      where,
      skip,
      take: limit,
      orderBy: { timestamp: 'desc' },
    });

    // Calculate summary - get unique sessions for SchoolGate type (daily attendance)
    const allRecords = await this.prisma.attendance.findMany({
      where: {
        studentId,
        schoolId,
        timestamp: {
          gte: fromDate,
          lte: toDate,
        },
        locationType: AttendanceLocationType.SchoolGate,
        isDeleted: false,
      },
    });

    const summary = this.calculateSummary(allRecords);

    return {
      studentId,
      studentName: student?.users?.fullName || '',
      dateRange: {
        from: fromDate.toISOString().split('T')[0],
        to: toDate.toISOString().split('T')[0],
      },
      summary,
      records: records.map((r) => ({
        id: r.id,
        date: r.timestamp.toISOString().split('T')[0],
        status: r.status,
        eventType: r.eventType,
        timestamp: r.timestamp.toISOString(),
        locationType: r.locationType,
        locationName: r.locationName,
        sessionId: r.sessionId,
      })),
    };
  }

  /**
   * Get attendance sessions (paired check-in/out) for a child
   */
  async getChildAttendanceSessions(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    query: {
      dateFrom?: string;
      dateTo?: string;
      locationType?: AttendanceLocationType;
    },
  ): Promise<AttendanceSession[]> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const now = new Date();
    const defaultFrom = new Date();
    defaultFrom.setDate(defaultFrom.getDate() - 7);

    const fromDate = query.dateFrom ? new Date(query.dateFrom) : defaultFrom;
    const toDate = query.dateTo ? new Date(query.dateTo) : now;

    const where: any = {
      studentId,
      schoolId,
      timestamp: {
        gte: fromDate,
        lte: toDate,
      },
      isDeleted: false,
    };

    if (query.locationType) where.locationType = query.locationType;

    const records = await this.prisma.attendance.findMany({
      where,
      orderBy: { timestamp: 'desc' },
    });

    // Group by sessionId
    const sessionMap = new Map<
      string,
      {
        checkIn: (typeof records)[0] | null;
        checkOut: (typeof records)[0] | null;
      }
    >();

    for (const record of records) {
      if (!sessionMap.has(record.sessionId)) {
        sessionMap.set(record.sessionId, { checkIn: null, checkOut: null });
      }
      const session = sessionMap.get(record.sessionId)!;

      if (record.eventType === AttendanceEventType.CheckIn) {
        session.checkIn = record;
      } else if (record.eventType === AttendanceEventType.CheckOut) {
        session.checkOut = record;
      }
    }

    const sessions: AttendanceSession[] = [];

    for (const [sessionId, data] of sessionMap.entries()) {
      const primaryRecord = data.checkIn || data.checkOut;
      if (!primaryRecord) continue;

      sessions.push({
        sessionId,
        date: primaryRecord.timestamp.toISOString().split('T')[0],
        checkInTime: data.checkIn?.timestamp.toISOString() || null,
        checkOutTime: data.checkOut?.timestamp.toISOString() || null,
        locationType: primaryRecord.locationType,
        status: primaryRecord.status,
      });
    }

    return sessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  /**
   * Get monthly attendance summary
   */
  async getChildMonthlyAttendance(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    year?: number,
  ): Promise<MonthlyAttendance[]> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const targetYear = year || new Date().getFullYear();
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${studentId}:monthly:${targetYear}`;

    const cached = await this.cacheManager.get<MonthlyAttendance[]>(cacheKey);
    if (cached) return cached;

    const startOfYear = new Date(targetYear, 0, 1);
    const endOfYear = new Date(targetYear, 11, 31, 23, 59, 59);

    // Get school gate attendance (daily attendance) for summary
    const records = await this.prisma.attendance.findMany({
      where: {
        studentId,
        schoolId,
        locationType: AttendanceLocationType.SchoolGate,
        timestamp: {
          gte: startOfYear,
          lte: endOfYear,
        },
        isDeleted: false,
      },
    });

    // Group by month
    const monthlyData = new Map<string, typeof records>();

    for (const record of records) {
      const month = record.timestamp.getMonth();
      const key = `${targetYear}-${String(month + 1).padStart(2, '0')}`;

      if (!monthlyData.has(key)) {
        monthlyData.set(key, []);
      }
      monthlyData.get(key)!.push(record);
    }

    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    const result: MonthlyAttendance[] = [];

    for (let i = 0; i < 12; i++) {
      const key = `${targetYear}-${String(i + 1).padStart(2, '0')}`;
      const monthRecords = monthlyData.get(key) || [];

      // Count unique days (by sessionId or date)
      const uniqueDays = new Set(monthRecords.map((r) => r.timestamp.toISOString().split('T')[0]));
      const totalDays = uniqueDays.size;

      const presentDays = monthRecords.filter((r) => r.status === 'Present').length;
      const absentDays = monthRecords.filter((r) => r.status === 'Absent').length;
      const lateDays = monthRecords.filter((r) => r.status === 'Late').length;

      result.push({
        month: months[i],
        year: targetYear,
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        attendanceRate: totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0,
      });
    }

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL);

    return result;
  }

  /**
   * Get bus attendance for a child
   */
  async getChildBusAttendance(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    query: {
      dateFrom?: string;
      dateTo?: string;
    },
  ): Promise<{
    studentId: string;
    busRoute: { name: string; busNumber: string } | null;
    records: AttendanceSession[];
  }> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    // Get bus route info
    const busAssignment = await this.prisma.studentBusRoutes.findFirst({
      where: {
        studentId,
        schoolId,
        isDeleted: false,
      },
      include: {
        busRoutes: {
          include: {
            buses: {
              select: { busNumber: true },
            },
          },
        },
      },
    });

    // Get bus attendance sessions
    const sessions = await this.getChildAttendanceSessions(parentUserId, schoolId, studentId, {
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      locationType: AttendanceLocationType.Bus,
    });

    return {
      studentId,
      busRoute: busAssignment?.busRoutes
        ? {
            name: busAssignment.busRoutes.name,
            busNumber: busAssignment.busRoutes.buses?.busNumber || '',
          }
        : null,
      records: sessions,
    };
  }

  /**
   * Calculate attendance summary from records
   */
  private calculateSummary(records: any[]): AttendanceSummary {
    // Count unique days by date
    const uniqueDates = new Set<string>();
    const statusByDate = new Map<string, string>();

    for (const record of records) {
      const date = record.timestamp.toISOString().split('T')[0];
      uniqueDates.add(date);
      // Use the status from check-in event (first event of the day)
      if (!statusByDate.has(date) && record.status) {
        statusByDate.set(date, record.status);
      }
    }

    const totalDays = uniqueDates.size;
    let presentDays = 0;
    let absentDays = 0;
    let lateDays = 0;
    let excusedDays = 0;

    for (const status of statusByDate.values()) {
      switch (status) {
        case 'Present':
          presentDays++;
          break;
        case 'Absent':
          absentDays++;
          break;
        case 'Late':
          lateDays++;
          break;
        case 'Excused':
          excusedDays++;
          break;
      }
    }

    return {
      totalDays,
      presentDays,
      absentDays,
      lateDays,
      excusedDays,
      attendanceRate: totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100,
    };
  }
}
