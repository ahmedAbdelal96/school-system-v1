import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreateSubjectDto, QuerySubjectsDto, UpdateSubjectDto } from './dto';
import { PaginatedSubjectsResponse, SubjectEntity } from './entities/subject.entity';
import { CountersService } from '../../platform/counters/counters.service';

@Injectable()
export class SubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext('SubjectsService');
  }

  /**
   * Create a new subject
   */
  async create(dto: CreateSubjectDto): Promise<SubjectEntity> {
    try {
      // Verify school exists
      await this.ensureSchoolExists(dto.schoolId);

      // Check for duplicate code within school
      await this.ensureCodeIsUnique(dto.schoolId, dto.code);

      // Check for duplicate name within school
      await this.ensureNameIsUnique(dto.schoolId, dto.name);

      const subject = await this.prisma.$transaction(async (tx) => {
        const created = await tx.subjects.create({
          data: {
            schoolId: dto.schoolId,
            name: dto.name,
            nameAr: dto.nameAr || '',
            code: dto.code,
            description: dto.description,
          },
        });

        await this.countersService.incrementCounters(
          dto.schoolId,
          'subjects',
          { total: 1, active: 1 },
          'list',
          tx as any,
        );

        return created;
      });

      // Log successful creation
      this.logger.info(`Subject created: ${dto.name} (${dto.code})`);

      return subject;
    } catch (error) {
      // Log creation failure
      this.logger.error(
        `Failed to create subject: ${error.message}`,
        error.stack,
        'SubjectsService',
      );
      throw error;
    }
  }

  /**
   * Find all subjects with pagination, filtering, and sorting
   */
  async findAll(query: QuerySubjectsDto): Promise<PaginatedSubjectsResponse> {
    const { schoolId, search, page = 1, limit = 10, sortBy, sortOrder, includeDeleted } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      // Only filter by isDeleted if includeDeleted is false
      // If includeDeleted is true, don't add any filter (get all subjects)
      ...(includeDeleted !== true && { isDeleted: false }),
    };

    if (schoolId) {
      where.schoolId = schoolId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder || 'asc';
    }

    // Execute queries
    this.logger.log(
      `Finding all subjects - Page: ${page}, Limit: ${limit} , SchoolId: ${schoolId}, Search: ${search},
       SortBy: ${sortBy}, SortOrder: ${sortOrder}, IncludeDeleted: ${includeDeleted}`,
    );
    const [subjects, total] = await Promise.all([
      this.prisma.subjects.findMany({
        where,
        skip,
        take: limit,
        orderBy,
      }),
      this.prisma.subjects.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: subjects,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Find one subject by ID
   */
  async findOne(id: string): Promise<SubjectEntity> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id },
    });

    if (!subject || subject.isDeleted) {
      throw new NotFoundException(`Subject with ID "${id}" not found`);
    }

    return subject;
  }

  /**
   * Update a subject
   */
  async update(id: string, dto: UpdateSubjectDto): Promise<SubjectEntity> {
    // Ensure subject exists
    const existing = await this.findOne(id);

    // If code is being changed, check uniqueness
    if (dto.code && dto.code !== existing.code) {
      await this.ensureCodeIsUnique(existing.schoolId, dto.code, id);
    }

    // If name is being changed, check uniqueness
    if (dto.name && dto.name !== existing.name) {
      await this.ensureNameIsUnique(existing.schoolId, dto.name, id);
    }

    const updated = await this.prisma.subjects.update({
      where: { id },
      data: {
        name: dto.name,
        nameAr: dto.nameAr,
        code: dto.code,
        description: dto.description,
      },
    });

    return updated;
  }

  /**
   * Soft delete a subject
   */
  async remove(id: string, deletedBy: string): Promise<SubjectEntity> {
    // Ensure subject exists
    await this.findOne(id);

    // Check if subject is in use
    await this.ensureSubjectNotInUse(id);

    const deleted = await this.prisma.$transaction(async (tx) => {
      const deletedRow = await tx.subjects.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy,
        },
      });

      await this.countersService.incrementCounters(
        deletedRow.schoolId,
        'subjects',
        { active: -1, deleted: 1 },
        'list',
        tx as any,
      );

      return deletedRow;
    });

    return deleted;
  }

  /**
   * Restore a soft-deleted subject
   */
  async restore(id: string): Promise<SubjectEntity> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID "${id}" not found`);
    }

    if (!subject.isDeleted) {
      throw new BadRequestException(`Subject with ID "${id}" is not deleted`);
    }

    // Check for conflicts with existing active subjects
    await this.ensureCodeIsUnique(subject.schoolId, subject.code, id);
    await this.ensureNameIsUnique(subject.schoolId, subject.name, id);

    const restored = await this.prisma.$transaction(async (tx) => {
      const restoredRow = await tx.subjects.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
          deletedBy: null,
        },
      });

      await this.countersService.incrementCounters(
        restoredRow.schoolId,
        'subjects',
        { active: 1, deleted: -1 },
        'list',
        tx as any,
      );

      return restoredRow;
    });

    return restored;
  }

  /**
   * Check if user has access to a subject (via school access)
   */
  async checkAccess(subjectId: string, schoolId: string): Promise<boolean> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { schoolId: true, isDeleted: true },
    });

    if (!subject || subject.isDeleted) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }

    return subject.schoolId === schoolId;
  }

  /**
   * Get subjects by school ID (helper for other modules)
   */
  async findBySchool(schoolId: string): Promise<SubjectEntity[]> {
    return this.prisma.subjects.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      orderBy: {
        name: 'asc',
      },
    });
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
   * Ensure subject code is unique within school
   */
  private async ensureCodeIsUnique(
    schoolId: string,
    code: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.prisma.subjects.findFirst({
      where: {
        schoolId,
        code,
        isDeleted: false,
        ...(excludeId && { id: { not: excludeId } }),
      },
    });

    if (existing) {
      throw new ConflictException(`Subject with code "${code}" already exists in this school`);
    }
  }

  /**
   * Ensure subject name is unique within school
   */
  private async ensureNameIsUnique(
    schoolId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.prisma.subjects.findFirst({
      where: {
        schoolId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
        isDeleted: false,
        ...(excludeId && { id: { not: excludeId } }),
      },
    });

    if (existing) {
      throw new ConflictException(`Subject with name "${name}" already exists in this school`);
    }
  }

  /**
   * Ensure subject is not in use before deletion
   */
  private async ensureSubjectNotInUse(subjectId: string): Promise<void> {
    // Check if subject is assigned to any classes
    const classSubjectCount = await this.prisma.classSubjects.count({
      where: {
        subjectId,
      },
    });

    if (classSubjectCount > 0) {
      throw new BadRequestException(
        `Cannot delete subject. It is assigned to ${classSubjectCount} class(es)`,
      );
    }

    // Check if subject has any exams
    const examCount = await this.prisma.exams.count({
      where: {
        subjectId,
      },
    });

    if (examCount > 0) {
      throw new BadRequestException(`Cannot delete subject. It has ${examCount} exam(s)`);
    }

    // Check if subject has any homework
    const homeworkCount = await this.prisma.homework.count({
      where: {
        subjectId,
      },
    });

    if (homeworkCount > 0) {
      throw new BadRequestException(
        `Cannot delete subject. It has ${homeworkCount} homework assignment(s)`,
      );
    }

    // Check if subject has any timetable entries
    const timetableCount = await this.prisma.timetables.count({
      where: {
        subjectId,
      },
    });

    if (timetableCount > 0) {
      throw new BadRequestException(
        `Cannot delete subject. It has ${timetableCount} timetable entry/entries`,
      );
    }
  }
}
