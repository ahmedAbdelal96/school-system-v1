import { Injectable, Inject, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { TransportValidationService } from './transport-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { v4 as uuidv4 } from 'uuid';
import { AttendanceConcurrencyService } from '../../../academics/attendance/services/attendance-concurrency.service';

export interface BusAttendanceRecord {
  id: string;
  studentId: string;
  busId: string;
  routeId?: string;
  eventType: 'CheckIn' | 'CheckOut';
  timestamp: Date;
  method: 'NFC' | 'QR' | 'Manual' | 'Biometric';
  deviceId?: string;
  recordedBy?: string;
  student?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
    class?: string;
    gradeLevel?: string;
  };
}

export interface BusAttendanceStats {
  busId: string;
  busNumber: string;
  routeId?: string;
  totalStudents: number;
  checkedIn: number;
  checkedOut: number;
  pending: number;
  lastUpdate: Date;
}

@Injectable()
export class BusAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly validation: TransportValidationService,
    private readonly notificationEvents: NotificationEventsService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly attendanceConcurrency: AttendanceConcurrencyService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  /**
   * تسجيل ركوب طالب للباص (Check-In)
   */
  async recordBusCheckIn(
    studentId: string,
    busId: string,
    schoolId: string,
    data: {
      routeId?: string;
      method?: 'NFC' | 'QR' | 'Manual' | 'Biometric';
      deviceId?: string;
      recordedBy?: string;
    },
  ): Promise<BusAttendanceRecord> {
    this.logger.log(
      `Recording bus check-in: student=${studentId}, bus=${busId}`,
      'BusAttendanceService.recordBusCheckIn',
    );

    const attendance = await this.prisma.$transaction(async (tx) => {
      await this.attendanceConcurrency.lockStudentsForUpdate(tx, [studentId], schoolId);
      await this.validation.validateStudentExists(studentId, schoolId);
      await this.validation.validateBusExists(busId, schoolId);
      const activeSession = await this.findOpenBusSession(studentId, busId, schoolId, tx);
      if (activeSession) {
        throw new BadRequestException(
          'Student is already checked in on this bus and has not checked out yet',
        );
      }

      const sessionId = uuidv4();

      return tx.attendance.create({
        data: {
          sessionId,
          schoolId,
          studentId,
          eventType: 'CheckIn',
          timestamp: new Date(),
          locationType: 'Bus',
          locationId: busId,
          method: data.method || 'Manual',
          deviceId: data.deviceId,
          recordedBy: data.recordedBy,
          isDeleted: false,
        },
        include: {
          students: {
            include: {
              users: { select: { fullName: true, nameAr: true, avatar: true } },
              classes: { select: { name: true } },
              gradeLevels: { select: { name: true } },
            },
          },
        },
      });
    });

    // Invalidate cache
    await this.invalidateBusAttendanceCache(busId);

    // Send notification to parents (non-blocking)
    this.sendBusBoardingNotification(attendance, busId, 'boarded').catch((error) => {
      this.logger.warn(`Failed to send bus boarding notification: ${error.message}`);
    });

    return this.mapToAttendanceRecord(attendance, busId, data.routeId);
  }

  /**
   * تسجيل نزول طالب من الباص (Check-Out)
   */
  async recordBusCheckOut(
    studentId: string,
    busId: string,
    schoolId: string,
    data: {
      method?: 'NFC' | 'QR' | 'Manual' | 'Biometric';
      deviceId?: string;
      recordedBy?: string;
    },
  ): Promise<BusAttendanceRecord> {
    this.logger.log(
      `Recording bus check-out: student=${studentId}, bus=${busId}`,
      'BusAttendanceService.recordBusCheckOut',
    );

    const attendance = await this.prisma.$transaction(async (tx) => {
      await this.attendanceConcurrency.lockStudentsForUpdate(tx, [studentId], schoolId);
      await this.validation.validateStudentExists(studentId, schoolId);
      await this.validation.validateBusExists(busId, schoolId);

      const openSession = await this.findOpenBusSession(studentId, busId, schoolId, tx);
      if (!openSession) {
        throw new BadRequestException(
          'Cannot check out without an active check-in session for this bus',
        );
      }

      const sessionId = openSession.sessionId;

      return tx.attendance.create({
        data: {
          sessionId,
          schoolId,
          studentId,
          eventType: 'CheckOut',
          timestamp: new Date(),
          locationType: 'Bus',
          locationId: busId,
          method: data.method || 'Manual',
          deviceId: data.deviceId,
          recordedBy: data.recordedBy,
          isDeleted: false,
        },
        include: {
          students: {
            include: {
              users: { select: { fullName: true, nameAr: true, avatar: true } },
              classes: { select: { name: true } },
              gradeLevels: { select: { name: true } },
            },
          },
        },
      });
    });

    await this.invalidateBusAttendanceCache(busId);

    // Send notification to parents (non-blocking)
    this.sendBusBoardingNotification(attendance, busId, 'exited').catch((error) => {
      this.logger.warn(`Failed to send bus exit notification: ${error.message}`);
    });

    return this.mapToAttendanceRecord(attendance, busId);
  }

  /**
   * Send bus boarding/exiting notification to parents
   */
  private async sendBusBoardingNotification(
    attendance: any,
    busId: string,
    action: 'boarded' | 'exited',
  ): Promise<void> {
    // Fetch bus info
    const bus = await this.prisma.buses.findUnique({
      where: { id: busId },
      select: { busNumber: true },
    });

    const studentName = attendance.students?.users?.fullName || 'Student';
    const busNumber = bus?.busNumber || 'Bus';

    await this.notificationEvents.onStudentBoardedBus({
      studentId: attendance.studentId,
      studentName,
      busNumber,
      action,
      timestamp: attendance.timestamp,
    });
  }

  /**
   * جلب الطلاب المتواجدين حالياً في الباص
   */
  async getStudentsOnBus(busId: string, schoolId: string): Promise<BusAttendanceRecord[]> {
    const cacheKey = `bus:attendance:onbus:${schoolId}:${busId}`;
    const cached = await this.cacheManager.get<BusAttendanceRecord[]>(cacheKey);
    if (cached) return cached;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all students who checked in but haven't checked out
    const onBus = await this.prisma.attendance.findMany({
      where: {
        schoolId,
        locationType: 'Bus',
        locationId: busId,
        eventType: 'CheckIn',
        isDeleted: false,
        timestamp: { gte: today },
        sessionId: {
          notIn: await this.getCheckedOutSessionIds(busId, schoolId, today),
        },
      },
      include: {
        students: {
          include: {
            users: { select: { fullName: true, nameAr: true, avatar: true } },
            classes: { select: { name: true } },
            gradeLevels: { select: { name: true } },
          },
        },
      },
      orderBy: { timestamp: 'desc' },
    });

    const result = onBus.map((a) => this.mapToAttendanceRecord(a, busId));
    await this.cacheManager.set(cacheKey, result, 30); // 30 seconds cache
    return result;
  }

  /**
   * جلب إحصائيات الحضور للباص
   */
  async getBusAttendanceStats(busId: string, schoolId: string): Promise<BusAttendanceStats> {
    const cacheKey = `bus:attendance:stats:${schoolId}:${busId}`;
    const cached = await this.cacheManager.get<BusAttendanceStats>(cacheKey);
    if (cached) return cached;

    const bus = await this.prisma.buses.findFirst({
      where: { id: busId, schoolId, isDeleted: false },
      include: {
        busRoutes: {
          where: { isDeleted: false },
          include: {
            _count: { select: { studentBusRoutes: true } },
          },
        },
      },
    });

    if (!bus) {
      throw new NotFoundException('Bus not found');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalStudents = bus.busRoutes.reduce((sum, r) => sum + r._count.studentBusRoutes, 0);

    const [checkedIn, checkedOut] = await Promise.all([
      this.prisma.attendance.count({
        where: {
          schoolId,
          locationType: 'Bus',
          locationId: busId,
          eventType: 'CheckIn',
          isDeleted: false,
          timestamp: { gte: today },
        },
      }),
      this.prisma.attendance.count({
        where: {
          schoolId,
          locationType: 'Bus',
          locationId: busId,
          eventType: 'CheckOut',
          isDeleted: false,
          timestamp: { gte: today },
        },
      }),
    ]);

    const stats: BusAttendanceStats = {
      busId,
      busNumber: bus.busNumber,
      totalStudents,
      checkedIn,
      checkedOut,
      pending: Math.max(totalStudents - checkedIn, 0),
      lastUpdate: new Date(),
    };

    await this.cacheManager.set(cacheKey, stats, 30);
    return stats;
  }

  /**
   * جلب سجل حضور طالب في الباص لتاريخ محدد
   */
  async getStudentBusHistory(
    studentId: string,
    schoolId: string,
    date?: Date,
  ): Promise<BusAttendanceRecord[]> {
    const targetDate = date || new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const records = await this.prisma.attendance.findMany({
      where: {
        schoolId,
        studentId,
        locationType: 'Bus',
        isDeleted: false,
        timestamp: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        students: {
          include: {
            users: { select: { fullName: true, nameAr: true, avatar: true } },
            classes: { select: { name: true } },
            gradeLevels: { select: { name: true } },
          },
        },
      },
      orderBy: { timestamp: 'asc' },
    });

    return records.map((r) => this.mapToAttendanceRecord(r, r.locationId || ''));
  }

  /**
   * Bulk check-in للطلاب عند ركوب الباص
   */
  async bulkCheckIn(
    studentIds: string[],
    busId: string,
    schoolId: string,
    data: {
      routeId?: string;
      method?: 'NFC' | 'QR' | 'Manual' | 'Biometric';
      deviceId?: string;
      recordedBy?: string;
    },
  ): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;

    for (const studentId of studentIds) {
      try {
        await this.recordBusCheckIn(studentId, busId, schoolId, data);
        success++;
      } catch {
        failed++;
      }
    }

    return { success, failed };
  }

  // ===== HELPERS =====

  private async getCheckedOutSessionIds(
    busId: string,
    schoolId: string,
    since: Date,
  ): Promise<string[]> {
    const checkOuts = await this.prisma.attendance.findMany({
      where: {
        schoolId,
        locationType: 'Bus',
        locationId: busId,
        eventType: 'CheckOut',
        isDeleted: false,
        timestamp: { gte: since },
      },
      select: { sessionId: true },
    });
    return checkOuts.map((c) => c.sessionId);
  }

  /**
   * Returns the latest open bus session (check-in without matching check-out)
   * for the given student and bus on the current day.
   */
  private async findOpenBusSession(
    studentId: string,
    busId: string,
    schoolId: string,
    db: PrismaService | any = this.prisma,
  ) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const lastCheckIn = await db.attendance.findFirst({
      where: {
        schoolId,
        studentId,
        locationType: 'Bus',
        locationId: busId,
        eventType: 'CheckIn',
        isDeleted: false,
        timestamp: { gte: startOfDay },
      },
      orderBy: { timestamp: 'desc' },
    });

    if (!lastCheckIn?.sessionId) {
      return null;
    }

    const matchingCheckOut = await db.attendance.findFirst({
      where: {
        schoolId,
        studentId,
        locationType: 'Bus',
        locationId: busId,
        eventType: 'CheckOut',
        sessionId: lastCheckIn.sessionId,
        isDeleted: false,
      },
      select: { id: true },
    });

    return matchingCheckOut ? null : lastCheckIn;
  }

  private async invalidateBusAttendanceCache(busId: string): Promise<void> {
    await this.cacheManager.del(`bus:attendance:onbus:${this.cacheScope()}:${busId}`);
    await this.cacheManager.del(`bus:attendance:stats:${this.cacheScope()}:${busId}`);
  }

  private mapToAttendanceRecord(
    attendance: any,
    busId: string,
    routeId?: string,
  ): BusAttendanceRecord {
    return {
      id: attendance.id,
      studentId: attendance.studentId,
      busId,
      routeId,
      eventType: attendance.eventType as 'CheckIn' | 'CheckOut',
      timestamp: attendance.timestamp,
      method: attendance.method as 'NFC' | 'QR' | 'Manual' | 'Biometric',
      deviceId: attendance.deviceId,
      recordedBy: attendance.recordedBy,
      student: attendance.students
        ? {
            id: attendance.students.id,
            fullName: attendance.students.users?.fullName,
            nameAr: attendance.students.users?.nameAr,
            avatar: attendance.students.users?.avatar,
            class: attendance.students.classes?.name,
            gradeLevel: attendance.students.gradeLevels?.name,
          }
        : undefined,
    };
  }
}
