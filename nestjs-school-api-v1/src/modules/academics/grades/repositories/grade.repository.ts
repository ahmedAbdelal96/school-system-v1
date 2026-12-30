import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Grades } from '@prisma/client';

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
 *   await repository.create(data, tx); // Pass tx to repository
 * });
 * ```
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * ============================================================================
 * GRADE REPOSITORY (DATA ACCESS LAYER)
 * ============================================================================
 *
 * **Purpose**: Centralized data access for Grades table
 *
 * **Responsibilities**:
 * - Abstract all Prisma queries
 * - Handle soft delete filtering (isDeleted = false)
 * - Support transaction context for atomic operations
 * - Provide reusable query methods
 * - Maintain data consistency
 *
 * **Benefits**:
 * ✅ Single source of truth for database queries
 * ✅ Easy to test (mock repository instead of Prisma)
 * ✅ Transaction support prevents partial updates
 * ✅ Soft delete handled automatically
 * ✅ Reusable across multiple services
 *
 * **Design Pattern**: Repository Pattern
 * - Service Layer → Repository → Database
 * - Business logic stays in services
 * - Data access logic stays in repository
 *
 * **Performance Features**:
 * - Efficient indexes on frequently queried fields
 * - Batch operations for bulk inserts
 * - Selective field loading (select only needed fields)
 * - Transaction support for consistency
 *
 * ============================================================================
 */

@Injectable()
export class GradeRepository {
  private readonly logger = new Logger(GradeRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // BASE WHERE CLAUSE (SOFT DELETE FILTER)
  // =========================================================================

  /**
   * Build base where clause with soft delete filter
   *
   * **Why Important**: Ensures deleted grades are hidden by default
   *
   * @param includeDeleted - If true, include soft-deleted records
   * @returns Prisma where clause
   */
  private baseWhere(includeDeleted = false): Prisma.GradesWhereInput {
    if (includeDeleted) {
      return {};
    }
    return { isDeleted: false };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new grade
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param data - Grade creation data
   * @param tx - Optional Prisma transaction context
   * @returns Created grade
   */
  async create(data: Prisma.GradesCreateInput, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.create({
      data,
    });
  }

  /**
   * Bulk create grades (optimized for performance)
   *
   * **Performance**: 10-20x faster than individual creates
   *
   * **Important**: Returns count only, not created records
   * Use this for large datasets where you don't need the created objects
   *
   * @param data - Array of grade creation data
   * @param tx - Optional Prisma transaction context
   * @returns Count of created grades
   */
  async createMany(data: Prisma.GradesCreateManyInput[], tx?: PrismaTransaction): Promise<number> {
    const client = tx || this.prisma;

    const result = await client.grades.createMany({
      data,
      skipDuplicates: true, // Skip if violates unique constraint
    });

    return result.count;
  }

  // =========================================================================
  // READ OPERATIONS (FIND)
  // =========================================================================

  /**
   * Find grade by ID
   *
   * @param id - Grade UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Grade or null
   */
  async findById(id: string, includeDeleted = false): Promise<Grades | null> {
    return this.prisma.grades.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find grade by ID with full relations
   *
   * **Relations Included**:
   * - Student (with user info)
   * - Subject
   * - Class
   * - Exam
   * - Teacher (user)
   * - Academic Year
   * - Grading Scale
   *
   * @param id - Grade UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Grade with relations or null
   */
  async findByIdWithRelations(id: string, includeDeleted = false): Promise<any | null> {
    return this.prisma.grades.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
      include: {
        students: {
          select: {
            id: true,
            schoolId: true,
            studentCode: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
        academicYears: {
          select: {
            id: true,
            startDate: true,
            endDate: true,
          },
        },
        gradingScales: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });
  }

  /**
   * Find many grades with pagination and filters
   *
   * **Performance**: Uses skip/take for pagination
   *
   * @param where - Prisma where clause
   * @param skip - Number of records to skip
   * @param take - Number of records to return
   * @param orderBy - Sort order
   * @param includeRelations - Include related entities
   * @returns Array of grades
   */
  async findMany(
    where: Prisma.GradesWhereInput,
    skip = 0,
    take = 10,
    orderBy?: Prisma.GradesOrderByWithRelationInput,
    includeRelations = false,
  ): Promise<any[]> {
    const baseWhere = this.baseWhere();

    const query: any = {
      where: { ...baseWhere, ...where },
      skip,
      take,
      orderBy: orderBy || { createdAt: 'desc' },
    };

    if (includeRelations) {
      query.include = {
        students: {
          select: {
            id: true,
            schoolId: true,
            studentCode: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        exams: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            examDate: true,
            totalMarks: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      };
    }

    return this.prisma.grades.findMany(query);
  }

  /**
   * Count grades matching where clause
   *
   * **Use Case**: Calculate total pages for pagination
   *
   * @param where - Prisma where clause
   * @returns Count of grades
   */
  async count(where: Prisma.GradesWhereInput): Promise<number> {
    const baseWhere = this.baseWhere();

    return this.prisma.grades.count({
      where: { ...baseWhere, ...where },
    });
  }

  /**
   * Find grades by student ID
   *
   * @param studentId - Student UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Array of grades
   */
  async findByStudent(studentId: string, includeDeleted = false): Promise<Grades[]> {
    return this.prisma.grades.findMany({
      where: {
        studentId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find grades by class ID
   *
   * @param classId - Class UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Array of grades
   */
  async findByClass(classId: string, includeDeleted = false): Promise<Grades[]> {
    return this.prisma.grades.findMany({
      where: {
        classId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find grades by subject ID
   *
   * @param subjectId - Subject UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Array of grades
   */
  async findBySubject(subjectId: string, includeDeleted = false): Promise<Grades[]> {
    return this.prisma.grades.findMany({
      where: {
        subjectId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find grades by academic year
   *
   * @param academicYearId - Academic Year UUID
   * @param includeDeleted - Include soft-deleted grades
   * @returns Array of grades
   */
  async findByAcademicYear(academicYearId: string, includeDeleted = false): Promise<Grades[]> {
    return this.prisma.grades.findMany({
      where: {
        academicYearId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Check if duplicate grade exists
   *
   * **Business Rule**: One grade per student per subject per exam type
   *
   * @param studentId - Student UUID
   * @param subjectId - Subject UUID
   * @param academicYearId - Academic Year UUID
   * @param examType - Exam type (e.g., "Midterm", "Final")
   * @param excludeId - Exclude this ID from check (for updates)
   * @returns True if duplicate exists
   */
  async checkDuplicate(
    studentId: string,
    subjectId: string,
    academicYearId: string,
    examType: string,
    excludeId?: string,
  ): Promise<boolean> {
    const where: Prisma.GradesWhereInput = {
      studentId,
      subjectId,
      academicYearId,
      examType,
      ...this.baseWhere(),
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    const count = await this.prisma.grades.count({ where });
    return count > 0;
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update grade
   *
   * **Transaction Support**: Pass tx to include in parent transaction
   *
   * @param id - Grade UUID
   * @param data - Update data
   * @param tx - Optional Prisma transaction context
   * @returns Updated grade
   */
  async update(
    id: string,
    data: Prisma.GradesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.update({
      where: { id },
      data,
    });
  }

  /**
   * Update grade status (for approval workflow)
   *
   * @param id - Grade UUID
   * @param status - New status
   * @param userId - User performing the action
   * @param rejectionReason - Optional rejection reason
   * @param tx - Optional Prisma transaction context
   * @returns Updated grade
   */
  async updateStatus(
    id: string,
    status: string,
    userId: string,
    rejectionReason?: string,
    tx?: PrismaTransaction,
  ): Promise<Grades> {
    const client = tx || this.prisma;

    const updateData: Prisma.GradesUpdateInput = {
      status,
    };

    if (status === 'approved') {
      updateData.approvedBy = userId;
      updateData.approvedAt = new Date();
      updateData.rejectionReason = null;
    }

    if (status === 'published') {
      updateData.publishedBy = userId;
      updateData.publishedAt = new Date();
    }

    if (status === 'rejected' && rejectionReason) {
      updateData.rejectionReason = rejectionReason;
    }

    if (status === 'draft') {
      // Back to draft (edit/re-record of an approved or published grade):
      // approval and publish stamps no longer describe the current score.
      updateData.approvedBy = null;
      updateData.approvedAt = null;
      updateData.publishedBy = null;
      updateData.publishedAt = null;
    }

    return client.grades.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * Lock grade (prevent further modifications)
   *
   * @param id - Grade UUID
   * @param userId - User locking the grade
   * @param tx - Optional Prisma transaction context
   * @returns Updated grade
   */
  async lock(id: string, userId: string, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.update({
      where: { id },
      data: {
        isLocked: true,
        lockedAt: new Date(),
        lockedBy: userId,
      },
    });
  }

  /**
   * Unlock grade
   *
   * @param id - Grade UUID
   * @param tx - Optional Prisma transaction context
   * @returns Updated grade
   */
  async unlock(id: string, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.update({
      where: { id },
      data: {
        isLocked: false,
        lockedAt: null,
        lockedBy: null,
      },
    });
  }

  // =========================================================================
  // DELETE OPERATIONS (SOFT DELETE)
  // =========================================================================

  /**
   * Soft delete grade
   *
   * **Audit Trail**: Records who deleted and when
   * **Data Recovery**: Can be restored later
   *
   * @param id - Grade UUID
   * @param deletedBy - User ID performing the deletion
   * @param tx - Optional Prisma transaction context
   * @returns Updated grade
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Bulk soft delete grades
   *
   * **Performance**: Single database query for multiple deletes
   *
   * @param ids - Array of grade UUIDs
   * @param deletedBy - User ID performing the deletion
   * @param tx - Optional Prisma transaction context
   * @returns Count of deleted grades
   */
  async bulkSoftDelete(ids: string[], deletedBy: string, tx?: PrismaTransaction): Promise<number> {
    const client = tx || this.prisma;

    const result = await client.grades.updateMany({
      where: {
        id: { in: ids },
        isDeleted: false, // Only delete non-deleted grades
      },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });

    return result.count;
  }

  /**
   * Restore soft-deleted grade
   *
   * @param id - Grade UUID
   * @param tx - Optional Prisma transaction context
   * @returns Restored grade
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Permanently delete grade (hard delete)
   *
   * ⚠️ **WARNING**: This permanently removes data from database
   * **Use Case**: Compliance (GDPR, data retention policies)
   *
   * @param id - Grade UUID
   * @param tx - Optional Prisma transaction context
   * @returns Deleted grade
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<Grades> {
    const client = tx || this.prisma;

    return client.grades.delete({
      where: { id },
    });
  }

  // =========================================================================
  // AGGREGATION QUERIES (FOR STATISTICS)
  // =========================================================================

  /**
   * Get student grade statistics
   *
   * **Use Case**: Student report card, GPA calculation
   *
   * @param studentId - Student UUID
   * @param academicYearId - Optional academic year filter
   * @returns Grade statistics
   */
  async getStudentStatistics(
    studentId: string,
    academicYearId?: string,
    schoolId?: string,
  ): Promise<any> {
    const where: Prisma.GradesWhereInput = {
      studentId,
      ...this.baseWhere(),
      status: { in: ['approved', 'published'] },
    };

    if (schoolId) {
      where.students = { is: { schoolId } };
    }

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    const grades = await this.prisma.grades.findMany({
      where,
      include: {
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    return grades;
  }

  /**
   * Get class grade statistics
   *
   * **Use Case**: Class performance analysis
   *
   * @param classId - Class UUID
   * @param academicYearId - Optional academic year filter
   * @returns Grade statistics
   */
  async getClassStatistics(
    classId: string,
    academicYearId?: string,
    schoolId?: string,
  ): Promise<any> {
    const where: Prisma.GradesWhereInput = {
      classId,
      ...this.baseWhere(),
      status: { in: ['approved', 'published'] },
    };

    if (schoolId) {
      where.students = { is: { schoolId } };
    }

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    const grades = await this.prisma.grades.findMany({
      where,
    });

    return grades;
  }

  /**
   * Get overall grade distribution
   *
   * **Use Case**: School-wide analytics
   *
   * @param schoolId - School UUID (via student relation)
   * @param academicYearId - Optional academic year filter
   * @returns Grade distribution
   */
  async getGradeDistribution(schoolId: string, academicYearId?: string): Promise<any> {
    const where: Prisma.GradesWhereInput = {
      students: { is: { schoolId } },
      ...this.baseWhere(),
      status: { in: ['approved', 'published'] },
    };

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    const grades = await this.prisma.grades.findMany({
      where,
      select: {
        gradeLabel: true,
        gpaValue: true,
      },
    });

    return grades;
  }
}
