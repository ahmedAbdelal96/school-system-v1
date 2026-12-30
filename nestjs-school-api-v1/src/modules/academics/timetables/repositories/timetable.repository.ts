import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * Prisma Transaction Type - shared across all timetable services
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class TimetableRepository {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // STANDARD INCLUDES
  // =========================================================================

  private defaultIncludes(): Prisma.TimetablesInclude {
    return {
      schools: { select: { id: true, name: true, nameAr: true } },
      classes: { select: { id: true, name: true, nameAr: true, gradeLevelId: true } },
      subjects: { select: { id: true, name: true, nameAr: true } },
      users: { select: { id: true, fullName: true, nameAr: true, email: true } },
      academicYears: { select: { id: true, name: true, status: true } },
    };
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(data: Prisma.TimetablesUncheckedCreateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetables.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  async createMany(
    data: Prisma.TimetablesCreateManyInput[],
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.timetables.createMany({
      data,
      skipDuplicates: true,
    });
  }

  // =========================================================================
  // READ - Single
  // =========================================================================

  async findById(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetables.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findByIdRaw(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetables.findUnique({ where: { id } });
  }

  // =========================================================================
  // READ - Multiple
  // =========================================================================

  async findMany(
    where: Prisma.TimetablesWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?:
        | Prisma.TimetablesOrderByWithRelationInput
        | Prisma.TimetablesOrderByWithRelationInput[];
    },
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    return client.timetables.findMany({
      where,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy,
      include: this.defaultIncludes(),
    });
  }

  async count(where: Prisma.TimetablesWhereInput, tx?: PrismaTransaction): Promise<number> {
    const client = tx || this.prisma;
    return client.timetables.count({ where });
  }

  // =========================================================================
  // CONFLICT QUERIES - Optimized for conflict detection
  // =========================================================================

  /**
   * Serialize schedule writes per school inside a transaction so two
   * concurrent creates/substitutions cannot both pass the conflict check
   * and double-book a class, teacher, or room.
   */
  async lockSchoolSchedule(schoolId: string, tx: PrismaTransaction): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`timetable-schedule:${schoolId}`}))`;
  }

  /**
   * Find timetables that could conflict on a given day.
   * Returns minimal data needed for time-overlap checking.
   *
   * Term/year scoping is wildcard-based, never literal: an entry with no
   * term applies to the whole year and conflicts with term-scoped entries
   * (and vice versa); only two different non-null terms (or years) are
   * disjoint. A candidate with no term/year conflicts against every
   * term/year. This closes the silent double-booking where a cloned
   * no-term entry never conflicted with a term entry.
   */
  async findPotentialConflicts(
    schoolId: string,
    dayOfWeek: string,
    filters: {
      classId?: string;
      teacherId?: string;
      location?: string;
      excludeId?: string;
      academicYearId?: string;
      termId?: string;
    },
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;

    const scopeConditions: Prisma.TimetablesWhereInput[] = [
      // Legacy rows may carry a null status; they are live sessions.
      { OR: [{ status: 'active' }, { status: null }] },
    ];
    if (filters.academicYearId) {
      scopeConditions.push({
        OR: [{ academicYearId: filters.academicYearId }, { academicYearId: null }],
      });
    }
    if (filters.termId) {
      scopeConditions.push({ OR: [{ termId: filters.termId }, { termId: null }] });
    }

    const baseWhere: Prisma.TimetablesWhereInput = {
      schoolId,
      dayOfWeek,
      AND: scopeConditions,
      ...(filters.excludeId && { NOT: { id: filters.excludeId } }),
    };

    // Build OR conditions for class, teacher, and room conflicts in ONE query
    const orConditions: Prisma.TimetablesWhereInput[] = [];

    if (filters.classId) {
      orConditions.push({ classId: filters.classId });
    }
    if (filters.teacherId) {
      orConditions.push({ teacherId: filters.teacherId });
    }
    if (filters.location) {
      orConditions.push({ location: { equals: filters.location, mode: 'insensitive' } });
    }

    if (orConditions.length === 0) return [];

    return client.timetables.findMany({
      where: {
        ...baseWhere,
        OR: orConditions,
      },
      include: {
        classes: { select: { id: true, name: true } },
        subjects: { select: { id: true, name: true } },
        users: { select: { id: true, fullName: true } },
      },
    });
  }

  // =========================================================================
  // WEEKLY TIMETABLE QUERIES
  // =========================================================================

  async findClassWeekly(
    classId: string,
    academicYearId?: string,
    termId?: string,
    schoolId?: string,
  ) {
    const where: Prisma.TimetablesWhereInput = {
      classId,
      status: 'active',
      ...(schoolId && { schoolId }),
      ...(academicYearId && { academicYearId }),
      ...(termId && { termId }),
    };

    return this.prisma.timetables.findMany({
      where,
      include: this.defaultIncludes(),
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  /** Student profile ids owned by this user inside one school. */
  async findStudentIdsByUserId(userId: string, schoolId: string): Promise<string[]> {
    const rows = await this.prisma.students.findMany({
      where: { userId, schoolId, isDeleted: false },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /** Student profile ids linked to this parent user inside one school. */
  async findChildStudentIdsByParentUserId(
    parentUserId: string,
    schoolId: string,
  ): Promise<string[]> {
    const rows = await this.prisma.parentStudents.findMany({
      where: { parentId: parentUserId, schoolId, studentId: { not: null } },
      select: { studentId: true },
    });
    return rows.map((row) => row.studentId as string);
  }

  /** The school's current academic year id, or null outside any active year. */
  async findCurrentAcademicYearId(schoolId: string): Promise<string | null> {
    const now = new Date();
    const year = await this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
        deletedAt: null,
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
      select: { id: true },
    });
    return year?.id ?? null;
  }

  /** Class ids these students are assigned to in the given year and school. */
  async findAssignedClassIds(
    studentIds: string[],
    schoolId: string,
    academicYearId: string,
  ): Promise<string[]> {
    if (!studentIds.length) return [];
    const rows = await this.prisma.studentAcademicYears.findMany({
      where: {
        studentId: { in: studentIds },
        schoolId,
        academicYearId,
        placementStatus: 'assigned',
        classId: { not: null },
      },
      select: { classId: true },
    });
    return [...new Set(rows.map((row) => row.classId as string))];
  }

  async findTeacherWeekly(teacherId: string, academicYearId?: string, termId?: string) {
    const where: Prisma.TimetablesWhereInput = {
      teacherId,
      status: 'active',
      ...(academicYearId && { academicYearId }),
      ...(termId && { termId }),
    };

    return this.prisma.timetables.findMany({
      where,
      include: this.defaultIncludes(),
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findRoomWeekly(
    schoolId: string,
    location: string,
    academicYearId?: string,
    termId?: string,
  ) {
    const where: Prisma.TimetablesWhereInput = {
      schoolId,
      location: { equals: location, mode: 'insensitive' },
      status: 'active',
      ...(academicYearId && { academicYearId }),
      ...(termId && { termId }),
    };

    return this.prisma.timetables.findMany({
      where,
      include: this.defaultIncludes(),
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findSchoolFull(schoolId: string, academicYearId?: string, termId?: string) {
    const where: Prisma.TimetablesWhereInput = {
      schoolId,
      status: 'active',
      ...(academicYearId && { academicYearId }),
      ...(termId && { termId }),
    };

    return this.prisma.timetables.findMany({
      where,
      include: this.defaultIncludes(),
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async update(id: string, data: Prisma.TimetablesUncheckedUpdateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetables.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  async updateMany(
    where: Prisma.TimetablesWhereInput,
    data: Prisma.TimetablesUncheckedUpdateManyInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.timetables.updateMany({ where, data });
  }

  // =========================================================================
  // DELETE (Hard delete - no soft delete fields in schema)
  // =========================================================================

  async delete(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetables.delete({ where: { id } });
  }

  async deleteMany(
    where: Prisma.TimetablesWhereInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.timetables.deleteMany({ where });
  }

  // =========================================================================
  // STATISTICS / AGGREGATION
  // =========================================================================

  async countByTeacher(schoolId: string, academicYearId?: string) {
    const where: Prisma.TimetablesWhereInput = {
      schoolId,
      status: 'active',
      teacherId: { not: null },
      ...(academicYearId && { academicYearId }),
    };

    return this.prisma.timetables.groupBy({
      by: ['teacherId'],
      where,
      _count: true,
    });
  }

  async countByDay(schoolId: string, academicYearId?: string) {
    const where: Prisma.TimetablesWhereInput = {
      schoolId,
      status: 'active',
      ...(academicYearId && { academicYearId }),
    };

    return this.prisma.timetables.groupBy({
      by: ['dayOfWeek'],
      where,
      _count: true,
    });
  }

  async countBySubject(schoolId: string, academicYearId?: string) {
    const where: Prisma.TimetablesWhereInput = {
      schoolId,
      status: 'active',
      ...(academicYearId && { academicYearId }),
    };

    return this.prisma.timetables.groupBy({
      by: ['subjectId'],
      where,
      _count: true,
    });
  }

  async getDistinctLocations(schoolId: string): Promise<string[]> {
    const results = await this.prisma.timetables.findMany({
      where: { schoolId, status: 'active', location: { not: null } },
      select: { location: true },
      distinct: ['location'],
      orderBy: { location: 'asc' },
    });

    return results.map((r) => r.location).filter(Boolean) as string[];
  }
}
