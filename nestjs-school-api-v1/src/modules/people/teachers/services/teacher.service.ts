import { Injectable, Logger, Inject, forwardRef, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TeacherRepository } from '../repositories/teacher.repository';
import { TeacherValidationService } from './teacher-validation.service';
import { TeacherQueryService } from './teacher-query.service';
import { CreateTeacherDto, CreateTeacherWithUserDto, NotificationChannel } from '../dto';
import { TeacherEntity, TeacherWithPasswordResponse } from '../entities/teacher.entity';
import { Teachers } from '@prisma/client';
import { UserService } from '../../../platform/users/services/user.service';
import { generateSimplePassword } from '../../../../common/utils/security';
import { MessageSenderService, MessageChannel } from '../../../../shared/services/message-sender';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * TEACHER SERVICE (CRUD OPERATIONS)
 * ============================================================================
 *
 * **Purpose**: Handle all WRITE operations (Create, Update, Delete, Restore)
 *
 * **Responsibilities**:
 * - Create teacher with validation
 * - Update teacher
 * - Soft delete with audit trail
 * - Restore soft-deleted teacher
 * - Hard delete (GDPR compliance)
 * - ALL operations in transactions
 * - Cache invalidation after mutations
 *
 * **Benefits**:
 * ✅ Transaction Support (Atomicity)
 * ✅ Automatic Rollback on errors
 * ✅ Cache Invalidation (Data consistency)
 * ✅ Audit Trail (deletedAt, deletedBy)
 * ✅ Soft Delete (Data recovery)
 *
 * **Design Pattern**: CQRS Command Side (Writes only)
 *
 * ============================================================================
 */

@Injectable()
export class TeacherService {
  private readonly logger = new Logger(TeacherService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TeacherRepository,
    private readonly validationService: TeacherValidationService,
    @Inject(forwardRef(() => TeacherQueryService))
    private readonly queryService: TeacherQueryService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly messageSender: MessageSenderService,
    private readonly countersService: CountersService,
  ) {}

  // =========================================================================
  // CREATE OPERATION
  // =========================================================================

