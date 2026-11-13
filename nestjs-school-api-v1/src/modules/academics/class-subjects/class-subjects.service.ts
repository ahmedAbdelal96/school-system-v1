import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CountersService } from '../../platform/counters/counters.service';
import {
  BulkAssignSubjectsDto,
  CreateClassSubjectDto,
  QueryClassSubjectsDto,
  UpdateClassSubjectDto,
} from './dto';
import {
  BulkAssignResultEntity,
  ClassSubjectEntity,
  ClassSubjectWithRelationsEntity,
  PaginatedClassSubjectsResponse,
} from './entities/class-subject.entity';

@Injectable()
export class ClassSubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly countersService: CountersService,
  ) {}

  private resolveSchoolScope(requestSchoolId?: string, payloadSchoolId?: string): string {
    if (requestSchoolId && payloadSchoolId && requestSchoolId !== payloadSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    if (requestSchoolId) {
      return requestSchoolId;
    }

    if (!payloadSchoolId) {
      throw new BadRequestException('School ID is required');
    }

    return payloadSchoolId;
  }

  /**
   * Create a single class-subject assignment
   */
  async create(
    dto: CreateClassSubjectDto,
    requestSchoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity> {
    const effectiveSchoolId = this.resolveSchoolScope(requestSchoolId, dto.schoolId);

    // Verify all entities exist
    await this.ensureSchoolExists(effectiveSchoolId);
    await this.ensureClassExists(dto.classId, effectiveSchoolId);
    await this.ensureSubjectExists(dto.subjectId, effectiveSchoolId);
    await this.ensureTeacherExists(dto.teacherId, effectiveSchoolId);

    // Check for duplicate assignment
    await this.ensureDuplicateNotExists(dto.classId, dto.subjectId);

    const classSubject = await this.prisma.$transaction(async (tx) => {
      const created = await tx.classSubjects.create({
        data: {
          classId: dto.classId,
          schoolId: effectiveSchoolId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
        },
        include: {
          classes: {
            select: {
              id: true,
              name: true,
              nameAr: true,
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
          users: {
            select: {
              id: true,
              fullName: true,
              nameAr: true,
              email: true,
            },
          },
        },
      });

      await this.countersService.incrementCounters(
        effectiveSchoolId,
        'class-subjects',
        { total: 1 },
        'list',
        tx as any,
      );

      return created;
    });

    return classSubject as ClassSubjectWithRelationsEntity;
  }

  /**
   * Bulk assign subjects to a class
   */
  async bulkAssign(
    dto: BulkAssignSubjectsDto,
    requestSchoolId?: string,
  ): Promise<BulkAssignResultEntity> {
    const effectiveSchoolId = this.resolveSchoolScope(requestSchoolId, dto.schoolId);

    // Verify class and school exist
    await this.ensureSchoolExists(effectiveSchoolId);
    await this.ensureClassExists(dto.classId, effectiveSchoolId);

    const created: ClassSubjectWithRelationsEntity[] = [];
    const skipped: Array<{ subjectId: string; teacherId: string; reason: string }> = [];

    for (const assignment of dto.assignments) {
      try {
        // Check if subject exists
        await this.ensureSubjectExists(assignment.subjectId, effectiveSchoolId);

        // Check if teacher exists
        await this.ensureTeacherExists(assignment.teacherId, effectiveSchoolId);

        // Check if assignment already exists
        const existing = await this.prisma.classSubjects.findFirst({
          where: {
            classId: dto.classId,
            subjectId: assignment.subjectId,
          },
        });

        if (existing) {
          skipped.push({
            subjectId: assignment.subjectId,
            teacherId: assignment.teacherId,
            reason: 'Subject already assigned to this class',
          });
          continue;
        }

        // Create the assignment
        const classSubject = await this.prisma.classSubjects.create({
          data: {
            classId: dto.classId,
            schoolId: effectiveSchoolId,
            subjectId: assignment.subjectId,
            teacherId: assignment.teacherId,
          },
          include: {
            classes: {
              select: {
                id: true,
                name: true,
                nameAr: true,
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
            users: {
              select: {
                id: true,
                fullName: true,
                nameAr: true,
                email: true,
              },
            },
          },
        });

        created.push(classSubject as ClassSubjectWithRelationsEntity);
      } catch (error) {
        skipped.push({
          subjectId: assignment.subjectId,
          teacherId: assignment.teacherId,
          reason: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    if (created.length > 0) {
      await this.countersService.incrementCounters(
        effectiveSchoolId,
        'class-subjects',
        { total: created.length },
        'list',
      );
    }

    return {
      successCount: created.length,
      created,
      skipped,
    };
  }

  /**
   * Find all class subjects with pagination and filtering
   */
  async findAll(
    query: QueryClassSubjectsDto,
    requestSchoolId?: string,
  ): Promise<PaginatedClassSubjectsResponse> {
    const {
      schoolId,
      classId,
      subjectId,
      teacherId,
      page = 1,
      limit = 10,
      sortBy,
      sortOrder,
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    const effectiveSchoolId = requestSchoolId ?? schoolId;

    if (effectiveSchoolId) {
      where.schoolId = effectiveSchoolId;
    }

    if (classId) {
      where.classId = classId;
    }

    if (subjectId) {
      where.subjectId = subjectId;
    }

    if (teacherId) {
      where.teacherId = teacherId;
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder || 'desc';
    }

    // Execute queries
    const [classSubjects, total] = await Promise.all([
      this.prisma.classSubjects.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          classes: {
            select: {
              id: true,
              name: true,
              nameAr: true,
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
          users: {
            select: {
              id: true,
              fullName: true,
              nameAr: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.classSubjects.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: classSubjects as ClassSubjectWithRelationsEntity[],
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one class subject by ID
   */
  async findOne(id: string, requestSchoolId?: string): Promise<ClassSubjectWithRelationsEntity> {
    const classSubject = await this.prisma.classSubjects.findUnique({
      where: { id },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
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
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
    });

    if (!classSubject) {
      throw new NotFoundException(`Class subject with ID "${id}" not found`);
    }

    if (requestSchoolId && classSubject.classes?.schoolId !== requestSchoolId) {
      throw new NotFoundException(`Class subject with ID "${id}" not found`);
    }

    return classSubject as ClassSubjectWithRelationsEntity;
  }

  /**
   * Update teacher assignment for a class subject
   */
  async update(
    id: string,
    dto: UpdateClassSubjectDto,
    requestSchoolId?: string,
  ): Promise<ClassSubjectEntity> {
    // Ensure class subject exists
    const existing = await this.findOne(id, requestSchoolId);

    // Verify new teacher exists and belongs to school
    await this.ensureTeacherExists(dto.teacherId, existing.schoolId);

    const updated = await this.prisma.classSubjects.update({
      where: { id },
      data: {
        teacherId: dto.teacherId,
      },
    });

    return updated;
  }

  /**
   * Remove a class subject assignment
   */
  async remove(id: string, requestSchoolId?: string): Promise<ClassSubjectEntity> {
    // Ensure class subject exists
    await this.findOne(id, requestSchoolId);

    const deleted = await this.prisma.$transaction(async (tx) => {
      const removed = await tx.classSubjects.delete({
        where: { id },
      });

      await this.countersService.incrementCounters(
        removed.schoolId,
        'class-subjects',
        { total: -1 },
        'list',
        tx as any,
      );

      return removed;
    });

    return deleted;
  }

  /**
   * Get subjects for a specific class
   */
  async getSubjectsForClass(
    classId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureClassExists(classId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: { classId },
      include: {
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
      orderBy: {
        subjects: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Get classes for a specific subject
   */
  async getClassesForSubject(
    subjectId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureSubjectExists(subjectId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: {
        subjectId,
        ...(schoolId && { schoolId }),
      },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
          },
        },
      },
      orderBy: {
        classes: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Get classes for a specific teacher
   */
  async getClassesForTeacher(
    teacherId: string,
    schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    if (schoolId) {
      await this.ensureTeacherExists(teacherId, schoolId);
    }

    const classSubjects = await this.prisma.classSubjects.findMany({
      where: {
        teacherId,
        ...(schoolId && { schoolId }),
      },
      include: {
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            schoolId: true,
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
      },
      orderBy: {
        classes: {
          name: 'asc',
        },
      },
    });

    return classSubjects as ClassSubjectWithRelationsEntity[];
  }

  /**
   * Check if teacher teaches a specific subject in a class
   */
  async teacherTeachesSubject(
    teacherId: string,
    classId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<boolean> {
    if (schoolId) {
      try {
        await this.ensureClassExists(classId, schoolId);
        await this.ensureSubjectExists(subjectId, schoolId);
        await this.ensureTeacherExists(teacherId, schoolId);
      } catch {
        return false;
      }
    }

    const count = await this.prisma.classSubjects.count({
      where: {
        teacherId,
        classId,
        subjectId,
        ...(schoolId && { schoolId }),
      },
    });

    return count > 0;
  }

  /**
   * Assert that the authenticated teacher owns the given class in the school.
   *
   * Returns 404 when the class or teacher record does not exist in the school.
   * Returns 403 when the teacher is valid but not assigned to the class.
   */
  async assertTeacherOwnsClass(
    teacherId: string,
    classId: string,
    schoolId: string,
  ): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher record not found for current user in this school`);
    }

    const classEntity = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found in this school`);
    }

    const ownsClass = await this.prisma.classSubjects.count({
      where: {
        teacherId,
        classId,
        schoolId,
      },
    });

    if (!ownsClass) {
      throw new ForbiddenException(`Teacher does not have access to class "${classId}"`);
    }
  }

  // ========== Private Helper Methods ==========

  /**
   * Ensure school exists
   */
  private async ensureSchoolExists(schoolId: string): Promise<void> {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, isDeleted: true },
    });

    if (!school || school.isDeleted) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }
  }

  /**
   * Ensure class exists and belongs to school
   */
  private async ensureClassExists(classId: string, schoolId: string): Promise<void> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { id: true, schoolId: true, isDeleted: true },
    });

    if (!classEntity || classEntity.isDeleted) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    if (classEntity.schoolId !== schoolId) {
      throw new BadRequestException(`Class "${classId}" does not belong to school "${schoolId}"`);
    }
  }

  /**
   * Ensure subject exists and belongs to school
   */
  private async ensureSubjectExists(subjectId: string, schoolId: string): Promise<void> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { id: true, schoolId: true, isDeleted: true },
    });

    if (!subject || subject.isDeleted) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }

    if (subject.schoolId !== schoolId) {
      throw new BadRequestException(
        `Subject "${subjectId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Ensure teacher exists and belongs to school
   */
  private async ensureTeacherExists(teacherId: string, schoolId: string): Promise<void> {
    // Check if user exists
    const user = await this.prisma.users.findUnique({
      where: { id: teacherId },
      select: { id: true, isDeleted: true },
    });

    if (!user || user.isDeleted) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }

    // Check if user is a teacher at this school
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherId,
        schoolId,
        isDeleted: false,
      },
    });

    if (!teacher) {
      throw new BadRequestException(
        `User "${teacherId}" is not registered as a teacher at school "${schoolId}"`,
      );
    }
  }

  /**
   * Ensure no duplicate class-subject assignment exists
   */
  private async ensureDuplicateNotExists(classId: string, subjectId: string): Promise<void> {
    const existing = await this.prisma.classSubjects.findFirst({
      where: {
        classId,
        subjectId,
      },
    });

    if (existing) {
      throw new ConflictException(`Subject is already assigned to this class`);
    }
  }
}
