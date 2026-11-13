import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CreateTeacherDto, QueryTeachersDto } from './dto';
import {
  PaginatedTeachersResponse,
  TeacherEntity,
  TeacherWithUserEntity,
} from './entities/teacher.entity';
import { UserEntity } from '../../platform/users/entities/user.entity';

@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new teacher
   */
  async create(dto: CreateTeacherDto): Promise<TeacherWithUserEntity> {
    // Verify school exists
    await this.ensureSchoolExists(dto.schoolId);

    // Verify user exists and has TEACHER role
    await this.ensureUserIsTeacher(dto.userId);

    // Check if user is already a teacher at this school
    await this.ensureTeacherNotExists(dto.userId, dto.schoolId);

    // Create teacher
    const teacher = await this.prisma.teachers.create({
      data: {
        userId: dto.userId,
        schoolId: dto.schoolId,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },
    });

    return teacher as TeacherWithUserEntity;
  }

  /**
   * Find all teachers with pagination, filtering, and sorting
   */
  async findAll(
    query: QueryTeachersDto,
    currentUser: UserEntity,
  ): Promise<PaginatedTeachersResponse> {
    const { schoolId, search, page = 1, limit = 10, sortBy, sortOrder } = query;
    console.log('currentUser in findAll', currentUser);
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      isDeleted: false,
    };

    if (schoolId) {
      where.schoolId = schoolId;
    } else if (currentUser.schoolId) {
      where.schoolId = currentUser.schoolId;
    }

    if (search) {
      where.users = {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { nameAr: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy] = sortOrder || 'desc';
    }

    // Execute queries
    const [teachers, total] = await Promise.all([
      this.prisma.teachers.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
              nameAr: true,
              email: true,
              phone: true,
              avatar: true,
            },
          },
        },
      }),
      this.prisma.teachers.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: teachers as TeacherWithUserEntity[],
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Find one teacher by ID
   */
  async findOne(id: string, includeUser = true): Promise<TeacherWithUserEntity> {
    const teacher = await this.prisma.teachers.findUnique({
      where: { id },
      include: includeUser
        ? {
            users: {
              select: {
                id: true,
                fullName: true,
                nameAr: true,
                email: true,
                phone: true,
                avatar: true,
              },
            },
          }
        : undefined,
    });

    if (!teacher || teacher.isDeleted) {
      throw new NotFoundException(`Teacher with ID "${id}" not found`);
    }

    return teacher as TeacherWithUserEntity;
  }

  /**
   * Find teacher by user ID and school ID
   */
  async findByUserAndSchool(
    userId: string,
    schoolId: string,
  ): Promise<TeacherWithUserEntity | null> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId,
        schoolId,
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },
    });

    return teacher as TeacherWithUserEntity | null;
  }

  /**
   * Soft delete a teacher
   */
  async remove(id: string, deletedBy: string): Promise<TeacherEntity> {
    // Ensure teacher exists
    await this.findOne(id, false);

    // Check if teacher has active assignments
    await this.ensureTeacherNotInUse(id);

    const deleted = await this.prisma.teachers.update({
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
   * Restore a soft-deleted teacher
   */
  async restore(id: string): Promise<TeacherEntity> {
    const teacher = await this.prisma.teachers.findUnique({
      where: { id },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${id}" not found`);
    }

    if (!teacher.isDeleted) {
      throw new BadRequestException(`Teacher with ID "${id}" is not deleted`);
    }

    // Verify user and school still exist
    await this.ensureUserIsTeacher(teacher.userId);
    await this.ensureSchoolExists(teacher.schoolId);

    // Check for conflicts
    await this.ensureTeacherNotExists(teacher.userId, teacher.schoolId, id);

    const restored = await this.prisma.teachers.update({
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
   * Check if user has access to a teacher (via school access)
   */
  async checkAccess(teacherId: string, schoolId: string): Promise<boolean> {
    const teacher = await this.prisma.teachers.findUnique({
      where: { id: teacherId },
      select: { schoolId: true, isDeleted: true },
    });

    if (!teacher || teacher.isDeleted) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }

    return teacher.schoolId === schoolId;
  }

  /**
   * Get teachers by school ID (helper for other modules)
   */
  async findBySchool(schoolId: string): Promise<TeacherWithUserEntity[]> {
    const teachers = await this.prisma.teachers.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },
      orderBy: {
        users: {
          fullName: 'asc',
        },
      },
    });

    return teachers as TeacherWithUserEntity[];
  }

  /**
   * Get teacher by user ID (helper for other modules)
   */
  async findByUserId(userId: string): Promise<TeacherWithUserEntity[]> {
    const teachers = await this.prisma.teachers.findMany({
      where: {
        userId,
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
            avatar: true,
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

    return teachers as TeacherWithUserEntity[];
  }

  /**
   * Check if user is a teacher at any school
   */
  async isTeacher(userId: string): Promise<boolean> {
    const count = await this.prisma.teachers.count({
      where: {
        userId,
        isDeleted: false,
      },
    });

    return count > 0;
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
   * Ensure user exists and has TEACHER role
   */
  private async ensureUserIsTeacher(userId: string): Promise<void> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        roleId: true,
        isDeleted: true,
        roles: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!user || user.isDeleted) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    if (!user.roles || user.roles.name !== 'Teacher') {
      throw new BadRequestException(
        `User with ID "${userId}" does not have TEACHER role. Current role: ${user.roles?.name || 'None'}`,
      );
    }
  }

  /**
   * Ensure teacher doesn't already exist for this user-school combination
   */
  private async ensureTeacherNotExists(
    userId: string,
    schoolId: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.prisma.teachers.findFirst({
      where: {
        userId,
        schoolId,
        isDeleted: false,
        ...(excludeId && { id: { not: excludeId } }),
      },
    });

    if (existing) {
      throw new ConflictException(`User is already registered as a teacher at this school`);
    }
  }

  /**
   * Ensure teacher is not in use before deletion
   */
  private async ensureTeacherNotInUse(teacherId: string): Promise<void> {
    // Check if teacher has any class subjects assigned
    const classSubjectCount = await this.prisma.classSubjects.count({
      where: {
        teacherId,
      },
    });

    if (classSubjectCount > 0) {
      throw new BadRequestException(
        `Cannot delete teacher. They are assigned to ${classSubjectCount} class subject(s). Please reassign first.`,
      );
    }

    // Check if teacher has any homework assignments
    const homeworkCount = await this.prisma.homework.count({
      where: {
        teacherId,
      },
    });

    if (homeworkCount > 0) {
      throw new BadRequestException(
        `Cannot delete teacher. They have ${homeworkCount} homework assignment(s).`,
      );
    }

    // Check if teacher has any timetable entries
    const timetableCount = await this.prisma.timetables.count({
      where: {
        teacherId,
      },
    });

    if (timetableCount > 0) {
      throw new BadRequestException(
        `Cannot delete teacher. They have ${timetableCount} timetable entry/entries.`,
      );
    }
  }
}
