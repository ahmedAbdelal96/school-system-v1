import {
  Injectable,
  Logger,
  Inject,
  forwardRef,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ClassRepository } from '../repositories/class.repository';
import { ClassValidationService } from './class-validation.service';
import { ClassQueryService } from './class-query.service';
import { CreateClassDto, UpdateClassDto } from '../dto';
import { ClassEntity, ClassWithRelationsEntity } from '../entities/class.entity';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * CLASS SERVICE (CRUD OPERATIONS)
 * ============================================================================
 *
 * **Purpose**: Handle write operations (Create, Update, Delete, Restore)
 *
 * **Responsibilities**:
 * - Create class
 * - Update class
 * - Soft delete class
 * - Restore class
 * - Hard delete class (Admin only)
 * - Transaction support for all mutations
 * - Cache invalidation after mutations
 *
 * **Benefits**:
 * ✅ Atomic operations (transactions)
 * ✅ Automatic rollback on errors
 * ✅ Cache invalidation after mutations
 * ✅ Separation of concerns (CQRS)
 * ✅ Clean, focused service (<300 lines)
 *
 * **Design Pattern**: CQRS Command Side (Writes only)
 *
 * **Transaction Strategy**:
 * - All mutations wrapped in `prisma.$transaction()`
 * - Validation happens before transaction
 * - Rollback automatic on any error
 *
 * **Cache Invalidation**:
 * - After create → Clear school cache + list cache
 * - After update → Clear class cache + school cache + list cache
 * - After delete → Clear class cache + school cache + list cache
 * - After restore → Clear class cache + school cache + list cache
 *
 * ============================================================================
 */

