import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CreateClassDto, QueryClassesDto, UpdateClassDto } from './dto';
import {
  ClassCapacityCheckEntity,
  ClassEntity,
  ClassWithRelationsEntity,
  PaginatedClassesResponse,
} from './entities/class.entity';
import { ClassRepository } from './repositories/class.repository';

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ClassRepository,
  ) {}

  /**
   * Create a new class
   */
  async create(dto: CreateClassDto): Promise<ClassEntity> {
    // Verify school exists
    await this.ensureSchoolExists(dto.schoolId);

    // Verify grade level exists and belongs to the school
    await this.ensureGradeLevelExists(dto.gradeLevelId, dto.schoolId);

    // Check for duplicate name within school
    await this.ensureNameIsUnique(dto.schoolId, dto.name);

    // Validate capacity constraints
    this.validateCapacity(dto.maxStudents, dto.minStudents);

    const classEntity = await this.prisma.classes.create({
      data: {
        schoolId: dto.schoolId,
        name: dto.name,
        nameAr: dto.nameAr || '',
        gradeLevelId: dto.gradeLevelId,
        maxStudents: dto.maxStudents ?? 35,
        minStudents: dto.minStudents ?? 10,
      },
    });

    return classEntity;
  }

  /**
   * Find all classes with pagination, filtering, and sorting
   */
  async findAll(query: QueryClassesDto, user?: any): Promise<PaginatedClassesResponse> {
    const {
      schoolId,
      gradeLevelId,
      search,
      page = 1,
      limit = 10,
      sortBy,
      sortOrder,
      includeDeleted,
    } = query;

    console.log('Find all classes query:', query);

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      ...(includeDeleted === true ? { isDeleted: true } : { isDeleted: false }),
    };
    console.log('schoolId:', schoolId);

    // If schoolId is provided in query, use it
    if (schoolId) {
      where.schoolId = schoolId;
    }
    // If no schoolId in query and user is not admin/super-admin/principal, filter by user's school
    else if (user && user.schoolId && !['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL'].includes(user.role)) {
      where.schoolId = user.schoolId;
    }

    if (gradeLevelId) {
      where.gradeLevelId = gradeLevelId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder || 'asc';
    }

    // Execute queries
    const [classes, total] = await Promise.all([
      this.prisma.classes.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          gradeLevels: {
            select: {
              id: true,
              name: true,
              nameAr: true,
              code: true,
            },
          },
          _count: {
            select: {
              students: {
                where: { isDeleted: false },
              },
            },
          },
        },
      }),
      this.prisma.classes.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    // Map to include student count
    const data = classes.map((cls) => ({
      ...cls,
      studentCount: cls._count.students,
      _count: undefined,
    })) as ClassWithRelationsEntity[];

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one class by ID
   */
  async findOne(id: string, includeRelations = false): Promise<ClassWithRelationsEntity> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id },
      include: includeRelations
        ? {
            gradeLevels: {
              select: {
                id: true,
                name: true,
                nameAr: true,
                code: true,
              },
            },
            _count: {
              select: {
                students: {
                  where: { isDeleted: false },
                },
              },
            },
          }
        : undefined,
    });

    if (!classEntity || classEntity.isDeleted) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    if (includeRelations) {
      return {
        ...classEntity,
        studentCount: (classEntity as any)._count?.students || 0,
      } as ClassWithRelationsEntity;
    }

    return classEntity as ClassWithRelationsEntity;
  }

  /**
   * Update a class
   */
  async update(id: string, dto: UpdateClassDto): Promise<ClassEntity> {
    console.log('Update class dto :', dto);
    // Ensure class exists
    const existing = await this.findOne(id);

    // If name is being changed, check uniqueness
    if (dto.name && dto.name !== existing.name) {
      await this.ensureNameIsUnique(existing.schoolId, dto.name, id);
    }

    // If grade level is being changed, verify it exists and belongs to the school
    if (dto.gradeLevelId && dto.gradeLevelId !== existing.gradeLevelId) {
      await this.ensureGradeLevelExists(dto.gradeLevelId, existing.schoolId);
    }

    // Validate capacity constraints
    if (dto.maxStudents !== undefined || dto.minStudents !== undefined) {
      const maxStudents = dto.maxStudents ?? existing.maxStudents;
      const minStudents = dto.minStudents ?? existing.minStudents;
      this.validateCapacity(maxStudents, minStudents);

      // Check if new max capacity would violate current student count
      if (dto.maxStudents !== undefined) {
        await this.ensureCapacityNotExceeded(id, dto.maxStudents);
      }
    }

    const updated = await this.prisma.classes.update({
      where: { id },
      data: {
        name: dto.name,
        nameAr: dto.nameAr,
        gradeLevelId: dto.gradeLevelId,
        maxStudents: dto.maxStudents,
        minStudents: dto.minStudents,
      },
    });

    return updated;
  }

  /**
   * Soft delete a class
   */
  async remove(id: string, deletedBy: string): Promise<ClassEntity> {
    // Ensure class exists
    await this.findOne(id);

    // Check if class has students
    const studentCount = await this.prisma.students.count({
      where: {
        classId: id,
        isDeleted: false,
      },
    });

    if (studentCount > 0) {
      throw new BadRequestException(
        `Cannot delete class. It has ${studentCount} enrolled student(s). Please reassign students first.`,
      );
    }

    const deleted = await this.prisma.classes.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });

    return deleted;
  }

  /**
   * Restore a soft-deleted class
   */
  async restore(id: string): Promise<ClassEntity> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id },
    });

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    if (!classEntity.isDeleted) {
      throw new BadRequestException(`Class with ID "${id}" is not deleted`);
    }

    // Check for conflicts with existing active classes
    await this.ensureNameIsUnique(classEntity.schoolId, classEntity.name, id);

    // Verify grade level still exists
    await this.ensureGradeLevelExists(classEntity.gradeLevelId, classEntity.schoolId);

    const restored = await this.prisma.classes.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });

    return restored;
  }

  /**
   * Check class capacity
   */
  async checkCapacity(id: string): Promise<ClassCapacityCheckEntity> {
    const classEntity = await this.findOne(id);

    const currentStudents = await this.prisma.students.count({
      where: {
        classId: id,
        isDeleted: false,
      },
    });

    const maxStudents = classEntity.maxStudents || 35;
    const minStudents = classEntity.minStudents || 10;
    const availableSlots = maxStudents - currentStudents;
    const isFull = currentStudents >= maxStudents;
    const meetsMinimum = currentStudents >= minStudents;

    return {
      currentStudents,
      maxStudents,
      minStudents,
      availableSlots,
      isFull,
      meetsMinimum,
    };
  }

  /**
   * Check if user has access to a class (via school access)
   */
  async checkAccess(classId: string, schoolId: string): Promise<boolean> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { schoolId: true, isDeleted: true },
    });

    if (!classEntity || classEntity.isDeleted) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    return classEntity.schoolId === schoolId;
  }

  /**
   * Get classes by school ID (helper for other modules)
   */
  async findBySchool(schoolId: string): Promise<ClassEntity[]> {
    return this.prisma.classes.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Get classes by grade level ID (helper for other modules)
   */
  async findByGradeLevel(gradeLevelId: string): Promise<ClassEntity[]> {
    return this.prisma.classes.findMany({
      where: {
        gradeLevelId,
        isDeleted: false,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Check if a class can accept more students
   */
  async canAcceptStudents(classId: string, additionalStudents = 1): Promise<boolean> {
    const capacity = await this.checkCapacity(classId);
    return capacity.availableSlots >= additionalStudents;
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
   * Ensure grade level exists and belongs to the school
   */
  private async ensureGradeLevelExists(gradeLevelId: string, schoolId: string): Promise<void> {
    const gradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id: gradeLevelId },
      select: { id: true, schoolId: true, isDeleted: true },
    });

    if (!gradeLevel || gradeLevel.isDeleted) {
      throw new NotFoundException(`Grade level with ID "${gradeLevelId}" not found`);
    }

    if (gradeLevel.schoolId !== schoolId) {
      throw new BadRequestException(
        `Grade level "${gradeLevelId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Ensure class name is unique within school
   */
  private async ensureNameIsUnique(
    schoolId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.prisma.classes.findFirst({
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
      throw new ConflictException(`Class with name "${name}" already exists in this school`);
    }
  }

  /**
   * Validate capacity constraints
   */
  private validateCapacity(maxStudents?: number | null, minStudents?: number | null): void {
    if (maxStudents !== undefined && maxStudents !== null && maxStudents < 1) {
      throw new BadRequestException('Maximum students must be at least 1');
    }

    if (minStudents !== undefined && minStudents !== null && minStudents < 0) {
      throw new BadRequestException('Minimum students cannot be negative');
    }

    if (
      maxStudents !== undefined &&
      maxStudents !== null &&
      minStudents !== undefined &&
      minStudents !== null &&
      minStudents > maxStudents
    ) {
      throw new BadRequestException('Minimum students cannot be greater than maximum students');
    }
  }

  /**
   * Ensure new max capacity doesn't violate current student count
   */
  private async ensureCapacityNotExceeded(classId: string, newMaxStudents: number): Promise<void> {
    const currentStudents = await this.prisma.students.count({
      where: {
        classId,
        isDeleted: false,
      },
    });

    if (currentStudents > newMaxStudents) {
      throw new BadRequestException(
        `Cannot set max capacity to ${newMaxStudents}. Class currently has ${currentStudents} students.`,
      );
    }
  }
}