  /**
   * Create new teacher
   *
   * **Business Rules**:
   * - userId is REQUIRED (every teacher must have a user account)
   * - User must exist and have Teacher role
   * - School must exist
   * - One teacher per user per school
   *
   * **Transaction Flow**:
   * 1. Validate user exists and has Teacher role
   * 2. Validate school exists
   * 3. Check no duplicate teacher
   * 4. Create teacher
   * 5. Clear cache
   *
   * @param createDto - Teacher creation data (userId is required)
   * @returns Created teacher entity
   */
  async create(createDto: CreateTeacherDto): Promise<TeacherEntity> {
    this.logger.log(
      `Creating teacher for user: ${createDto.userId}, school: ${createDto.schoolId}`,
    );

    // Execute in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Validate all requirements
      await this.validationService.validateCreate(createDto.userId, createDto.schoolId);

      // Create teacher
      const createData: any = {
        users: { connect: { id: createDto.userId } },
        schools: { connect: { id: createDto.schoolId } },
      };

      const teacher = await this.repository.create(createData, tx as any);
      await this.countersService.incrementCounters(
        createDto.schoolId,
        'teachers',
        { total: 1, active: 1 },
        'list',
        tx as any,
      );

      return this.toEntity(teacher);
    });

    // Clear cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, createDto.schoolId);
    }

    this.logger.log(`Teacher created successfully: ${result.id}`);

    return result;
  }

  /**
   * Create a teacher WITH a new user account in one transaction
   *
   * **Password Behavior**:
   * - If password provided → use it, mustChangePassword = false
   * - If password NOT provided → auto-generate secure password, mustChangePassword = true
   * - Generated password returned in response (one-time)
   *
   * **Notification Behavior**:
   * - If dto.notification.sendNotification = true → send password via selected channels
   *
   * @param dto - Teacher + User creation data
   * @param createdBy - ID of user creating this record
   * @returns Created teacher entity + generated password (if auto-generated)
   */
  async createWithUser(
    dto: CreateTeacherWithUserDto,
    createdBy: string,
  ): Promise<TeacherWithPasswordResponse> {
    this.logger.log(`Creating teacher with new user account: ${dto.user.fullName}`);

    // Generate password if not provided
    const wasPasswordGenerated = !dto.user.password;
    const password = dto.user.password || generateSimplePassword(10);

    const teacherEntity = await this.prisma.$transaction(async (tx) => {
      // Validate school exists
      await this.validationService.validateSchoolExists(dto.schoolId);

      // Create User account with mustChangePassword flag
      const user = await this.userService.create({
        fullName: dto.user.fullName,
        nameAr: dto.user.nameAr,
        email: dto.user.email,
        password: password,
        phone: dto.user.phone,
        avatar: dto.user.avatar,
        schoolId: dto.schoolId,
        createdBy,
        mustChangePassword: wasPasswordGenerated, // Force change on first login if auto-generated
      });

      this.logger.log(`User created for teacher: ${user.id}`);

      // Create Teacher profile linked to user
      const teacher = await this.repository.create(
        {
          users: { connect: { id: user.id } },
          schools: { connect: { id: dto.schoolId } },
        },
        tx as any,
      );
      await this.countersService.incrementCounters(
        dto.schoolId,
        'teachers',
        { total: 1, active: 1 },
        'list',
        tx as any,
      );

      this.logger.log(`Teacher created with user: ${teacher.id}`);

      return this.toEntity(teacher);
    });

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(teacherEntity.id, dto.schoolId);
    }

    // Send password notification (after transaction completes)
    if (dto.notification?.sendNotification && wasPasswordGenerated) {
      await this.sendPasswordNotification(dto, password);
    }

    // Return response with generated password (only if it was auto-generated)
    return {
      teacher: teacherEntity,
      generatedPassword: wasPasswordGenerated ? password : undefined,
    };
  }

  /**
   * Send password notification via configured channels
   */
  private async sendPasswordNotification(
    dto: CreateTeacherWithUserDto,
    password: string,
  ): Promise<void> {
    try {
      const channels = dto.notification?.channels || [NotificationChannel.SMS];
      const language = dto.notification?.language || 'ar';

      // Map NotificationChannel enum to MessageChannel enum
      const messageChannels = channels.map((ch) => {
        switch (ch) {
          case NotificationChannel.SMS:
            return MessageChannel.SMS;
          case NotificationChannel.EMAIL:
            return MessageChannel.EMAIL;
          case NotificationChannel.WHATSAPP:
            return MessageChannel.WHATSAPP;
          default:
            return MessageChannel.SMS;
        }
      });

      const result = await this.messageSender.sendPasswordNotification({
        fullName: dto.user.fullName,
        phone: dto.user.phone,
        email: dto.user.email,
        password,
        channels: messageChannels,
        language,
      });

      if (result.success) {
        this.logger.log(`Password notification sent via: ${result.successfulChannels.join(', ')}`);
      } else {
        this.logger.warn(
          `Failed to send password notification: ${result.failedChannels.join(', ')}`,
        );
      }
    } catch (error) {
      // Don't fail the whole operation if notification fails
      this.logger.error(`Error sending password notification: ${error.message}`);
    }
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete teacher
   *
   * **Transaction Flow**:
   * 1. Validate teacher exists
   * 2. Check no active assignments
   * 3. Soft delete teacher
   * 4. Clear cache
   *
   * **Audit Trail**: Records deletedAt, deletedBy
   *
   * @param id - Teacher UUID
   * @param deletedBy - User ID who deleted
   * @returns Success message
   */
  async remove(id: string, deletedBy: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting teacher: ${id} by user: ${deletedBy}`);

    await this.prisma.$transaction(async (tx) => {
      // Validate teacher can be deleted
      await this.validationService.validateExists(id);
      await this.validationService.validateCanDelete(id);

      // Soft delete
      await this.repository.softDelete(id, deletedBy, tx as any);
      const teacherForCounter = await tx.teachers.findUnique({
        where: { id },
        select: { schoolId: true },
      });
      if (teacherForCounter) {
        await this.countersService.incrementCounters(
          teacherForCounter.schoolId,
          'teachers',
          { active: -1, deleted: 1 },
          'list',
          tx as any,
        );
      }
    });

    // Get teacher for cache invalidation (before deletion state)
    const teacher = await this.repository.findById(id, true);

    // Clear cache (after successful transaction)
    if (this.queryService?.clearCache && teacher) {
      await this.queryService.clearCache(id, teacher.schoolId);
    }

    this.logger.log(`Teacher soft deleted successfully: ${id}`);

    return {
      message: `Teacher with ID "${id}" has been deleted successfully`,
    };
  }

  /**
   * Restore soft-deleted teacher
   *
   * **Transaction Flow**:
   * 1. Validate teacher is deleted
   * 2. Validate user and school still exist
   * 3. Check no conflicts
   * 4. Restore teacher
   * 5. Clear cache
   *
   * @param id - Teacher UUID
   * @returns Restored teacher entity
   */
  async restore(id: string): Promise<TeacherEntity> {
    this.logger.log(`Restoring teacher: ${id}`);

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate teacher can be restored
      await this.validationService.validateCanRestore(id);

      // Restore teacher
      const teacher = await this.repository.restore(id, tx as any);
      await this.countersService.incrementCounters(
        teacher.schoolId,
        'teachers',
        { active: 1, deleted: -1 },
        'list',
        tx as any,
      );

      return this.toEntity(teacher);
    });

    // Clear cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.schoolId);
    }

    this.logger.log(`Teacher restored successfully: ${id}`);

    return result;
  }

  /**
   * Hard delete teacher (PERMANENT - GDPR)
   *
   * ⚠️ WARNING: This is IRREVERSIBLE!
   * Use only for GDPR compliance or permanent data removal.
   *
   * **Transaction Flow**:
   * 1. Validate teacher exists
   * 2. Check no active assignments
   * 3. Hard delete (PERMANENT)
   * 4. Clear cache
   *
   * @param id - Teacher UUID
   * @param requestedBy - User ID who requested deletion
   * @returns Success message
   */
  async hardDelete(id: string, requestedBy: string): Promise<{ message: string }> {
    this.logger.warn(`HARD DELETE requested for teacher: ${id} by user: ${requestedBy}`);

    // Get teacher before deletion (for cache invalidation)
    const teacher = await this.repository.findById(id);

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${id}" not found`);
    }

    await this.prisma.$transaction(async (tx) => {
      // Validate teacher can be deleted
      await this.validationService.validateExists(id);
      await this.validationService.validateCanDelete(id);

      // HARD DELETE (IRREVERSIBLE!)
      const teacherForCounter = await tx.teachers.findUnique({
        where: { id },
        select: { schoolId: true, isDeleted: true },
      });
      await this.repository.hardDelete(id, tx as any);
      if (teacherForCounter) {
        await this.countersService.incrementCounters(
          teacherForCounter.schoolId,
          'teachers',
          {
            total: -1,
            active: teacherForCounter.isDeleted ? 0 : -1,
            deleted: teacherForCounter.isDeleted ? -1 : 0,
          },
          'list',
          tx as any,
        );
      }
    });

    // Clear cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, teacher.schoolId);
    }

    this.logger.warn(`Teacher HARD DELETED permanently: ${id}`);

    return {
      message: `Teacher with ID "${id}" has been permanently deleted`,
    };
  }

  // =========================================================================
  // HELPER METHODS
  // =========================================================================

  /**
   * Convert Prisma Teachers to TeacherEntity
   *
   * @param teacher - Prisma Teachers object
   * @returns TeacherEntity
   */
  private toEntity(teacher: Teachers): TeacherEntity {
    return {
      id: teacher.id,
      userId: teacher.userId,
      schoolId: teacher.schoolId,
      isDeleted: teacher.isDeleted,
      deletedAt: teacher.deletedAt,
      deletedBy: teacher.deletedBy,
      createdAt: teacher.createdAt,
      updatedAt: teacher.updatedAt,
      // Relations are populated by repository includes
      ...(teacher as any),
      user: (teacher as any).users,
      school: (teacher as any).schools,
    };
  }
}
