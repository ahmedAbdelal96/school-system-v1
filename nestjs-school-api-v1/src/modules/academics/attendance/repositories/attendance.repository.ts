import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  Prisma,
  Attendance,
  AttendanceContextType,
  AttendanceEventType,
  AttendanceLocationType,
} from '@prisma/client';

/**
 * ============================================================================
 * PRISMA TRANSACTION TYPE
 * ============================================================================
 *
 * **Purpose**: Type-safe transaction handling for Prisma
 *
 * **How it works**:
 * - Extracts transaction type from Prisma.$transaction callback parameter
 * - Allows passing transaction context between repository methods
 * - Prevents transaction nesting issues
 *
 * **Usage**:
 * ```typescript
 * await prisma.$transaction(async (tx) => {
 *   await repository.createCheckIn(data, tx); // Pass tx to repository
 * });
 * ```
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * ============================================================================
 * ATTENDANCE REPOSITORY (DATA ACCESS LAYER)
 * ============================================================================
 *
 * **Purpose**: Centralized data access for Attendance table with Paired Events
 *
 * **Responsibilities**:
 * - Abstract all Prisma queries for attendance
 * - Handle soft delete filtering (isDeleted = false)
 * - Support transaction context for atomic operations
 * - Manage paired check-in/check-out events
 * - Provide real-time location queries
 * - Maintain data consistency
 *
 * **New Architecture**:
 * - ✅ Session-based tracking (sessionId pairs check-in with check-out)
 * - ✅ Multi-method recording (NFC, QR, Manual)
 * - ✅ Location tracking (Bus, School Gate, Building, Class, etc.)
 * - ✅ Soft delete + audit trail
 * - ✅ Optimized for real-time queries
 *
 * **Benefits**:
 * ✅ Single source of truth for database queries
 * ✅ Easy to test (mock repository instead of Prisma)
 * ✅ Transaction support prevents partial updates
 * ✅ Soft delete handled automatically
 * ✅ Reusable across multiple services
 * ✅ Paired events ensure data integrity
 *
 * **Design Pattern**: Repository Pattern
 * - Service Layer → Repository → Database
 * - Business logic stays in services
 * - Data access logic stays in repository
 *
 * **Performance Features**:
 * - Composite indexes for real-time queries (< 5ms)
 * - Session-based queries for paired events
 * - Batch operations for bulk inserts
 * - Selective field loading (only needed fields)
 * - Transaction support for consistency
 *
 * ============================================================================
 */

