import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';
import { AttendanceConcurrencyService } from './attendance-concurrency.service';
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
    private readonly placementService: StudentCurrentPlacementService,
    private readonly concurrency: AttendanceConcurrencyService,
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
      timetableId?: string;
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

    const eventTimestamp = data.timestamp || new Date();

    return this.prisma.$transaction(async (tx) => {
      await this.concurrency.lockStudentsForUpdate(tx, [data.studentId], data.schoolId);

      // Step 1: Validate student exists and is active
      const student = await this.validation.validateStudentExists(data.studentId, tx);

      // Step 2: Validate school exists
      await this.validation.validateSchoolExists(data.schoolId, tx);

      // Step 3: Validate student belongs to school (multi-tenancy)
      await this.validation.validateStudentBelongsToSchool(data.studentId, data.schoolId, tx);

      // Step 4: Validate user has access to school
      await this.validation.validateUserSchoolAccess(currentUserId, data.schoolId, tx);

      // Step 5: Validate device if provided
      let deviceLocation: { locationType: string | null; locationId: string | null } | null = null;
      if (data.deviceId) {
        deviceLocation = await this.validation.validateDeviceExists(
          data.deviceId,
          data.schoolId,
          tx,
        );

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
        await this.validation.validateLocationId(data.locationType as any, data.locationId, tx);
      }

      // Step 8: Resolve immutable academic context and enforce class ownership.
      const academicContext = await this.resolveAcademicContext(
        data,
        currentUserId,
        tx,
        eventTimestamp,
      );

      // Step 9: Same-location duplicate is a conflict. Different locations are
      // still allowed for the existing movement workflow.
      await this.validation.validateNoDuplicateCheckIn(
        data.studentId,
        data.schoolId,
        data.locationType as any,
        tx,
        data.locationId,
      );

      // Step 10: Generate new session ID
      const sessionId = uuidv4();

      // Step 11: Create check-in record
      let checkIn: Attendance;
      try {
        checkIn = await this.repository.createCheckIn(
          {
            sessionId,
            studentId: data.studentId,
            schoolId: data.schoolId,
            contextType: academicContext.contextType,
            timetableId: academicContext.timetableId,
            attendanceDate: this.normalizeAttendanceDate(eventTimestamp),
            academicYearId: academicContext.academicYearId,
            gradeLevelId: academicContext.gradeLevelId,
            classId: academicContext.classId,
            locationType: data.locationType as any,
            locationId: data.locationId,
            locationName: data.locationName,
            method: data.method as any,
            deviceId: data.deviceId,
            recordedBy: currentUserId,
            status: data.status as any,
            timestamp: eventTimestamp,
            eventType: AttendanceEventType.CheckIn,
            isDeleted: false,
          } as any,
          tx,
        );
      } catch (error) {
        this.throwAttendanceConflict(error);
      }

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
      await this.concurrency.lockStudentsForUpdate(tx, [data.studentId], data.schoolId);

      // Step 1: Validate check-in exists
      const checkIn = await this.validation.validateCheckInExists(sessionId, tx);

      // Step 2: Validate no existing check-out
      await this.validation.validateNoExistingCheckOut(sessionId, tx);

      // Step 3: Validate session integrity (same student, school)
      await this.validation.validateSessionIntegrity(sessionId, data.studentId, data.schoolId, tx);

      // Step 4: Validate user has access to school
      await this.validation.validateUserSchoolAccess(currentUserId, data.schoolId, tx);

      // Step 5: Validate device if provided
      if (data.deviceId) {
        await this.validation.validateDeviceExists(data.deviceId, data.schoolId, tx);
      }

      // Step 6: Validate check-out time is after check-in
      const checkOutTime = data.timestamp || new Date();
      await this.validation.validateCheckOutTime(sessionId, checkOutTime, tx);

      // Step 7: Create check-out record (inherit location from check-in)
      let checkOut: Attendance;
      try {
        checkOut = await this.repository.createCheckOut(
          sessionId,
          {
            sessionId,
            studentId: data.studentId,
            schoolId: data.schoolId,
            contextType: checkIn.contextType,
            timetableId: checkIn.timetableId,
            attendanceDate: checkIn.attendanceDate,
            academicYearId: checkIn.academicYearId,
            gradeLevelId: checkIn.gradeLevelId,
            classId: checkIn.classId,
            locationType: checkIn.locationType,
            locationId: checkIn.locationId,
            locationName: checkIn.locationName,
            method: data.method as any,
            deviceId: data.deviceId,
            recordedBy: currentUserId,
            timestamp: checkOutTime,
            eventType: AttendanceEventType.CheckOut,
            isDeleted: false,
          } as any,
          tx,
        );
      } catch (error) {
        this.throwAttendanceConflict(error);
      }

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
      let currentAttendance = await this.repository.findById(id, false, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      await this.concurrency.lockStudentsForUpdate(tx, [currentAttendance.studentId], currentAttendance.schoolId);
      currentAttendance = await this.repository.findById(id, false, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      if (
        currentAttendance.eventType === AttendanceEventType.CheckIn &&
        (data.locationType || data.locationId)
      ) {
        await this.validation.validateNoDuplicateCheckIn(
          currentAttendance.studentId,
          currentAttendance.schoolId,
          (data.locationType as any) || currentAttendance.locationType || undefined,
          tx,
          data.locationId !== undefined
            ? data.locationId
            : currentAttendance.locationId || undefined,
          currentAttendance.id,
        );
      }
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
      let currentAttendance = await this.repository.findById(id, false, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      await this.concurrency.lockStudentsForUpdate(tx, [currentAttendance.studentId], currentAttendance.schoolId);
      currentAttendance = await this.repository.findById(id, false, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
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
      let currentAttendance = await this.repository.findById(id, true, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      await this.concurrency.lockStudentsForUpdate(tx, [currentAttendance.studentId], currentAttendance.schoolId);
      currentAttendance = await this.repository.findById(id, true, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      if (currentAttendance.eventType === AttendanceEventType.CheckIn) {
        await this.validation.validateNoDuplicateCheckIn(
          currentAttendance.studentId,
          currentAttendance.schoolId,
          currentAttendance.locationType || undefined,
          tx,
          currentAttendance.locationId || undefined,
          currentAttendance.id,
        );
      }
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
  async hardDelete(id: string, currentUserId: string, schoolId?: string): Promise<Attendance> {
    this.logger.warn(`HARD DELETING attendance record: ${id} - IRREVERSIBLE!`);

    return this.prisma.$transaction(async (tx) => {
      // Step 1: Validate attendance exists (include deleted)
      await this.validation.validateExists(id, true);

      // Step 2: Hard delete (permanent)
      let currentAttendance = await this.repository.findById(id, true, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
      await this.concurrency.lockStudentsForUpdate(tx, [currentAttendance.studentId], currentAttendance.schoolId);
      currentAttendance = await this.repository.findById(id, true, tx);
      if (!currentAttendance || (schoolId && currentAttendance.schoolId !== schoolId)) {
        throw new NotFoundException(`Attendance record with ID "${id}" not found`);
      }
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
        await this.validation.validateSchoolExists(schoolId, tx);
        await this.validation.validateUserSchoolAccess(currentUserId, schoolId, tx);
      }

      const students = await tx.students.findMany({
        where: { id: { in: studentIds } },
        select: { id: true, schoolId: true, status: true },
      });
      const studentsById = new Map(students.map((student) => [student.id, student]));
      const academicContexts = new Map<
        number,
        Awaited<ReturnType<AttendanceService['resolveAcademicContext']>>
      >();

      // Lock all students once, in a stable global order. The partial unique
      // index protects class obligations; the shared row lock also makes daily
      // movement duplicate checks deterministic across application instances.
      for (const schoolId of schoolIds) {
        await this.concurrency.lockStudentsForUpdate(
          tx,
          records.filter((record) => record.schoolId === schoolId).map((r) => r.studentId),
          schoolId,
        );
      }

      for (const [index, data] of records.entries()) {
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
          await this.validation.validateLocationId(data.locationType as any, data.locationId, tx);
        }
        if (data.deviceId) {
          await this.validation.validateDeviceExists(data.deviceId, data.schoolId, tx);
        }

        const context = await this.resolveAcademicContext(
          data,
          currentUserId,
          tx,
          data.timestamp || new Date(),
        );
        academicContexts.set(index, context);
        if (data.locationType !== 'Class') {
          await this.validation.validateNoDuplicateCheckIn(
            data.studentId,
            data.schoolId,
            data.locationType as any,
            tx,
            data.locationId,
          );
        }
      }

      const classRecords = records.filter((record) => record.locationType === 'Class');
      if (classRecords.length > 0) {
        const keys = classRecords.map((record) => {
          const context = academicContexts.get(records.indexOf(record));
          return `${context?.academicYearId}|${context?.classId}|${record.studentId}|${this.normalizeAttendanceDate(record.timestamp || new Date()).toISOString()}`;
        });
        if (new Set(keys).size !== keys.length) {
          throw new ConflictException(
            'Duplicate class attendance entries were submitted in one request',
          );
        }
        const existing = await tx.attendance.findMany({
          where: {
            OR: classRecords.map((record) => {
              const context = academicContexts.get(records.indexOf(record))!;
              return {
                schoolId: record.schoolId,
                academicYearId: context.academicYearId,
                classId: context.classId!,
                studentId: record.studentId,
                attendanceDate: this.normalizeAttendanceDate(record.timestamp || new Date()),
                contextType: 'CLASS_SESSION',
                eventType: AttendanceEventType.CheckIn,
                isDeleted: false,
              };
            }),
          },
          select: { id: true },
        });
        if (existing.length) {
          throw new ConflictException(
            'Class attendance for this student/class/date already exists',
          );
        }
      }

      const createInput: Prisma.AttendanceCreateManyInput[] = records.map((record, index) => {
        const sessionId = uuidv4();
        sessionIds.push(sessionId);
        const attendanceDate = this.normalizeAttendanceDate(record.timestamp || new Date());
        const context = academicContexts.get(index)!;

        return {
          sessionId,
          studentId: record.studentId,
          schoolId: record.schoolId,
          contextType: context.contextType,
          timetableId: context.timetableId,
          academicYearId: context.academicYearId,
          gradeLevelId: context.gradeLevelId,
          classId: context.classId,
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

      try {
        await this.repository.createMany(createInput, tx);
      } catch (error: any) {
        this.throwAttendanceConflict(error);
      }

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

  private async resolveAcademicContext(
    data: {
      studentId: string;
      schoolId: string;
      locationType?: string;
      locationId?: string;
      timetableId?: string;
    },
    currentUserId: string,
    tx: any,
    timestamp: Date,
  ): Promise<{
    contextType: 'DAILY_MOVEMENT' | 'CLASS_SESSION';
    timetableId?: string;
    academicYearId: string;
    gradeLevelId: string;
    classId: string | null;
  }> {
    const placement = await this.placementService.getForDate(
      data.studentId,
      data.schoolId,
      timestamp,
      tx,
    );
    if (!placement) {
      throw new BadRequestException(
        'Student has no active school enrollment and authoritative placement for the attendance date',
      );
    }

    if (data.locationType !== 'Class') {
      return {
        contextType: 'DAILY_MOVEMENT',
        academicYearId: placement.academicYearId,
        gradeLevelId: placement.gradeLevelId,
        classId: placement.classId,
      };
    }

    if (!data.locationId) {
      throw new BadRequestException('Class attendance requires a class locationId');
    }
    const classRecord = await tx.classes.findFirst({
      where: { id: data.locationId, schoolId: data.schoolId, isDeleted: false },
      select: { id: true, gradeLevelId: true },
    });
    if (!classRecord) throw new NotFoundException('Class not found in the selected school');

    let timetable: {
      id: string;
      classId: string | null;
      academicYearId: string | null;
      teacherId: string | null;
    } | null = null;
    if (data.timetableId) {
      timetable = await tx.timetables.findFirst({
        where: { id: data.timetableId, schoolId: data.schoolId },
        select: { id: true, classId: true, academicYearId: true, teacherId: true },
      });
      if (!timetable)
        throw new NotFoundException('Timetable session not found in the selected school');
      if (timetable.classId !== classRecord.id) {
        throw new BadRequestException('Timetable session does not belong to the selected class');
      }
    }

    const actor = await tx.users.findUnique({
      where: { id: currentUserId },
      select: { roles: { select: { name: true } } },
    });
    if (actor?.roles?.name === 'Teacher') {
      if (!timetable || timetable.teacherId !== currentUserId) {
        throw new ForbiddenException(
          'Teacher does not have access to this class attendance session',
        );
      }
    }

    if (
      placement.classId !== classRecord.id ||
      placement.gradeLevelId !== classRecord.gradeLevelId
    ) {
      throw new BadRequestException(
        'Student was not enrolled in the selected class on the attendance date',
      );
    }
    if (timetable?.academicYearId && timetable.academicYearId !== placement.academicYearId) {
      throw new BadRequestException('Timetable academic year does not match student enrollment');
    }

    return {
      contextType: 'CLASS_SESSION',
      timetableId: timetable?.id,
      academicYearId: timetable?.academicYearId || placement.academicYearId,
      gradeLevelId: classRecord.gradeLevelId,
      classId: classRecord.id,
    };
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

  private throwAttendanceConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const metadata = error.meta ?? {};
      const metadataText = (value: unknown): string => {
        if (typeof value === 'string') return value;
        if (Array.isArray(value))
          return value.filter((item): item is string => typeof item === 'string').join(',');
        return '';
      };
      const target = metadataText(metadata.target);
      const constraint = metadataText(metadata.constraint);
      const message = `${target} ${constraint} ${error.message}`;
      const knownAttendanceConstraint = [
        'uq_attendance_class_snapshot_checkin',
        'uq_attendance_session_event',
        'unique_attendance_class_session',
        'uniq_attendance_source_device_event',
      ].some((name) => message.includes(name));

      if (knownAttendanceConstraint) {
        throw new ConflictException('Attendance session conflicts with an existing active event');
      }
    }

    throw error;
  }
}
