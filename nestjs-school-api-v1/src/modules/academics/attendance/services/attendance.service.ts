import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AttendanceRepository } from '../repositories/attendance.repository';
import { AttendanceValidationService } from './attendance-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { Attendance, AttendanceEventType, Prisma } from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';
import { v4 as uuidv4 } from 'uuid';

/**
 * ============================================================================
 * ATTENDANCE SERVICE (CRUD OPERATIONS WITH PAIRED EVENTS)
 * ============================================================================
 *
 * **Purpose**: Handle all CRUD operations for attendance with transaction support
 *
 * **Responsibilities**:
 * - Create check-in events (start of session)
 * - Create check-out events (end of session)
 * - Update attendance records
 * - Soft delete attendance records
 * - Restore soft-deleted records
 * - Hard delete records (Admin only)
 *
 * **New Architecture**:
 * - ✅ Paired Events (Check-In + Check-Out with sessionId)
 * - ✅ Transaction support for data consistency
 * - ✅ Multi-method recording (NFC, QR, Manual)
 * - ✅ Location tracking
 * - ✅ Soft delete with audit trail
 * - ✅ Real-time ready (emits events for WebSocket)
 *
 * **Benefits**:
 * ✅ Atomic operations (all-or-nothing with transactions)
 * ✅ Data integrity (paired events ensure complete sessions)
 * ✅ Audit trail (who did what, when)
 * ✅ Reusable business logic
 * ✅ Clear separation of concerns
 *
 * **Design Pattern**: Service Layer Pattern
 * - Controller → Service → Validation → Repository → Database
 * - Each layer has a single responsibility
 *
 * **Performance Features**:
 * - Transaction support prevents partial updates
 * - Batch validation for bulk operations
 * - Efficient database queries via repository
 * - Optimized for real-time queries
 *
 * ============================================================================
 */

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AttendanceRepository,
    private readonly validation: AttendanceValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly countersService: CountersService,
  ) {}

  // =========================================================================
  // CHECK-IN OPERATIONS (START SESSION)
  // =========================================================================

  /**
   * Create a check-in event (start of session)
   *
   * **Transaction Flow**:
   * 1. Validate all dependencies (student, school, device)
   * 2. Check for duplicate check-in at same location
   * 3. Create check-in record with new sessionId
   * 4. All in one transaction (atomic)
   *
   * **Real-Time**: This triggers WebSocket broadcast (handled by gateway)
   *
   * @param data - Check-in data
   * @param currentUserId - User ID creating the record
   * @returns Created check-in record
   *
   * @throws NotFoundException if student/school/device doesn't exist
   * @throws ForbiddenException if user doesn't have access
   * @throws ConflictException if duplicate check-in exists
   *
   * @example
   * ```typescript
   * const checkIn = await service.checkIn({
   *   studentId: '123',
   *   schoolId: '456',
   *   locationType: AttendanceLocationType.SchoolGate,
   *   method: RecordingMethod.NFC,
   *   deviceId: '789',
   * }, userId);
   * ```
   */
  async checkIn(
    data: {
      studentId: string;
      schoolId: string;
      locationType?: string;
      locationId?: string;
      locationName?: string;
      method?: string;
      deviceId?: string;
      status?: string;
      timestamp?: Date;
    },
    currentUserId: string,
  ): Promise<Attendance> {
    this.logger.log(
      `Creating check-in for student ${data.studentId} at ${data.locationType || 'unknown location'}`,
    );

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate student exists and is active
      const student = await this.validation.validateStudentExists(data.studentId);

      // Step 2: Validate school exists
      await this.validation.validateSchoolExists(data.schoolId);

      // Step 3: Validate student belongs to school (multi-tenancy)
      await this.validation.validateStudentBelongsToSchool(data.studentId, data.schoolId);

      // Step 4: Validate user has access to school
      await this.validation.validateUserSchoolAccess(currentUserId, data.schoolId);

      // Step 5: Validate device if provided
      let deviceLocation: { locationType: string | null; locationId: string | null } | null = null;
      if (data.deviceId) {
        deviceLocation = await this.validation.validateDeviceExists(data.deviceId, data.schoolId);

        // Use device's location if not provided
        if (deviceLocation) {
          if (!data.locationType && deviceLocation.locationType) {
            data.locationType = (deviceLocation.locationType as any) || undefined;
          }
          if (!data.locationId && deviceLocation.locationId) {
            data.locationId = deviceLocation.locationId || undefined;
          }
        }
      }

      // Step 6: Validate location type
      if (data.locationType) {
        this.validation.validateLocationType(data.locationType);
      }

      // Step 7: Validate location ID matches location type
      if (data.locationType && data.locationId) {
        await this.validation.validateLocationId(data.locationType as any, data.locationId);
      }

      // Step 8: Check for duplicate check-in (warn only, don't block)
      try {
        await this.validation.validateNoDuplicateCheckIn(
          data.studentId,
          data.schoolId,
          data.locationType as any,
        );
      } catch (error) {
        // Log warning but allow check-in (student might be moving between locations)
        this.logger.warn(`Duplicate check-in warning: ${error.message}. Allowing check-in anyway.`);
      }

      // Step 9: Generate new session ID
      const sessionId = uuidv4();

      // Step 10: Create check-in record
      const checkIn = await this.repository.createCheckIn(
        {
          sessionId,
          studentId: data.studentId,
          schoolId: data.schoolId,
          locationType: data.locationType as any,
          locationId: data.locationId,
          locationName: data.locationName,
          method: data.method as any,
          deviceId: data.deviceId,
          recordedBy: currentUserId,
          status: data.status as any,
          timestamp: data.timestamp || new Date(),
          eventType: AttendanceEventType.CheckIn,
          isDeleted: false,
          students: { connect: { id: data.studentId } },
          schools: { connect: { id: data.schoolId } },
          ...(data.deviceId && { devices: { connect: { id: data.deviceId } } }),
          ...(currentUserId && { recorder: { connect: { id: currentUserId } } }),
        } as any,
        tx,
      );

      await this.countersService.incrementCounters(
        data.schoolId,
        'attendance',
        this.getCounterChanges(checkIn, 1),
        'list',
        tx as any,
      );

      this.logger.log(
        `Check-in created: ${checkIn.id}, session: ${sessionId}, location: ${data.locationType}`,
      );

      // Send notification for late or absent status (non-blocking)
      if (data.status === 'Late' || data.status === 'Absent') {
        this.sendAttendanceNotification(checkIn, student, data.status).catch((error) => {
          this.logger.warn(`Failed to send attendance notification: ${error.message}`);
        });
      }

      // Send check-in notification to parents (non-blocking)
      this.sendCheckInNotification(checkIn, student, data.locationType, data.locationName).catch(
        (error) => {
          this.logger.warn(`Failed to send check-in notification: ${error.message}`);
        },
      );

      return checkIn;
    });
  }

  /**
   * Send attendance notification to student and parents
   */
  private async sendAttendanceNotification(
    attendance: Attendance,
    student: { id: string; classId?: string | null },
    status: string,
  ): Promise<void> {
    // Fetch student info with class
    const studentInfo = await this.prisma.students.findUnique({
      where: { id: student.id },
      include: {
        users: { select: { id: true, fullName: true } },
        classes: { select: { name: true } },
      },
    });

    if (!studentInfo?.users) return;

    const studentUserId = studentInfo.users.id;
    const studentName = studentInfo.users.fullName || 'Student';
    const className = studentInfo.classes?.name || 'Class';

    if (status === 'Absent') {
      await this.notificationEvents.onStudentAbsent({
        studentId: student.id,
        studentUserId,
        studentName,
        date: attendance.timestamp,
        className,
        attendanceId: attendance.id,
      });
    } else if (status === 'Late') {
      await this.notificationEvents.onStudentLate({
        studentId: student.id,
        studentUserId,
        studentName,
        date: attendance.timestamp,
        className,
        attendanceId: attendance.id,
      });
    }
  }

  /**
   * Send check-in notification to parents (student arrived)
   */
  private async sendCheckInNotification(
    attendance: Attendance,
    student: { id: string },
    locationType?: string,
    locationName?: string,
  ): Promise<void> {
    const studentInfo = await this.prisma.students.findUnique({
      where: { id: student.id },
      include: {
        users: { select: { id: true, fullName: true } },
      },
    });

    if (!studentInfo?.users) return;

    await this.notificationEvents.onStudentCheckedIn({
      studentId: student.id,
      studentUserId: studentInfo.users.id,
      studentName: studentInfo.users.fullName || 'Student',
      timestamp: attendance.timestamp,
      locationType: locationType || 'School',
      locationName,
      attendanceId: attendance.id,
    });
  }

  /**
   * Send check-out notification to parents (student left)
   */
  private async sendCheckOutNotification(
    attendance: Attendance,
    studentId: string,
    locationType?: string | null,
    locationName?: string | null,
    duration?: number,
  ): Promise<void> {
    const studentInfo = await this.prisma.students.findUnique({
      where: { id: studentId },
      include: {
        users: { select: { id: true, fullName: true } },
      },
    });

    if (!studentInfo?.users) return;

    await this.notificationEvents.onStudentCheckedOut({
      studentId,
      studentUserId: studentInfo.users.id,
      studentName: studentInfo.users.fullName || 'Student',
      timestamp: attendance.timestamp,
      locationType: locationType || 'School',
      locationName: locationName || undefined,
      attendanceId: attendance.id,
      duration,
    });
  }

  // =========================================================================
  // CHECK-OUT OPERATIONS (END SESSION)
  // =========================================================================

  /**
   * Create a check-out event (end of session)
   *
   * **Transaction Flow**:
   * 1. Validate session exists (check-in must exist)
   * 2. Validate no duplicate check-out
   * 3. Validate session integrity (same student, school)
   * 4. Validate check-out time is after check-in
   * 5. Create check-out record
   * 6. All in one transaction (atomic)
   *
   * **Real-Time**: This triggers WebSocket broadcast (handled by gateway)
   *
   * @param sessionId - Session ID from check-in
   * @param data - Check-out data
   * @param currentUserId - User ID creating the record
   * @returns Created check-out record
   *
   * @throws BadRequestException if check-in doesn't exist
   * @throws ConflictException if check-out already exists
   *
   * @example
   * ```typescript
   * const checkOut = await service.checkOut(sessionId, {
   *   studentId: '123',
   *   schoolId: '456',
   *   method: RecordingMethod.NFC,
   *   deviceId: '789',
   * }, userId);
   * ```
   */
  async checkOut(
    sessionId: string,
    data: {
      studentId: string;
      schoolId: string;
      method?: string;
      deviceId?: string;
      timestamp?: Date;
    },
    currentUserId: string,
  ): Promise<Attendance> {
    this.logger.log(`Creating check-out for session ${sessionId}`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate check-in exists
      const checkIn = await this.validation.validateCheckInExists(sessionId);

      // Step 2: Validate no existing check-out
      await this.validation.validateNoExistingCheckOut(sessionId);

      // Step 3: Validate session integrity (same student, school)
      await this.validation.validateSessionIntegrity(sessionId, data.studentId, data.schoolId);

      // Step 4: Validate user has access to school
      await this.validation.validateUserSchoolAccess(currentUserId, data.schoolId);

      // Step 5: Validate device if provided
      if (data.deviceId) {
        await this.validation.validateDeviceExists(data.deviceId, data.schoolId);
      }

      // Step 6: Validate check-out time is after check-in
      const checkOutTime = data.timestamp || new Date();
      await this.validation.validateCheckOutTime(sessionId, checkOutTime);

      // Step 7: Create check-out record (inherit location from check-in)
      const checkOut = await this.repository.createCheckOut(
        sessionId,
        {
          sessionId,
          studentId: data.studentId,
          schoolId: data.schoolId,
          locationType: checkIn.locationType,
          locationId: checkIn.locationId,
          locationName: checkIn.locationName,
          method: data.method as any,
          deviceId: data.deviceId,
          recordedBy: currentUserId,
          timestamp: checkOutTime,
          eventType: AttendanceEventType.CheckOut,
          isDeleted: false,
          students: { connect: { id: data.studentId } },
          schools: { connect: { id: data.schoolId } },
          ...(data.deviceId && { devices: { connect: { id: data.deviceId } } }),
          ...(currentUserId && { recorder: { connect: { id: currentUserId } } }),
        } as any,
        tx,
      );

      await this.countersService.incrementCounters(
        data.schoolId,
        'attendance',
        this.getCounterChanges(checkOut, 1),
        'list',
        tx as any,
      );

      // Calculate duration for logging
      const durationMs = checkOutTime.getTime() - checkIn.timestamp.getTime();
      const durationMinutes = Math.round(durationMs / 1000 / 60);

      this.logger.log(
        `Check-out created: ${checkOut.id}, session: ${sessionId}, duration: ${durationMinutes} minutes`,
      );

      // Send check-out notification to parents (non-blocking)
      this.sendCheckOutNotification(
        checkOut,
        data.studentId,
        checkIn.locationType,
        checkIn.locationName,
        durationMinutes,
      ).catch((error) => {
        this.logger.warn(`Failed to send check-out notification: ${error.message}`);
      });

      return checkOut;
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update attendance record
   *
   * **Important**: Cannot change core fields (sessionId, eventType, studentId, schoolId)
   * Can update: timestamp, status, location, method, device
   *
   * **Transaction**: Wrapped in transaction for safety
   *
   * @param id - Attendance record ID
   * @param data - Update data
   * @param currentUserId - User ID updating the record
   * @param schoolId - School ID (for validation)
   * @returns Updated attendance record
   *
   * @throws NotFoundException if attendance doesn't exist
   * @throws BadRequestException if trying to update deleted record
   */
  async update(
    id: string,
    data: {
      timestamp?: Date;
      status?: string;
      locationType?: string;
      locationId?: string;
      locationName?: string;
      method?: string;
      deviceId?: string;
    },
    currentUserId: string,
    schoolId?: string,
  ): Promise<Attendance> {
    this.logger.log(`Updating attendance record: ${id}`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate attendance exists
      await this.validation.validateExists(id);

      // Step 2: Validate not deleted
      await this.validation.validateNotDeleted(id);

      // Step 3: Validate user has access
      if (schoolId) {
        await this.validation.validateUserSchoolAccess(currentUserId, schoolId);
      }

      // Step 4: Validate device if changing
      if (data.deviceId && schoolId) {
        await this.validation.validateDeviceExists(data.deviceId, schoolId);
      }

      // Step 5: Validate location if changing
      if (data.locationType) {
        this.validation.validateLocationType(data.locationType);

        if (data.locationId) {
          await this.validation.validateLocationId(data.locationType as any, data.locationId);
        }
      }

      // Step 6: Update record
      const currentAttendance = await this.repository.findById(id, false, tx);
      const updated = await this.repository.update(
        id,
        {
          ...(data.timestamp && { timestamp: data.timestamp }),
          ...(data.status && { status: data.status as any }),
          ...(data.locationType && { locationType: data.locationType as any }),
          ...(data.locationId !== undefined && { locationId: data.locationId }),
          ...(data.locationName !== undefined && { locationName: data.locationName }),
          ...(data.method && { method: data.method as any }),
          ...(data.deviceId !== undefined && {
            devices: data.deviceId ? { connect: { id: data.deviceId } } : { disconnect: true },
          }),
          updatedAt: new Date(),
        },
        tx,
      );

      if (currentAttendance && data.status && currentAttendance.status !== data.status) {
        await this.countersService.transitionStatus(
          currentAttendance.schoolId,
          'attendance',
          String(currentAttendance.status),
          String(data.status),
          'list',
          tx as any,
        );
      }

      this.logger.log(`Attendance record updated: ${id}`);

      return updated;
    });
  }

  // =========================================================================
  // SOFT DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete attendance record
   *
   * **Important**: This is soft delete, data is not lost
   * Use restore() to recover the record
   *
   * **Transaction**: Wrapped in transaction for safety
   *
   * @param id - Attendance record ID
   * @param currentUserId - User ID deleting the record
   * @param schoolId - School ID (for validation)
   * @returns Soft-deleted attendance record
   *
   * @throws NotFoundException if attendance doesn't exist
   * @throws BadRequestException if already deleted
   */
  async remove(id: string, currentUserId: string, schoolId?: string): Promise<Attendance> {
    this.logger.log(`Soft deleting attendance record: ${id}`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate attendance exists
      await this.validation.validateExists(id);

      // Step 2: Validate not already deleted
      await this.validation.validateNotDeleted(id);

      // Step 3: Validate user has access
      if (schoolId) {
        await this.validation.validateUserSchoolAccess(currentUserId, schoolId);
      }

      // Step 4: Soft delete
      const currentAttendance = await this.repository.findById(id, false, tx);
      const deleted = await this.repository.softDelete(id, currentUserId, tx);

      if (currentAttendance) {
        await this.countersService.incrementCounters(
          currentAttendance.schoolId,
          'attendance',
          this.getCounterChanges(currentAttendance, -1),
          'list',
          tx as any,
        );
      }

      this.logger.log(`Attendance record soft deleted: ${id}`);

      return deleted;
    });
  }

  /**
   * Restore soft-deleted attendance record
   *
   * **Admin Only**: Only admins can restore deleted records
   *
   * @param id - Attendance record ID
   * @param currentUserId - User ID restoring the record
   * @param schoolId - School ID (for validation)
   * @returns Restored attendance record
   *
   * @throws NotFoundException if attendance doesn't exist
   * @throws BadRequestException if not deleted
   */
  async restore(id: string, currentUserId: string, schoolId?: string): Promise<Attendance> {
    this.logger.log(`Restoring attendance record: ${id}`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate attendance exists
      await this.validation.validateExists(id, true); // Include deleted

      // Step 2: Validate is deleted (can only restore deleted records)
      await this.validation.validateIsDeleted(id);

      // Step 3: Validate user has access
      if (schoolId) {
        await this.validation.validateUserSchoolAccess(currentUserId, schoolId);
      }

      // Step 4: Restore
      const restored = await this.repository.restore(id, tx);

      await this.countersService.incrementCounters(
        restored.schoolId,
        'attendance',
        this.getCounterChanges(restored, 1),
        'list',
        tx as any,
      );

      this.logger.log(`Attendance record restored: ${id}`);

      return restored;
    });
  }

  // =========================================================================
  // HARD DELETE OPERATIONS (ADMIN ONLY - PERMANENT)
  // =========================================================================

  /**
   * Hard delete attendance record (PERMANENT)
   *
   * **WARNING**: This is irreversible! Data will be lost forever.
   * **Admin Only**: Only superadmin/IT support can hard delete
   *
   * @param id - Attendance record ID
   * @param currentUserId - User ID deleting the record
   * @returns Deleted attendance record
   *
   * @throws NotFoundException if attendance doesn't exist
   */
  async hardDelete(id: string, currentUserId: string): Promise<Attendance> {
    this.logger.warn(`HARD DELETING attendance record: ${id} - IRREVERSIBLE!`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate attendance exists (include deleted)
      await this.validation.validateExists(id, true);

      // Step 2: Hard delete (permanent)
      const currentAttendance = await this.repository.findById(id, true, tx);
      const deleted = await this.repository.hardDelete(id, tx);

      if (currentAttendance && !currentAttendance.isDeleted) {
        await this.countersService.incrementCounters(
          currentAttendance.schoolId,
          'attendance',
          this.getCounterChanges(currentAttendance, -1),
          'list',
          tx as any,
        );
      }

      this.logger.warn(`Attendance record PERMANENTLY DELETED: ${id} by user ${currentUserId}`);

      return deleted;
    });
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk create check-in records
   *
   * **Use Case**: Teacher marks attendance for entire class at once
   *
   * **Performance**: Creates all records in single transaction
   * **Validation**: Validates all records before creating any
   *
   * @param records - Array of check-in data
   * @param currentUserId - User ID creating the records
   * @returns Array of created check-in records
   *
   * @throws BadRequestException if any validation fails
   *
   * @example
   * ```typescript
   * const checkIns = await service.bulkCheckIn([
   *   { studentId: '1', schoolId: 'school1', locationType: 'Class' },
   *   { studentId: '2', schoolId: 'school1', locationType: 'Class' },
   * ], userId);
   * ```
   */
  async bulkCheckIn(
    records: Array<{
      studentId: string;
      schoolId: string;
      locationType?: string;
      locationId?: string;
      timetableId?: string;
      locationName?: string;
      method?: string;
      deviceId?: string;
      status?: string;
      timestamp?: Date;
    }>,
    currentUserId: string,
  ): Promise<Attendance[]> {
    this.logger.log(`Bulk creating ${records.length} check-in records`);

    // Validate bulk size (DoS protection)
    this.validation.validateBulkIds(
      records.map((_, i) => i.toString()),
      1000,
    );

    if (records.length === 0) {
      return [];
    }

    return this.prisma.$transaction(async (tx) => {
      const schoolIds = [...new Set(records.map((record) => record.schoolId))];
      const studentIds = [...new Set(records.map((record) => record.studentId))];
      const sessionIds: string[] = [];

      for (const schoolId of schoolIds) {
        await this.validation.validateSchoolExists(schoolId);
        await this.validation.validateUserSchoolAccess(currentUserId, schoolId);
      }

      const students = await tx.students.findMany({
        where: { id: { in: studentIds } },
        select: { id: true, schoolId: true, status: true },
      });
      const studentsById = new Map(students.map((student) => [student.id, student]));

      for (const data of records) {
        const student = studentsById.get(data.studentId);
        if (!student) {
          throw new NotFoundException(`Student with ID "${data.studentId}" not found`);
        }
        if (student.status !== 'Active') {
          throw new BadRequestException(`Student "${data.studentId}" is not active`);
        }
        if (student.schoolId !== data.schoolId) {
          throw new BadRequestException(
            `Student "${data.studentId}" does not belong to school "${data.schoolId}"`,
          );
        }

        if (data.locationType) {
          this.validation.validateLocationType(data.locationType);
        }
        if (data.locationType && data.locationId) {
          await this.validation.validateLocationId(data.locationType as any, data.locationId);
        }
        if (data.deviceId) {
          await this.validation.validateDeviceExists(data.deviceId, data.schoolId);
        }
      }

      // Class bulk attendance must be logically unique per (school, class, student, day).
      // This prevents accidental duplicate submissions of the same class session/day.
      const classRecords = records.filter((record) => record.locationType === 'Class');
      if (classRecords.length > 0) {
        const missingClassId = classRecords.find((record) => !record.locationId);
        if (missingClassId) {
          throw new BadRequestException(
            'Class bulk attendance requires class locationId for each record',
          );
        }

        const classStudentIds = [...new Set(classRecords.map((record) => record.studentId))];
        const classSchoolIds = [...new Set(classRecords.map((record) => record.schoolId))];
        const classIds = [...new Set(classRecords.map((record) => record.locationId!))];
        const timetableIds = [
          ...new Set(
            classRecords
              .map((record) => record.timetableId)
              .filter((id): id is string => Boolean(id)),
          ),
        ];
        const dayKeys = [
          ...new Set(
            classRecords.map((record) =>
              this.normalizeAttendanceDate(record.timestamp || new Date()).toISOString(),
            ),
          ),
        ];

        const existingClassAttendance = await tx.attendance.findMany({
          where: {
            schoolId: { in: classSchoolIds },
            studentId: { in: classStudentIds },
            locationType: 'Class',
            locationId: { in: classIds },
            eventType: AttendanceEventType.CheckIn,
            isDeleted: false,
            attendanceDate: { in: dayKeys.map((date) => new Date(date)) },
            ...(timetableIds.length > 0
              ? {
                  OR: [
                    { timetableId: { in: timetableIds } },
                    { timetableId: null, locationId: { in: classIds } },
                  ],
                }
              : {}),
          },
          select: {
            schoolId: true,
            studentId: true,
            locationId: true,
            timetableId: true,
            attendanceDate: true,
          },
        });

        const existingKeys = new Set(
          existingClassAttendance.map((item) =>
            this.getClassAttendanceKey(
              item.schoolId,
              item.studentId,
              item.timetableId || item.locationId || '',
              item.attendanceDate || new Date(),
            ),
          ),
        );

        const duplicates = classRecords.filter((record) => {
          const key = this.getClassAttendanceKey(
            record.schoolId,
            record.studentId,
            record.timetableId || record.locationId || '',
            this.normalizeAttendanceDate(record.timestamp || new Date()),
          );
          return existingKeys.has(key);
        });

        if (duplicates.length > 0) {
          throw new ConflictException(
            'Class attendance for this class/date already exists for one or more students. Duplicate submission is not allowed.',
          );
        }
      }

      const createInput: Prisma.AttendanceCreateManyInput[] = records.map((record) => {
        const sessionId = uuidv4();
        sessionIds.push(sessionId);
        const attendanceDate = this.normalizeAttendanceDate(record.timestamp || new Date());

        return {
          sessionId,
          studentId: record.studentId,
          schoolId: record.schoolId,
          contextType: record.locationType === 'Class' ? 'CLASS_SESSION' : 'DAILY_MOVEMENT',
          timetableId: record.locationType === 'Class' ? record.timetableId : undefined,
          locationType: record.locationType as any,
          locationId: record.locationId,
          locationName: record.locationName,
          method: (record.method as any) || 'Manual',
          deviceId: record.deviceId,
          recordedBy: currentUserId,
          status: (record.status as any) || 'Present',
          timestamp: record.timestamp || new Date(),
          attendanceDate,
          eventType: AttendanceEventType.CheckIn,
          isDeleted: false,
        };
      });

      await this.repository.createMany(createInput, tx);

      const createdRecords = await this.repository.findMany(
        {
          sessionId: { in: sessionIds },
          eventType: AttendanceEventType.CheckIn,
        },
        undefined,
        undefined,
        { timestamp: 'desc' },
        false,
        tx,
      );

      const countersBySchool = new Map<string, Record<string, number>>();
      for (const record of createdRecords) {
        const current = countersBySchool.get(record.schoolId) || {};
        const changes = this.getCounterChanges(record, 1);
        for (const [key, delta] of Object.entries(changes)) {
          current[key] = (current[key] ?? 0) + delta;
        }
        countersBySchool.set(record.schoolId, current);
      }

      for (const [schoolId, changes] of countersBySchool.entries()) {
        await this.countersService.incrementCounters(
          schoolId,
          'attendance',
          changes,
          'list',
          tx as any,
        );
      }

      for (const checkIn of createdRecords) {
        const student = studentsById.get(checkIn.studentId);
        if (!student) continue;

        if (checkIn.status === 'Late' || checkIn.status === 'Absent') {
          this.sendAttendanceNotification(checkIn, student as any, String(checkIn.status)).catch(
            (error) => {
              this.logger.warn(`Failed to send attendance notification: ${error.message}`);
            },
          );
        }

        // Skip per-student "arrived" notifications for class bulk marking to avoid notification storms.
        if (checkIn.locationType !== 'Class') {
          this.sendCheckInNotification(
            checkIn,
            student as any,
            checkIn.locationType || undefined,
            checkIn.locationName || undefined,
          ).catch((error) => {
            this.logger.warn(`Failed to send check-in notification: ${error.message}`);
          });
        }
      }

      this.logger.log(
        `Bulk check-in completed: ${createdRecords.length}/${records.length} successful`,
      );

      return createdRecords;
    });
  }

  /**
   * Bulk soft delete attendance records
   *
   * **Admin Only**: Only admins can bulk delete
   *
   * **Performance**: Deletes all records in single transaction
   *
   * @param ids - Array of attendance record IDs
   * @param currentUserId - User ID deleting the records
   * @returns Count of deleted records
   *
   * @throws BadRequestException if validation fails
   */
  async bulkSoftDelete(ids: string[], currentUserId: string): Promise<Prisma.BatchPayload> {
    this.logger.log(`Bulk soft deleting ${ids.length} attendance records`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate bulk IDs
      this.validation.validateBulkIds(ids);

      // Step 2: Validate all records exist
      await this.validation.validateBulkExists(ids);

      // Step 3: Bulk soft delete
      const currentAttendances = await this.repository.findMany(
        { id: { in: ids } },
        undefined,
        undefined,
        undefined,
        false,
        tx,
      );
      const result = await this.repository.bulkSoftDelete(ids, currentUserId, tx);

      if (currentAttendances.length > 0) {
        const changes = currentAttendances.reduce<Record<string, number>>((acc, attendance) => {
          const counters = this.getCounterChanges(attendance, -1);
          for (const [key, delta] of Object.entries(counters)) {
            acc[key] = (acc[key] ?? 0) + delta;
          }
          return acc;
        }, {});

        await this.countersService.incrementCounters(
          currentAttendances[0].schoolId,
          'attendance',
          changes,
          'list',
          tx as any,
        );
      }

      this.logger.log(`Bulk soft delete completed: ${result.count} records deleted`);

      return result;
    });
  }

  // =========================================================================
  // UTILITY METHODS
  // =========================================================================

  /**
   * Get session details (check-in + check-out if exists)
   *
   * **Use Case**: Show complete session history for student
   *
   * @param sessionId - Session ID
   * @returns Object with check-in and optional check-out
   */
  async getSessionDetails(sessionId: string): Promise<{
    checkIn: Attendance | null;
    checkOut: Attendance | null;
    duration: number | null; // in minutes
    isActive: boolean;
  }> {
    const [checkIn, checkOut] = await Promise.all([
      this.repository.findCheckInBySessionId(sessionId),
      this.repository.findCheckOutBySessionId(sessionId),
    ]);

    let duration: number | null = null;
    if (checkIn && checkOut) {
      const durationMs = checkOut.timestamp.getTime() - checkIn.timestamp.getTime();
      duration = Math.round(durationMs / 1000 / 60); // minutes
    }

    return {
      checkIn,
      checkOut,
      duration,
      isActive: !!(checkIn && !checkOut), // Has check-in but no check-out
    };
  }

  private getCounterChanges(attendance: Attendance, delta: number): Record<string, number> {
    const changes: Record<string, number> = {
      total: delta,
      [String(attendance.eventType).toLowerCase()]: delta,
    };

    if (attendance.status) {
      changes[String(attendance.status).toLowerCase()] = delta;
    }

    return changes;
  }

  private normalizeAttendanceDate(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }

  private getClassAttendanceKey(
    schoolId: string,
    studentId: string,
    classId: string,
    attendanceDate: Date,
  ): string {
    return `${schoolId}|${classId}|${studentId}|${this.normalizeAttendanceDate(attendanceDate).toISOString()}`;
  }
}