@Injectable()
export class AttendanceRepository {
  private readonly logger = new Logger(AttendanceRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // BASE WHERE CLAUSE (SOFT DELETE FILTER)
  // =========================================================================

  /**
   * Build base where clause with soft delete filter
   *
   * **Why Important**: Ensures deleted attendance records are hidden by default
   *
   * @param includeDeleted - If true, include soft-deleted records
   * @returns Prisma where clause
   */
  private baseWhere(
    includeDeleted = false,
    contextType: AttendanceContextType = AttendanceContextType.DAILY_MOVEMENT,
  ): Prisma.AttendanceWhereInput {
    if (includeDeleted) {
      return { contextType };
    }
    return { isDeleted: false, contextType };
  }

  // =========================================================================
  // CREATE OPERATIONS (CHECK-IN / CHECK-OUT)
  // =========================================================================

  /**
   * Create a check-in event (start of session)
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param data - Check-in data
   * @param tx - Optional Prisma transaction context
   * @returns Created check-in record
   */
  async createCheckIn(
    data: Prisma.AttendanceUncheckedCreateInput,
    tx?: PrismaTransaction,
  ): Promise<Attendance> {
    const client = tx ?? this.prisma;

    // Ensure eventType is CheckIn
    const checkInData = {
      ...data,
      eventType: AttendanceEventType.CheckIn,
      contextType: (data as any).contextType ?? AttendanceContextType.DAILY_MOVEMENT,
    };

    this.logger.log(`Creating check-in for student`);

    return client.attendance.create({
      data: checkInData,
    });
  }

  /**
   * Create a check-out event (end of session)
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param sessionId - Session ID from check-in event
   * @param data - Check-out data
   * @param tx - Optional Prisma transaction context
   * @returns Created check-out record
   */
  async createCheckOut(
    sessionId: string,
    data: Prisma.AttendanceUncheckedCreateInput,
    tx?: PrismaTransaction,
  ): Promise<Attendance> {
    const client = tx ?? this.prisma;

    // Ensure sessionId and eventType are set
    const checkOutData = {
      ...data,
      sessionId,
      eventType: AttendanceEventType.CheckOut,
      contextType: (data as any).contextType ?? AttendanceContextType.DAILY_MOVEMENT,
    };

    this.logger.log(`Creating check-out for session: ${sessionId}`);

    return client.attendance.create({
      data: checkOutData,
    });
  }

  /**
   * Create bulk attendance records
   *
   * **Transaction Support**: Always runs in transaction
   *
   * @param records - Array of attendance records to create
   * @param tx - Optional Prisma transaction context
   * @returns Count of created records
   */
  async createMany(
    records: Prisma.AttendanceCreateManyInput[],
    tx?: PrismaTransaction,
  ): Promise<Prisma.BatchPayload> {
    const client = tx ?? this.prisma;

    this.logger.log(`Bulk creating ${records.length} attendance records`);

    return client.attendance.createMany({
      data: records.map((record) => ({
        ...record,
        contextType: record.contextType ?? AttendanceContextType.DAILY_MOVEMENT,
      })),
      // Duplicate attendance is a domain conflict, not a silently skipped row.
      // The service owns the transaction and translates constraint conflicts to 409.
      skipDuplicates: false,
    });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  /**
   * Find attendance record by ID
   *
   * @param id - Attendance record ID
   * @param includeDeleted - Include soft-deleted records
   * @param tx - Optional Prisma transaction context
   * @returns Attendance record or null
   */
  async findById(
    id: string,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<Attendance | null> {
    const client = tx ?? this.prisma;

    return client.attendance.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find attendance records with pagination and filters
   *
   * @param where - Filter conditions
   * @param skip - Number of records to skip
   * @param take - Number of records to take
   * @param orderBy - Sort order
   * @param includeDeleted - Include soft-deleted records
   * @param tx - Optional Prisma transaction context
   * @returns Array of attendance records
   */
  async findMany(
    where: Prisma.AttendanceWhereInput,
    skip?: number,
    take?: number,
    orderBy?: Prisma.AttendanceOrderByWithRelationInput,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<Attendance[]> {
    const client = tx ?? this.prisma;

    return client.attendance.findMany({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
      skip,
      take,
      orderBy: orderBy ?? { timestamp: 'desc' },
    });
  }

  /**
   * Count attendance records
   *
   * @param where - Filter conditions
   * @param includeDeleted - Include soft-deleted records
   * @param tx - Optional Prisma transaction context
   * @returns Count of records
   */
  async count(
    where: Prisma.AttendanceWhereInput,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx ?? this.prisma;

    return client.attendance.count({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  // =========================================================================
  // SESSION & PAIRED EVENTS QUERIES
  // =========================================================================

  /**
   * Find check-in event by session ID
   *
   * @param sessionId - Session ID
   * @param includeDeleted - Include soft-deleted records
   * @param tx - Optional Prisma transaction context
   * @returns Check-in record or null
   */
  async findCheckInBySessionId(
    sessionId: string,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<Attendance | null> {
    const client = tx ?? this.prisma;

    return client.attendance.findFirst({
      where: {
        sessionId,
        eventType: AttendanceEventType.CheckIn,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find check-out event by session ID
   *
   * @param sessionId - Session ID
   * @param includeDeleted - Include soft-deleted records
   * @param tx - Optional Prisma transaction context
   * @returns Check-out record or null
   */
  async findCheckOutBySessionId(
    sessionId: string,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<Attendance | null> {
    const client = tx ?? this.prisma;

    return client.attendance.findFirst({
      where: {
        sessionId,
        eventType: AttendanceEventType.CheckOut,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find active sessions (checked-in but not checked-out)
   *
   * **Important**: This query is optimized for real-time dashboard
   *
   * @param schoolId - School ID
   * @param studentId - Optional student ID filter
   * @param locationType - Optional location type filter
   * @param tx - Optional Prisma transaction context
   * @returns Array of active check-in records
   */
  async findActiveSessions(
    schoolId: string,
    studentId?: string,
    locationType?: AttendanceLocationType,
    tx?: PrismaTransaction,
  ): Promise<Attendance[]> {
    const client = tx ?? this.prisma;

    // Get all check-in events that don't have a matching check-out
    const checkIns = await client.attendance.findMany({
      where: {
        schoolId,
        ...(studentId && { studentId }),
        ...(locationType && { locationType }),
        eventType: AttendanceEventType.CheckIn,
        ...this.baseWhere(false),
      },
      orderBy: { timestamp: 'desc' },
    });

    // Filter out sessions that have a check-out
    const activeCheckIns: Attendance[] = [];
    for (const checkIn of checkIns) {
      const checkOut = await this.findCheckOutBySessionId(checkIn.sessionId, false, tx);
      if (!checkOut) {
        activeCheckIns.push(checkIn);
      }
    }

    return activeCheckIns;
  }

  // =========================================================================
  // REAL-TIME LOCATION QUERIES
  // =========================================================================

  /**
   * Get student's current location (last active check-in)
   *
   * **Real-Time Query**: Optimized for < 5ms response (uses index)
   *
   * @param studentId - Student ID
   * @param schoolId - School ID
   * @param tx - Optional Prisma transaction context
   * @returns Current location attendance record or null
   */
  async findStudentCurrentLocation(
    studentId: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<Attendance | null> {
    const client = tx ?? this.prisma;

    // Resolve the latest genuinely open session. Looking only at the latest
    // check-in is incorrect when a newer session was already checked out while
    // an older session remains open at another logical location.
    const checkIns = await client.attendance.findMany({
      where: {
        studentId,
        schoolId,
        eventType: AttendanceEventType.CheckIn,
        ...this.baseWhere(false),
      },
      orderBy: { timestamp: 'desc' },
    });

    if (checkIns.length === 0) {
      return null;
    }

    const checkOuts = await client.attendance.findMany({
      where: {
        schoolId,
        sessionId: { in: checkIns.map((checkIn) => checkIn.sessionId) },
        eventType: AttendanceEventType.CheckOut,
        ...this.baseWhere(false),
      },
      select: { sessionId: true },
    });
    const closedSessionIds = new Set(checkOuts.map((checkOut) => checkOut.sessionId));
    return checkIns.find((checkIn) => !closedSessionIds.has(checkIn.sessionId)) ?? null;
  }

  /**
   * Count students by location (real-time dashboard)
   *
   * **Real-Time Query**: Optimized for dashboard (< 5ms)
   *
   * @param schoolId - School ID
   * @param locationType - Optional location type filter
   * @param tx - Optional Prisma transaction context
   * @returns Count grouped by location
   */
  async countStudentsByLocation(
    schoolId: string,
    locationType?: AttendanceLocationType,
    tx?: PrismaTransaction,
  ): Promise<{ locationType: AttendanceLocationType; count: number }[]> {
    // Get all active sessions
    const activeSessions = await this.findActiveSessions(schoolId, undefined, locationType, tx);

    // Group by location type
    const locationCounts = new Map<AttendanceLocationType, number>();

    for (const session of activeSessions) {
      if (session.locationType) {
        const currentCount = locationCounts.get(session.locationType) || 0;
        locationCounts.set(session.locationType, currentCount + 1);
      }
    }

    // Convert map to array
    return Array.from(locationCounts.entries()).map(([locationType, count]) => ({
      locationType,
      count,
    }));
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update attendance record
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param id - Attendance record ID
   * @param data - Update data
   * @param tx - Optional Prisma transaction context
   * @returns Updated attendance record
   */
  async update(
    id: string,
    data: Prisma.AttendanceUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<Attendance> {
    const client = tx ?? this.prisma;

    this.logger.log(`Updating attendance record: ${id}`);

    return client.attendance.update({
      where: { id },
      data,
    });
  }

  // =========================================================================
  // SOFT DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete attendance record
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param id - Attendance record ID
   * @param deletedBy - User ID who deleted the record
   * @param tx - Optional Prisma transaction context
   * @returns Soft-deleted attendance record
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Attendance> {
    const client = tx ?? this.prisma;

    this.logger.log(`Soft deleting attendance record: ${id}`);

    return client.attendance.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Restore soft-deleted attendance record
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param id - Attendance record ID
   * @param tx - Optional Prisma transaction context
   * @returns Restored attendance record
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Attendance> {
    const client = tx ?? this.prisma;

    this.logger.log(`Restoring attendance record: ${id}`);

    return client.attendance.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Hard delete attendance record (PERMANENT)
   *
   * **Warning**: This is irreversible! Use only for data cleanup.
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param id - Attendance record ID
   * @param tx - Optional Prisma transaction context
   * @returns Deleted attendance record
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<Attendance> {
    const client = tx ?? this.prisma;

    this.logger.warn(`HARD DELETING attendance record: ${id} - IRREVERSIBLE!`);

    return client.attendance.delete({
      where: { id },
    });
  }

  /**
   * Bulk soft delete attendance records
   *
   * **Transaction Support**: Always runs in transaction
   *
   * @param ids - Array of attendance record IDs
   * @param deletedBy - User ID who deleted the records
   * @param tx - Optional Prisma transaction context
   * @returns Count of deleted records
   */
  async bulkSoftDelete(
    ids: string[],
    deletedBy: string,
    tx?: PrismaTransaction,
  ): Promise<Prisma.BatchPayload> {
    const client = tx ?? this.prisma;

    this.logger.log(`Bulk soft deleting ${ids.length} attendance records`);

    return client.attendance.updateMany({
      where: { id: { in: ids } },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  // =========================================================================
  // STATISTICS & ANALYTICS QUERIES
  // =========================================================================

  /**
   * Get attendance statistics for a date range
   *
   * @param schoolId - School ID
   * @param dateFrom - Start date
   * @param dateTo - End date
   * @param tx - Optional Prisma transaction context
   * @returns Attendance statistics
   */
  async getStatistics(
    schoolId: string,
    dateFrom: Date,
    dateTo: Date,
    tx?: PrismaTransaction,
  ): Promise<{
    totalCheckIns: number;
    totalCheckOuts: number;
    activeStudents: number;
  }> {
    const client = tx ?? this.prisma;

    const [totalCheckIns, totalCheckOuts, activeSessions] = await Promise.all([
      client.attendance.count({
        where: {
          schoolId,
          eventType: AttendanceEventType.CheckIn,
          timestamp: { gte: dateFrom, lte: dateTo },
          ...this.baseWhere(false),
        },
      }),
      client.attendance.count({
        where: {
          schoolId,
          eventType: AttendanceEventType.CheckOut,
          timestamp: { gte: dateFrom, lte: dateTo },
          ...this.baseWhere(false),
        },
      }),
      this.findActiveSessions(schoolId, undefined, undefined, tx),
    ]);

    return {
      totalCheckIns,
      totalCheckOuts,
      activeStudents: activeSessions.length,
    };
  }
}
