import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AttendanceRepository } from '../repositories/attendance.repository';
import { AttendanceLocationType } from '@prisma/client';

/**
 * ============================================================================
 * ATTENDANCE VALIDATION SERVICE (BUSINESS RULES)
 * ============================================================================
 *
 * **Purpose**: Centralize all business rules and validation logic for attendance
 *
 * **Responsibilities**:
 * - Validate attendance dependencies (student, school, device, etc.)
 * - Enforce paired events rules (check-in before check-out)
 * - Prevent duplicate check-ins
 * - Validate session integrity
 * - Validate device and location
 * - School access validation (multi-tenancy)
 * - Time-based validations
 *
 * **Benefits**:
 * ✅ Reusable validation logic across services
 * ✅ Consistent business rules enforcement
 * ✅ Single source of truth for validation
 * ✅ Easy to test business rules
 * ✅ Clear error messages for users
 *
 * **Design Pattern**: Service Layer Pattern
 * - Separates validation from CRUD operations
 * - Makes code more maintainable and testable
 *
 * **Business Rules Enforced** (12 rules):
 * 1. Student must exist
 * 2. School must exist
 * 3. Device must exist (if provided)
 * 4. Device must belong to school
 * 5. Student must belong to school
 * 6. Cannot check-in if already checked-in at same location
 * 7. Cannot check-out without check-in
 * 8. Check-out session must match check-in session
 * 9. Location must be valid
 * 10. Cannot modify deleted attendance
 * 11. School access validation (multi-tenancy)
 * 12. Session must exist and be valid
 *
 * ============================================================================
 */

@Injectable()
export class AttendanceValidationService {
  private readonly logger = new Logger(AttendanceValidationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AttendanceRepository,
  ) {}

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate that attendance record exists
   *
   * @param id - Attendance UUID
   * @param includeDeleted - Include soft-deleted records
   * @throws NotFoundException if attendance doesn't exist
   */
  async validateExists(id: string, includeDeleted = false): Promise<void> {
    const attendance = await this.repository.findById(id, includeDeleted);

    if (!attendance) {
      throw new NotFoundException(`Attendance record with ID "${id}" not found`);
    }
  }

