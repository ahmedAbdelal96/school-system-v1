import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CountersService } from '../../platform/counters/counters.service';
import { CreateTeacherSubjectDto, QueryTeacherSubjectsDto, UpdateTeacherSubjectDto } from './dto';
import {
  PaginatedTeacherSubjectsResponse,
  TeacherSubjectWithRelations,
} from './entities/teacher-subject.entity';

@Injectable()
export class TeacherSubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext('TeacherSubjectsService');
  }

  private resolveSchoolScope(
    requestSchoolId?: string,
    payloadSchoolId?: string,
  ): string | undefined {
    if (requestSchoolId && payloadSchoolId && requestSchoolId !== payloadSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return requestSchoolId ?? payloadSchoolId;
  }

  /**
   * @desc Create a new teacher-subject assignment
   * @param dto - The data for creating the teacher-subject assignment
   * @returns The created teacher-subject assignment
   */
  async create(
    dto: CreateTeacherSubjectDto,
    requestSchoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    try {
      const effectiveSchoolId = this.resolveSchoolScope(requestSchoolId, dto.schoolId);

      if (!effectiveSchoolId) {
        throw new BadRequestException('School ID is required');
      }

      // Verify school exists
      const school = await this.prisma.schools.findUnique({
        where: { id: effectiveSchoolId },
      });

      if (!school) {
        throw new NotFoundException(`School with ID "${effectiveSchoolId}" not found`);
      }

      // Verify teacher exists and belongs to the school
      const teacher = await this.prisma.teachers.findFirst({
        where: {
          userId: dto.teacherId,
          schoolId: effectiveSchoolId,
          isDeleted: false,
        },
        include: {
          users: true,
        },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher with ID "${dto.teacherId}" not found in this school`);
      }

      // Verify subject exists and belongs to the school
      const subject = await this.prisma.subjects.findFirst({
        where: {
          id: dto.subjectId,
          schoolId: effectiveSchoolId,
          isDeleted: false,
        },
      });

      if (!subject) {
        throw new NotFoundException(`Subject with ID "${dto.subjectId}" not found in this school`);
      }

      // Check if assignment already exists
      const existing = await this.prisma.teacherSubjects.findFirst({
        where: {
          teacherId: dto.teacherId,
          subjectId: dto.subjectId,
          schoolId: effectiveSchoolId,
          isDeleted: false,
        },
      });

      if (existing) {
        throw new ConflictException(
          'This teacher is already assigned to this subject in this school',
        );
      }

      // Create the assignment
      const teacherSubject = await this.prisma.$transaction(async (tx) => {
        const created = await tx.teacherSubjects.create({
          data: {
            teacherId: dto.teacherId,
            subjectId: dto.subjectId,
            schoolId: effectiveSchoolId,
            qualificationLevel: dto.qualificationLevel,
            yearsOfExperience: dto.yearsOfExperience || 0,
            notes: dto.notes,
            isActive: dto.isActive !== undefined ? dto.isActive : true,
          },
          include: {
            users: {
              select: {
                id: true,
                fullName: true,
                email: true,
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
            schools: {
              select: {
                id: true,
                name: true,
                nameAr: true,
              },
            },
          },
        });

        await this.countersService.incrementCounters(
          effectiveSchoolId,
          'teacher-subjects',
          {
            total: 1,
            [created.isActive ? 'active' : 'inactive']: 1,
          },
          'list',
          tx as any,
        );

        return created;
      });

      this.logger.info(
        `Teacher-Subject assignment created: Teacher ${teacher.users.fullName} assigned to ${subject.name}`,
      );

      return teacherSubject;
    } catch (error) {
      this.logger.error(
        `Failed to create teacher-subject assignment: ${error.message}`,
        error.stack,
        'TeacherSubjectsService',
      );
      throw error;
    }
  }

  /**
   * Find all teacher-subject assignments with pagination and filtering
   */
  async findAll(
    query: QueryTeacherSubjectsDto,
    requestSchoolId?: string,
  ): Promise<PaginatedTeacherSubjectsResponse> {
    const {
      schoolId,
      teacherId,
      subjectId,
      isActive,
      search,
      page = 1,
      limit = 10,
      sortBy,
      sortOrder = 'desc',
      includeDeleted = false,
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      isDeleted: includeDeleted,
    };

    const effectiveSchoolId = requestSchoolId ?? schoolId;

    if (effectiveSchoolId) {
      where.schoolId = effectiveSchoolId;
    }

    if (teacherId) {
      where.teacherId = teacherId;
    }

    if (subjectId) {
      where.subjectId = subjectId;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search) {
      where.OR = [
        {
          users: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
        {
          subjects: {
            name: { contains: search, mode: 'insensitive' },
          },
        },
        {
          subjects: {
            nameAr: { contains: search, mode: 'insensitive' },
          },
        },
        {
          subjects: {
            code: { contains: search, mode: 'insensitive' },
          },
        },
      ];
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder;
    } else {
      orderBy.createdAt = 'desc';
    }

    this.logger.log(
      `Finding teacher-subject assignments - Page: ${page}, Limit: ${limit}, SchoolId: ${effectiveSchoolId}`,
    );

    // Execute queries
    const [data, total] = await Promise.all([
      this.prisma.teacherSubjects.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
              email: true,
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
          schools: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      }),
      this.prisma.teacherSubjects.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one teacher-subject assignment by ID
   */
  async findOne(id: string, requestSchoolId?: string): Promise<TeacherSubjectWithRelations> {
    const teacherSubject = await this.prisma.teacherSubjects.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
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
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    });

    if (!teacherSubject || teacherSubject.isDeleted) {
      throw new NotFoundException(`Teacher-Subject assignment with ID "${id}" not found`);
    }

    if (requestSchoolId && teacherSubject.schoolId !== requestSchoolId) {
      throw new NotFoundException(`Teacher-Subject assignment with ID "${id}" not found`);
    }

    return teacherSubject;
  }

  /**
   * Update a teacher-subject assignment
   */
  async update(
    id: string,
    dto: UpdateTeacherSubjectDto,
    requestSchoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    // Ensure assignment exists
    await this.findOne(id, requestSchoolId);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const before = await tx.teacherSubjects.findUnique({
          where: { id },
          select: { isActive: true, schoolId: true },
        });

        const item = await tx.teacherSubjects.update({
          where: { id },
          data: {
            qualificationLevel: dto.qualificationLevel,
            yearsOfExperience: dto.yearsOfExperience,
            notes: dto.notes,
            isActive: dto.isActive,
          },
          include: {
            users: {
              select: {
                id: true,
                fullName: true,
                email: true,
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
            schools: {
              select: {
                id: true,
                name: true,
                nameAr: true,
              },
            },
          },
        });

        if (before && before.isActive !== item.isActive) {
          await this.countersService.transitionStatus(
            before.schoolId,
            'teacher-subjects',
            before.isActive ? 'active' : 'inactive',
            item.isActive ? 'active' : 'inactive',
            'list',
            tx as any,
          );
        }

        return item;
      });

      this.logger.info(`Teacher-Subject assignment updated: ${id}`);

      return updated;
    } catch (error) {
      this.logger.error(
        `Failed to update teacher-subject assignment: ${error.message}`,
        error.stack,
        'TeacherSubjectsService',
      );
      throw error;
    }
  }

  /**
   * Soft delete a teacher-subject assignment
   */
  async remove(id: string, requestSchoolId?: string): Promise<{ message: string }> {
    const assignment = await this.findOne(id, requestSchoolId);

    await this.prisma.$transaction(async (tx) => {
      await tx.teacherSubjects.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      });

      await this.countersService.incrementCounters(
        assignment.schoolId,
        'teacher-subjects',
        {
          total: -1,
          [assignment.isActive ? 'active' : 'inactive']: -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.info(`Teacher-Subject assignment soft deleted: ${id}`);

    return {
      message: 'Teacher-Subject assignment deleted successfully',
    };
  }

  /**
   * Restore a soft-deleted assignment
   */
  async restore(id: string, requestSchoolId?: string): Promise<TeacherSubjectWithRelations> {
    const assignment = await this.prisma.teacherSubjects.findUnique({
      where: { id },
    });

    if (!assignment) {
      throw new NotFoundException(`Teacher-Subject assignment with ID "${id}" not found`);
    }

    if (requestSchoolId && assignment.schoolId !== requestSchoolId) {
      throw new NotFoundException(`Teacher-Subject assignment with ID "${id}" not found`);
    }

    if (!assignment.isDeleted) {
      throw new BadRequestException('Assignment is not deleted');
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      const item = await tx.teacherSubjects.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
          deletedBy: null,
        },
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
              email: true,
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
          schools: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      });

      await this.countersService.incrementCounters(
        item.schoolId,
        'teacher-subjects',
        {
          total: 1,
          [item.isActive ? 'active' : 'inactive']: 1,
        },
        'list',
        tx as any,
      );

      return item;
    });

    this.logger.info(`Teacher-Subject assignment restored: ${id}`);

    return restored;
  }

  /**
   * Get subjects taught by a specific teacher
   */
  async getTeacherSubjects(
    teacherId: string,
    schoolId?: string,
  ): Promise<TeacherSubjectWithRelations[]> {
    if (schoolId) {
      const teacher = await this.prisma.teachers.findFirst({
        where: {
          userId: teacherId,
          schoolId,
          isDeleted: false,
        },
        select: { userId: true },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher with ID "${teacherId}" not found in this school`);
      }
    }

    const where: any = {
      teacherId,
      isDeleted: false,
      isActive: true,
    };

    if (schoolId) {
      where.schoolId = schoolId;
    }

    return await this.prisma.teacherSubjects.findMany({
      where,
      include: {
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
      },
    });
  }

  /**
   * Get teacher subjects for the authenticated teacher context.
   *
   * This is a thin alias around getTeacherSubjects so controllers can keep
   * resolving the current teacher from the authenticated user context.
   */
  async getMyTeacherSubjects(
    teacherId: string,
    schoolId?: string,
  ): Promise<TeacherSubjectWithRelations[]> {
    return this.getTeacherSubjects(teacherId, schoolId);
  }

  /**
   * Get teachers for a specific subject
   */
  async getSubjectTeachers(
    subjectId: string,
    schoolId?: string,
  ): Promise<TeacherSubjectWithRelations[]> {
    if (schoolId) {
      const subject = await this.prisma.subjects.findFirst({
        where: {
          id: subjectId,
          schoolId,
          isDeleted: false,
        },
        select: { id: true },
      });

      if (!subject) {
        throw new NotFoundException(`Subject with ID "${subjectId}" not found in this school`);
      }
    }

    const where: any = {
      subjectId,
      isDeleted: false,
      isActive: true,
    };

    if (schoolId) {
      where.schoolId = schoolId;
    }

    return await this.prisma.teacherSubjects.findMany({
      where,
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatar: true,
          },
        },
      },
    });
  }
}
