import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { Prisma } from '@prisma/client';
import { CreateTeacherNoteDto, UpdateTeacherNoteDto, QueryTeacherNotesDto } from './dto';
import { TeacherNoteEntity, TeacherNotesListResponse, TeacherNoteStatsEntity } from './entities';
import { CountersService } from '../../platform/counters/counters.service';

@Injectable()
export class TeacherNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(TeacherNotesService.name);
  }

  /**
   * Create a new teacher note
   */
  async create(
    createDto: CreateTeacherNoteDto,
    currentUserId: string,
    schoolId?: string,
  ): Promise<TeacherNoteEntity> {
    this.logger.log(`Creating teacher note for student: ${createDto.studentId}`, 'create');

    const actor = await this.resolveActorContext(currentUserId, schoolId);
    if (!actor.isTeacher && !actor.isElevated) {
      throw new ForbiddenException('Only teachers and school admins can create notes');
    }

    if (!actor.effectiveSchoolId) {
      throw new ForbiddenException('A school context is required to create teacher notes');
    }

    const student = await this.resolveStudentForNotes(createDto.studentId, actor.effectiveSchoolId);

    await this.ensureTeacherBelongsToSchool(createDto.teacherId, student.schoolId);

    if (createDto.teacherId !== currentUserId && !actor.isElevated) {
      throw new ForbiddenException('You can only create notes for yourself');
    }

    const note = await this.prisma.$transaction(async (tx) => {
      const created = await tx.teacherNotes.create({
        data: {
          schoolId: student.schoolId,
          studentId: student.id,
          teacherId: createDto.teacherId,
          note: createDto.note,
          isPrivate: createDto.isPrivate ?? true,
          date: createDto.date ? new Date(createDto.date) : new Date(),
        },
        include: {
          student: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
              classes: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
            },
          },
          teacher: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
            },
          },
        },
      });

      await this.countersService.incrementCounters(
        student.schoolId,
        'teacher-notes',
        {
          total: 1,
          [created.isPrivate ? 'private' : 'public']: 1,
        },
        'list',
        tx as any,
      );

      return created;
    });

    this.logger.log(`Teacher note created successfully: ${note.id}`, 'create');

    return this.mapToEntity(note);
  }

  /**
   * Get all teacher notes with pagination and filtering
   */
  async findAll(query: QueryTeacherNotesDto, schoolId?: string): Promise<TeacherNotesListResponse> {
    this.logger.log('Fetching teacher notes with filters', 'findAll');

    const {
      page = 1,
      limit = 10,
      studentId,
      teacherId,
      isPrivate,
      search,
      dateFrom,
      dateTo,
      sortBy = 'date',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};
    if (schoolId) where.schoolId = schoolId;
    if (studentId) where.studentId = studentId;
    if (teacherId) where.teacherId = teacherId;
    if (isPrivate !== undefined) where.isPrivate = isPrivate;

    if (search) {
      where.note = { contains: search, mode: 'insensitive' };
    }

    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    // Build order by
    const orderBy: any = {};
    orderBy[sortBy] = sortOrder;

    const [notes, total] = await Promise.all([
      this.prisma.teacherNotes.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          student: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
              classes: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
            },
          },
          teacher: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.teacherNotes.count({ where }),
    ]);

    return {
      data: notes.map(this.mapToEntity),
      total,
      page,
      limit,
    };
  }

  /**
   * Get a single teacher note by ID
   */
  async findOne(id: string, schoolId?: string): Promise<TeacherNoteEntity> {
    this.logger.log(`Fetching teacher note: ${id}`, 'findOne');

    const note = await this.prisma.teacherNotes.findFirst({
      where: {
        id,
        ...(schoolId && { schoolId }),
      },
      include: {
        student: {
          include: {
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
            classes: {
              select: {
                name: true,
                nameAr: true,
              },
            },
          },
        },
        teacher: {
          include: {
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
      },
    });

    if (!note) {
      throw new NotFoundException('Teacher note not found');
    }

    return this.mapToEntity(note);
  }

  /**
   * Update a teacher note
   */
  async update(
    id: string,
    updateDto: UpdateTeacherNoteDto,
    currentUserId: string,
    schoolId?: string,
  ): Promise<TeacherNoteEntity> {
    this.logger.log(`Updating teacher note: ${id}`, 'update');

    // Find the note and check permissions
    const existingNote = await this.prisma.teacherNotes.findFirst({
      where: {
        id,
        ...(schoolId && { schoolId }),
      },
    });

    if (!existingNote) {
      throw new NotFoundException('Teacher note not found');
    }

    // Check if user can update this note
    if (existingNote.teacherId !== currentUserId) {
      // Check if user is admin/superadmin
      const user = await this.prisma.users.findUnique({
        where: { id: currentUserId },
        select: { roleId: true },
      });

      const role = await this.prisma.roles.findUnique({
        where: { id: user?.roleId || '' },
        select: { name: true },
      });

      if (!['Superadmin', 'ITSupport', 'Admin'].includes(role?.name || '')) {
        throw new ForbiddenException('You can only update notes you created');
      }
    }

    const updatedNote = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.teacherNotes.update({
        where: { id },
        data: {
          note: updateDto.note,
          isPrivate: updateDto.isPrivate,
          date: updateDto.date ? new Date(updateDto.date) : undefined,
        },
        include: {
          student: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
              classes: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
            },
          },
          teacher: {
            include: {
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
            },
          },
        },
      });

      if (updateDto.isPrivate !== undefined && existingNote.isPrivate !== updateDto.isPrivate) {
        await this.countersService.transitionStatus(
          existingNote.schoolId,
          'teacher-notes',
          existingNote.isPrivate ? 'private' : 'public',
          updateDto.isPrivate ? 'private' : 'public',
          'list',
          tx as any,
        );
      }

      return updated;
    });

    this.logger.log(`Teacher note updated: ${id}`, 'update');

    return this.mapToEntity(updatedNote);
  }

  /**
   * Delete a teacher note
   */
  async remove(id: string, currentUserId: string, schoolId?: string): Promise<void> {
    this.logger.log(`Deleting teacher note: ${id}`, 'remove');

    // Find the note and check permissions
    const note = await this.prisma.teacherNotes.findFirst({
      where: {
        id,
        ...(schoolId && { schoolId }),
      },
    });

    if (!note) {
      throw new NotFoundException('Teacher note not found');
    }

    // Check if user can delete this note
    if (note.teacherId !== currentUserId) {
      // Check if user is admin/superadmin
      const user = await this.prisma.users.findUnique({
        where: { id: currentUserId },
        select: { roleId: true },
      });

      const role = await this.prisma.roles.findUnique({
        where: { id: user?.roleId || '' },
        select: { name: true },
      });

      if (!['Superadmin', 'ITSupport', 'Admin'].includes(role?.name || '')) {
        throw new ForbiddenException('You can only delete notes you created');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.teacherNotes.delete({
        where: { id },
      });

      await this.countersService.incrementCounters(
        note.schoolId,
        'teacher-notes',
        {
          total: -1,
          [note.isPrivate ? 'private' : 'public']: -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.log(`Teacher note deleted: ${id}`, 'remove');
  }

  /**
   * Get teacher notes statistics
   */
  async getStats(schoolId?: string): Promise<TeacherNoteStatsEntity> {
    this.logger.log('Fetching teacher notes statistics', 'getStats');

    const where = schoolId ? { schoolId } : {};

    const [countsByPrivacy, notesByTeacher, recentNotes, notesByMonth] = await Promise.all([
      this.prisma.teacherNotes.groupBy({
        by: ['isPrivate'],
        where,
        _count: { _all: true },
      }),

      this.prisma.teacherNotes.groupBy({
        by: ['teacherId'],
        where,
        _count: true,
        orderBy: { _count: { teacherId: 'desc' } },
        take: 10,
      }),

      this.prisma.teacherNotes.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          student: {
            include: {
              users: {
                select: { fullName: true, nameAr: true },
              },
            },
          },
          teacher: {
            include: {
              users: {
                select: { fullName: true, nameAr: true },
              },
            },
          },
        },
      }),

      this.prisma.$queryRaw<Array<{ month: Date | string; count: number | bigint }>>(Prisma.sql`
        SELECT
          DATE_TRUNC('month', "date") AS month,
          COUNT(*) AS count
        FROM "teacher_notes"
        ${schoolId ? Prisma.sql`WHERE "schoolId" = CAST(${schoolId} AS uuid)` : Prisma.empty}
        GROUP BY DATE_TRUNC('month', "date")
        ORDER BY month DESC
        LIMIT 12
      `),
    ]);

    const privateNotes = countsByPrivacy.find((entry) => entry.isPrivate)?._count._all ?? 0;
    const publicNotes = countsByPrivacy.find((entry) => !entry.isPrivate)?._count._all ?? 0;
    const totalNotes = privateNotes + publicNotes;

    // Get teacher names for notesByTeacher
    const teacherIds = notesByTeacher.map((item) => item.teacherId);
    const teachers = await this.prisma.users.findMany({
      where: { id: { in: teacherIds } },
      select: { id: true, fullName: true, nameAr: true },
    });

    const teacherMap = teachers.reduce(
      (acc, teacher) => {
        acc[teacher.id] = teacher;
        return acc;
      },
      {} as Record<string, any>,
    );

    const notesByTeacherWithNames = notesByTeacher.map((item) => ({
      teacherId: item.teacherId,
      teacherName: teacherMap[item.teacherId]?.fullName || 'Unknown',
      count: item._count,
    }));

    // Process notesByMonth
    const monthlyStats = (
      notesByMonth as Array<{ month: Date | string; count: number | bigint }>
    ).reduce(
      (acc, item) => {
        const monthDate = item.month instanceof Date ? item.month : new Date(item.month);
        const month = monthDate.toISOString().substring(0, 7); // YYYY-MM format
        acc[month] = Number(item.count);
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      totalNotes,
      privateNotes,
      publicNotes,
      notesByTeacher: notesByTeacherWithNames,
      recentNotes: recentNotes.map(this.mapToEntity),
      notesByMonth: monthlyStats,
    };
  }

  /**
   * Get notes for a specific student
   */
  async getStudentNotes(
    studentId: string,
    currentUserId: string,
    schoolId?: string,
  ): Promise<TeacherNoteEntity[]> {
    this.logger.log(`Fetching notes for student: ${studentId}`, 'getStudentNotes');

    const access = await this.resolveStudentNoteAccess(studentId, currentUserId, schoolId);

    const notes = await this.prisma.teacherNotes.findMany({
      where: {
        studentId: access.studentId,
        schoolId: access.schoolId,
        ...(access.publicOnly && { isPrivate: false }),
      },
      orderBy: { date: 'desc' },
      include: {
        student: {
          include: {
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
            classes: {
              select: {
                name: true,
                nameAr: true,
              },
            },
          },
        },
        teacher: {
          include: {
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
      },
    });

    return notes.map(this.mapToEntity);
  }

  /**
   * Validate teacher permissions
   */
  private async resolveActorContext(
    currentUserId: string,
    schoolId?: string,
  ): Promise<{
    roleName: string | null;
    effectiveSchoolId?: string;
    isTeacher: boolean;
    isElevated: boolean;
  }> {
    const user = await this.prisma.users.findUnique({
      where: { id: currentUserId },
      select: { schoolId: true, roleId: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const role = await this.prisma.roles.findUnique({
      where: { id: user.roleId || '' },
      select: { name: true },
    });

    const teacher = await this.prisma.teachers.findFirst({
      where: { userId: currentUserId, isDeleted: false },
      select: { schoolId: true },
    });

    const roleName = role?.name || null;
    const isElevated = ['Superadmin', 'ITSupport', 'Admin'].includes(roleName || '');

    return {
      roleName,
      effectiveSchoolId: schoolId || teacher?.schoolId || user.schoolId || undefined,
      isTeacher: Boolean(teacher),
      isElevated,
    };
  }

  private async resolveStudentForNotes(studentId: string, schoolId: string): Promise<any> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        schoolId,
        isDeleted: false,
      },
      select: { id: true, schoolId: true, userId: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
  }

  private async ensureTeacherBelongsToSchool(
    teacherUserId: string,
    schoolId: string,
  ): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherUserId,
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!teacher) {
      throw new ForbiddenException('Assigned teacher must belong to the same school');
    }
  }

  private async resolveStudentNoteAccess(
    studentId: string,
    currentUserId: string,
    schoolId?: string,
  ): Promise<{ studentId: string; schoolId: string; publicOnly: boolean }> {
    const actor = await this.resolveActorContext(currentUserId, schoolId);

    if (!actor.effectiveSchoolId) {
      throw new ForbiddenException('A school context is required to access teacher notes');
    }

    const student = await this.resolveStudentForNotes(studentId, actor.effectiveSchoolId);

    const parentRelation = await this.prisma.parentStudents.findFirst({
      where: {
        parentId: currentUserId,
        studentId: student.id,
        OR: [{ schoolId: student.schoolId }, { schoolId: null }],
      },
      select: { id: true },
    });

    if (parentRelation) {
      return {
        studentId: student.id,
        schoolId: student.schoolId,
        publicOnly: true,
      };
    }

    if (actor.isTeacher || actor.isElevated) {
      return {
        studentId: student.id,
        schoolId: student.schoolId,
        publicOnly: false,
      };
    }

    throw new ForbiddenException('You do not have permission to view these notes');
  }

  /**
   * Validate access to student notes
   */
  private async validateStudentNoteAccess(
    studentId: string,
    currentUserId: string,
    schoolId?: string,
  ): Promise<void> {
    // Check if current user is the student's parent
    const parentRelation = await this.prisma.parentStudents.findFirst({
      where: {
        studentId,
        users: {
          id: currentUserId,
        },
      },
    });

    if (parentRelation) {
      // User is a parent of this student - can access public notes only
      return;
    }

    // Check if current user is a teacher
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId: currentUserId },
    });

    if (teacher) {
      // User is a teacher - can access all notes in their school
      return;
    }

    // Check if user is admin/superadmin
    const user = await this.prisma.users.findUnique({
      where: { id: currentUserId },
      select: { roleId: true },
    });

    const role = await this.prisma.roles.findUnique({
      where: { id: user?.roleId || '' },
      select: { name: true },
    });

    if (!['Superadmin', 'ITSupport', 'Admin'].includes(role?.name || '')) {
      throw new ForbiddenException('You do not have permission to view these notes');
    }
  }

  /**
   * Map Prisma model to Entity
   */
  private mapToEntity(note: any): TeacherNoteEntity {
    return new TeacherNoteEntity({
      id: note.id,
      schoolId: note.schoolId,
      studentId: note.studentId,
      teacherId: note.teacherId,
      note: note.note,
      isPrivate: note.isPrivate,
      date: note.date,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      studentName: note.student?.users?.fullName,
      studentNameAr: note.student?.users?.nameAr,
      studentCode: note.student?.studentCode,
      teacherName: note.teacher?.users?.fullName,
      teacherNameAr: note.teacher?.users?.nameAr,
      studentClassName: note.student?.classes?.name,
    });
  }
}