@Injectable()
export class ClassService {
  private readonly logger = new Logger(ClassService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ClassRepository,
    private readonly validationService: ClassValidationService,
    @Inject(forwardRef(() => ClassQueryService))
    private readonly queryService?: ClassQueryService,
    private readonly countersService?: CountersService,
  ) {}

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new class
   *
   * **Transaction**: Yes
   * **Validation**: All business rules
   * **Cache Invalidation**: Yes
   *
   * **Business Rules**:
   * - School must exist
   * - Grade level must exist and belong to school
   * - Name must be unique per school
   * - Capacity constraints valid
   *
   * @param dto - Create class DTO
   * @returns Created class entity
   */
  async create(dto: CreateClassDto): Promise<ClassEntity> {
    this.logger.log(`Creating class: ${dto.name}`);

    // Execute in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Validate all business rules
      await this.validationService.validateCreate(
        dto.schoolId,
        dto.gradeLevelId,
        dto.name,
        dto.maxStudents,
        dto.minStudents,
      );

      // 2. Create class
      const classEntity = await this.repository.create(
        {
          schools: { connect: { id: dto.schoolId } },
          gradeLevels: { connect: { id: dto.gradeLevelId } },
          name: dto.name,
          nameAr: dto.nameAr || '',
          maxStudents: dto.maxStudents ?? 35,
          minStudents: dto.minStudents ?? 10,
        },
        tx as any,
      );
      await this.countersService?.incrementCounters(
        dto.schoolId,
        'classes',
        { total: 1, active: 1 },
        'list',
        tx as any,
      );

      return this.toEntity(classEntity);
    });

    // 3. Invalidate cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, dto.schoolId);
    }

    this.logger.log(`Class created successfully: ${result.id}`);
    return result;
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update a class
   *
   * **Transaction**: Yes
   * **Validation**: All applicable business rules
   * **Cache Invalidation**: Yes
   *
   * **Business Rules**:
   * - Class must exist
   * - Name uniqueness (if changed)
   * - Grade level belongs to school (if changed)
   * - Capacity constraints (if changed)
   * - Max capacity not exceeded by current students
   *
   * @param id - Class UUID
   * @param dto - Update class DTO
   * @returns Updated class entity
   */
  async update(id: string, dto: UpdateClassDto): Promise<ClassEntity> {
    this.logger.log(`Updating class: ${id}`);

    // Execute in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Validate all business rules
      await this.validationService.validateUpdate(id, {
        name: dto.name,
        gradeLevelId: dto.gradeLevelId,
        maxStudents: dto.maxStudents,
        minStudents: dto.minStudents,
      });

      // 2. Update class
      const updated = await this.repository.update(
        id,
        {
          name: dto.name,
          nameAr: dto.nameAr,
          gradeLevels: dto.gradeLevelId ? { connect: { id: dto.gradeLevelId } } : undefined,
          maxStudents: dto.maxStudents,
          minStudents: dto.minStudents,
        },
        tx as any,
      );

      return this.toEntity(updated);
    });

    // 3. Get schoolId for cache invalidation
    const classEntity = await this.repository.findById(id);
    if (classEntity && this.queryService?.clearCache) {
      await this.queryService.clearCache(id, classEntity.schoolId);
    }

    this.logger.log(`Class updated successfully: ${id}`);
    return result;
  }

  // =========================================================================
  // SOFT DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete a class
   *
   * **Transaction**: Yes
   * **Validation**: Cannot delete if has active students
   * **Cache Invalidation**: Yes
   *
   * **Business Rule**: Cannot delete class with active students
   *
   * @param id - Class UUID
   * @param deletedBy - User ID who deleted
   * @returns Success message
   */
  async remove(id: string, deletedBy: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting class: ${id}`);

    // Get class before deletion (for cache invalidation)
    const classEntity = await this.repository.findById(id);
    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    // Execute in transaction
    await this.prisma.$transaction(async (tx) => {
      // 1. Validate can delete (no active students)
      await this.validationService.validateCanDelete(id);

      // 2. Soft delete
      await this.repository.softDelete(id, deletedBy, tx as any);
      await this.countersService?.incrementCounters(
        classEntity.schoolId,
        'classes',
        { active: -1, deleted: 1 },
        'list',
        tx as any,
      );
    });

    // 3. Invalidate cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, classEntity.schoolId);
    }

    this.logger.log(`Class soft deleted successfully: ${id}`);
    return {
      message: 'Class deleted successfully',
    };
  }

  // =========================================================================
  // RESTORE OPERATIONS
  // =========================================================================

  /**
   * Restore a soft-deleted class
   *
   * **Transaction**: Yes
   * **Validation**: Grade level must still exist, name must not conflict
   * **Cache Invalidation**: Yes
   *
   * **Business Rules**:
   * - Class must be soft-deleted
   * - Grade level must still exist
   * - Name must not conflict with existing classes
   *
   * @param id - Class UUID
   * @returns Restored class entity
   */
  async restore(id: string): Promise<ClassEntity> {
    this.logger.log(`Restoring class: ${id}`);

    // Get class before restore (for cache invalidation)
    const classEntity = await this.repository.findById(id, true);
    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    // Execute in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Validate can restore
      await this.validationService.validateCanRestore(id);

      // 2. Restore class
      const restored = await this.repository.restore(id, tx as any);
      await this.countersService?.incrementCounters(
        classEntity.schoolId,
        'classes',
        { active: 1, deleted: -1 },
        'list',
        tx as any,
      );

      return this.toEntity(restored);
    });

    // 3. Invalidate cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, classEntity.schoolId);
    }

    this.logger.log(`Class restored successfully: ${id}`);
    return result;
  }

  // =========================================================================
  // HARD DELETE OPERATIONS (ADMIN ONLY)
  // =========================================================================

  /**
   * Hard delete a class (DANGEROUS - Admin only)
   *
   * **Warning**: Permanently deletes the record
   * **Transaction**: Yes
   * **Use Case**: GDPR compliance, data cleanup
   *
   * **Business Rule**: Class must be soft-deleted first
   *
   * @param id - Class UUID
   * @returns Success message
   */
  async hardDelete(id: string): Promise<{ message: string }> {
    this.logger.warn(`Hard deleting class: ${id}`);

    // Get class before deletion (for cache invalidation)
    const classEntity = await this.repository.findById(id, true);
    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    // Ensure class is soft-deleted first
    if (!classEntity.isDeleted) {
      throw new BadRequestException(
        'Class must be soft-deleted before hard delete. Use remove() first.',
      );
    }

    // Execute in transaction
    await this.prisma.$transaction(async (tx) => {
      await this.repository.hardDelete(id, tx as any);
      await this.countersService?.incrementCounters(
        classEntity.schoolId,
        'classes',
        {
          total: -1,
          active: classEntity.isDeleted ? 0 : -1,
          deleted: classEntity.isDeleted ? -1 : 0,
        },
        'list',
        tx as any,
      );
    });

    // Invalidate cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, classEntity.schoolId);
    }

    this.logger.warn(`Class hard deleted successfully: ${id}`);
    return {
      message: 'Class permanently deleted',
    };
  }

  // =========================================================================
  // TEACHER-SCOPED READ HELPERS
  // =========================================================================

  /**
   * Find all classes assigned to a specific teacher in a school.
   *
   * Teacher assignment is derived from class-subject relationships.
   */
  async findTeacherClasses(
    teacherId: string,
    schoolId: string,
  ): Promise<ClassWithRelationsEntity[]> {
    const classes = await this.repository.findTeacherClasses(teacherId, schoolId);

    return classes.map((classEntity: any) => ({
      id: classEntity.id,
      schoolId: classEntity.schoolId,
      gradeLevelId: classEntity.gradeLevelId,
      name: classEntity.name,
      nameAr: classEntity.nameAr,
      maxStudents: classEntity.maxStudents,
      minStudents: classEntity.minStudents,
      isDeleted: classEntity.isDeleted,
      deletedAt: classEntity.deletedAt,
      deletedBy: classEntity.deletedBy,
      createdAt: classEntity.createdAt,
      updatedAt: classEntity.updatedAt,
      gradeLevels: classEntity.gradeLevels,
      studentCount: classEntity._count?.students ?? 0,
      subjectsCount: classEntity._count?.classSubjects ?? 0,
    }));
  }

  // =========================================================================
  // HELPER METHODS
  // =========================================================================

  /**
   * Convert Prisma Classes to ClassEntity
   *
   * @param classEntity - Prisma Classes object
   * @returns ClassEntity
   */
  private toEntity(classEntity: any): ClassEntity {
    return {
      id: classEntity.id,
      schoolId: classEntity.schoolId,
      gradeLevelId: classEntity.gradeLevelId,
      name: classEntity.name,
      nameAr: classEntity.nameAr,
      maxStudents: classEntity.maxStudents,
      minStudents: classEntity.minStudents,
      isDeleted: classEntity.isDeleted,
      deletedAt: classEntity.deletedAt,
      deletedBy: classEntity.deletedBy,
      createdAt: classEntity.createdAt,
      updatedAt: classEntity.updatedAt,
    };
  }
}