  /**
   * Validate that student exists
   *
   * @param studentId - Student UUID
   * @returns Student record
   * @throws NotFoundException if student doesn't exist
   */
  async validateStudentExists(studentId: string, tx?: any) {
    const client = tx ?? this.prisma;
    const student = await client.students.findUnique({
      where: { id: studentId },
      select: { id: true, schoolId: true, userId: true, status: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }

    // Check if student is active
    if (student.status !== 'Active') {
      throw new BadRequestException(`Student is not active. Current status: ${student.status}`);
    }

    return student;
  }

  /**
   * Validate that school exists
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school doesn't exist
   */
  async validateSchoolExists(schoolId: string, tx?: any): Promise<void> {
    const client = tx ?? this.prisma;
    const school = await client.schools.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }
  }

  /**
   * Validate that device exists and belongs to school
   *
   * @param deviceId - Device UUID
   * @param schoolId - School UUID
   * @returns Device record
   * @throws NotFoundException if device doesn't exist
   * @throws ForbiddenException if device doesn't belong to school
   */
  async validateDeviceExists(deviceId: string, schoolId: string, tx?: any) {
    const client = tx ?? this.prisma;
    const device = await client.devices.findUnique({
      where: { id: deviceId },
      select: {
        id: true,
        schoolId: true,
        locationType: true,
        locationId: true,
        status: true,
      },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID "${deviceId}" not found`);
    }

    if (device.status !== 'active') {
      throw new BadRequestException(`Device is not active. Current status: ${device.status}`);
    }

    if (device.schoolId !== schoolId) {
      throw new ForbiddenException(`Device "${deviceId}" does not belong to school "${schoolId}"`);
    }

    return device;
  }

  // =========================================================================
  // MULTI-TENANCY VALIDATION
  // =========================================================================

  /**
   * Validate that student belongs to school (multi-tenancy)
   *
   * @param studentId - Student UUID
   * @param schoolId - School UUID
   * @throws ForbiddenException if student doesn't belong to school
   */
  async validateStudentBelongsToSchool(
    studentId: string,
    schoolId: string,
    tx?: any,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    const student = await client.students.findUnique({
      where: { id: studentId },
      select: { schoolId: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }

    if (student.schoolId !== schoolId) {
      throw new ForbiddenException(
        `Student "${studentId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Validate user access to school (multi-tenancy)
   *
   * @param userId - User UUID
   * @param schoolId - School UUID
   * @throws ForbiddenException if user doesn't have access to school
   */
  async validateUserSchoolAccess(userId: string, schoolId: string, tx?: any): Promise<void> {
    const client = tx ?? this.prisma;
    const user = await client.users.findUnique({
      where: { id: userId },
      select: { schoolId: true, roleId: true },
    });

    if (!user) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    // Superadmin and ITSupport can access any school
    const role = await client.roles.findUnique({
      where: { id: user.roleId || '' },
      select: { name: true },
    });

    const superRoles = ['Superadmin', 'ITSupport'];
    if (superRoles.includes(role?.name || '')) {
      return; // Allow access
    }

    // Other users must belong to the school
    if (user.schoolId !== schoolId) {
      throw new ForbiddenException(`User "${userId}" does not have access to school "${schoolId}"`);
    }
  }

  // =========================================================================
  // PAIRED EVENTS VALIDATION
  // =========================================================================

  /**
   * Validate that student doesn't already have an active check-in at location
   *
   * **Business Rule**: Prevent duplicate check-ins at same location
   *
   * @param studentId - Student UUID
   * @param schoolId - School UUID
   * @param locationType - Location type
   * @throws ConflictException if student already checked-in at location
   */
  async validateNoDuplicateCheckIn(
    studentId: string,
    schoolId: string,
    locationType?: AttendanceLocationType,
    tx?: any,
    locationId?: string,
    excludeAttendanceId?: string,
  ): Promise<void> {
    // Get current location
    const currentLocation = await this.repository.findStudentCurrentLocation(
      studentId,
      schoolId,
      tx,
    );

    if (!currentLocation) {
      return; // No active check-in, OK to proceed
    }

    if (excludeAttendanceId && currentLocation.id === excludeAttendanceId) {
      return;
    }

    // If checking-in at same location, throw error
    const sameLogicalLocation =
      locationType &&
      currentLocation.locationType === locationType &&
      (locationId ? currentLocation.locationId === locationId : !currentLocation.locationId);

    if (sameLogicalLocation) {
      throw new ConflictException(
        `Student is already checked-in at ${locationType}${locationId ? ` (${locationId})` : ''}. Please check-out first.`,
      );
    }

    // Warn if student is checked-in at different location
    this.logger.warn(
      `Student ${studentId} is checking-in at ${locationType} while still checked-in at ${currentLocation.locationType}`,
    );
  }

  /**
   * Validate that check-in exists before check-out
   *
   * **Business Rule**: Cannot check-out without check-in
   *
   * @param sessionId - Session UUID
   * @throws BadRequestException if check-in doesn't exist
   * @returns Check-in record
   */
  async validateCheckInExists(sessionId: string, tx?: any) {
    const checkIn = await this.repository.findCheckInBySessionId(sessionId, false, tx);

    if (!checkIn) {
      throw new BadRequestException(
        `No check-in found for session "${sessionId}". Cannot check-out without check-in.`,
      );
    }

    return checkIn;
  }

  /**
   * Validate that check-out doesn't already exist for session
   *
   * **Business Rule**: Cannot check-out twice for same session
   *
   * @param sessionId - Session UUID
   * @throws ConflictException if check-out already exists
   */
  async validateNoExistingCheckOut(sessionId: string, tx?: any): Promise<void> {
    const checkOut = await this.repository.findCheckOutBySessionId(sessionId, false, tx);

    if (checkOut) {
      throw new ConflictException(
        `Check-out already exists for session "${sessionId}". Session is already completed.`,
      );
    }
  }

  /**
   * Validate session integrity (check-in and check-out match)
   *
   * **Business Rule**: Check-in and check-out must be for same student, school, location
   *
   * @param sessionId - Session UUID
   * @param studentId - Student UUID
   * @param schoolId - School UUID
   * @throws BadRequestException if session doesn't match
   */
  async validateSessionIntegrity(
    sessionId: string,
    studentId: string,
    schoolId: string,
    tx?: any,
  ): Promise<void> {
    const checkIn = await this.repository.findCheckInBySessionId(sessionId, false, tx);

    if (!checkIn) {
      throw new BadRequestException(`Session "${sessionId}" not found`);
    }

    if (checkIn.studentId !== studentId) {
      throw new BadRequestException(`Session "${sessionId}" belongs to different student`);
    }

    if (checkIn.schoolId !== schoolId) {
      throw new BadRequestException(`Session "${sessionId}" belongs to different school`);
    }
  }

  // =========================================================================
  // TIME-BASED VALIDATION
  // =========================================================================

  /**
   * Validate check-out time is after check-in time
   *
   * **Business Rule**: Check-out must be after check-in
   *
   * @param sessionId - Session UUID
   * @param checkOutTime - Check-out timestamp
   * @throws BadRequestException if check-out is before check-in
   */
  async validateCheckOutTime(sessionId: string, checkOutTime: Date, tx?: any): Promise<void> {
    const checkIn = await this.repository.findCheckInBySessionId(sessionId, false, tx);

    if (!checkIn) {
      throw new BadRequestException(`Session "${sessionId}" not found`);
    }

    if (checkOutTime < checkIn.timestamp) {
      throw new BadRequestException(
        `Check-out time (${checkOutTime.toISOString()}) cannot be before check-in time (${checkIn.timestamp.toISOString()})`,
      );
    }

    // Warn if duration is too long (> 24 hours)
    const durationHours = (checkOutTime.getTime() - checkIn.timestamp.getTime()) / (1000 * 60 * 60);

    if (durationHours > 24) {
      this.logger.warn(
        `Session ${sessionId} has duration of ${durationHours.toFixed(1)} hours (> 24 hours)`,
      );
    }
  }

  // =========================================================================
  // LOCATION VALIDATION
  // =========================================================================

  /**
   * Validate location type is valid
   *
   * @param locationType - Location type
   * @throws BadRequestException if location type is invalid
   */
  validateLocationType(locationType: string): void {
    const validTypes = [
      'Bus',
      'SchoolGate',
      'Building',
      'Class',
      'Cafeteria',
      'Library',
      'Playground',
      'Other',
    ];

    if (!validTypes.includes(locationType)) {
      throw new BadRequestException(
        `Invalid location type "${locationType}". Valid types: ${validTypes.join(', ')}`,
      );
    }
  }

  /**
   * Validate location ID matches location type
   *
   * **Business Rule**: LocationId must reference valid entity for location type
   *
   * @param locationType - Location type
   * @param locationId - Location UUID
   * @throws BadRequestException if location doesn't exist
   */
  async validateLocationId(
    locationType: AttendanceLocationType,
    locationId: string,
    tx?: any,
  ): Promise<void> {
    if (!locationId) {
      return; // Optional field
    }

    const client = tx ?? this.prisma;
    let exists = false;

    switch (locationType) {
      case AttendanceLocationType.Bus:
        exists = !!(await client.buses.findUnique({ where: { id: locationId } }));
        break;

      case AttendanceLocationType.Class:
        exists = !!(await client.classes.findUnique({ where: { id: locationId } }));
        break;

      case AttendanceLocationType.Building:
        // Buildings don't have a separate table, any UUID is valid
        exists = true;
        break;

      case AttendanceLocationType.Cafeteria:
      case AttendanceLocationType.Library:
      case AttendanceLocationType.Playground:
      case AttendanceLocationType.SchoolGate:
      case AttendanceLocationType.Other:
        // These don't have separate tables, any UUID is valid
        exists = true;
        break;

      default:
        throw new BadRequestException('Unknown location type');
    }

    if (!exists) {
      throw new NotFoundException(`${locationType} with ID "${locationId}" not found`);
    }
  }

  // =========================================================================
  // SOFT DELETE VALIDATION
  // =========================================================================

  /**
   * Validate that attendance is not deleted
   *
   * @param id - Attendance UUID
   * @throws BadRequestException if attendance is deleted
   */
  async validateNotDeleted(id: string): Promise<void> {
    const attendance = await this.repository.findById(id, true); // Include deleted

    if (!attendance) {
      throw new NotFoundException(`Attendance record with ID "${id}" not found`);
    }

    if (attendance.isDeleted) {
      throw new BadRequestException(
        `Attendance record "${id}" has been deleted. Use restore endpoint to recover it.`,
      );
    }
  }

  /**
   * Validate that attendance is deleted (for restore operation)
   *
   * @param id - Attendance UUID
   * @throws BadRequestException if attendance is not deleted
   */
  async validateIsDeleted(id: string): Promise<void> {
    const attendance = await this.repository.findById(id, true); // Include deleted

    if (!attendance) {
      throw new NotFoundException(`Attendance record with ID "${id}" not found`);
    }

    if (!attendance.isDeleted) {
      throw new BadRequestException(`Attendance record "${id}" is not deleted. Cannot restore.`);
    }
  }

  // =========================================================================
  // BULK OPERATIONS VALIDATION
  // =========================================================================

  /**
   * Validate bulk operation IDs
   *
   * @param ids - Array of attendance UUIDs
   * @param maxCount - Maximum allowed count (DoS protection)
   * @throws BadRequestException if validation fails
   */
  validateBulkIds(ids: string[], maxCount = 1000): void {
    if (!ids || ids.length === 0) {
      throw new BadRequestException('No IDs provided for bulk operation');
    }

    if (ids.length > maxCount) {
      throw new BadRequestException(
        `Too many IDs provided. Maximum allowed: ${maxCount}, received: ${ids.length}`,
      );
    }

    // Check for duplicates
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      throw new BadRequestException('Duplicate IDs found in bulk operation');
    }
  }

  /**
   * Validate all attendance records exist for bulk operation
   *
   * @param ids - Array of attendance UUIDs
   * @param includeDeleted - Include soft-deleted records
   * @throws NotFoundException if any record doesn't exist
   */
  async validateBulkExists(ids: string[], includeDeleted = false): Promise<void> {
    const records = await this.repository.findMany(
      { id: { in: ids } },
      undefined,
      undefined,
      undefined,
      includeDeleted,
    );

    if (records.length !== ids.length) {
      const foundIds = records.map((r) => r.id);
      const missingIds = ids.filter((id) => !foundIds.includes(id));

      throw new NotFoundException(
        `${missingIds.length} attendance record(s) not found: ${missingIds.slice(0, 5).join(', ')}${missingIds.length > 5 ? '...' : ''}`,
      );
    }
  }
}
