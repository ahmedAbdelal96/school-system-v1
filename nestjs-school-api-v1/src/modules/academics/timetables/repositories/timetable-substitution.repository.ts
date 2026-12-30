import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { PrismaTransaction } from './timetable.repository';

/**
 * Data access for the dated substitution layer (TimetableSubstitutions).
 * Every query is explicitly school-scoped; the model also carries
 * schoolId so central tenant enforcement applies on top.
 */
@Injectable()
export class TimetableSubstitutionRepository {
  constructor(private readonly prisma: PrismaService) {}

  private includes(): Prisma.TimetableSubstitutionsInclude {
    return {
      timetables: {
        select: {
          id: true,
          classId: true,
          subjectId: true,
          teacherId: true,
          termId: true,
          academicYearId: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          periodNumber: true,
          location: true,
          classes: { select: { id: true, name: true, nameAr: true } },
          subjects: { select: { id: true, name: true, nameAr: true } },
        },
      },
      originalTeacher: { select: { id: true, fullName: true, nameAr: true } },
      substituteTeacher: { select: { id: true, fullName: true, nameAr: true } },
    };
  }

  async create(
    data: Prisma.TimetableSubstitutionsUncheckedCreateInput,
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    return client.timetableSubstitutions.create({ data, include: this.includes() });
  }

  async findByIdInSchool(id: string, schoolId: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.timetableSubstitutions.findFirst({
      where: { id, schoolId },
      include: this.includes(),
    });
  }

  /** Active covers of one weekly entry overlapping [startDate, endDate]. */
  async findActiveOverlappingForTimetable(
    schoolId: string,
    timetableId: string,
    startDate: Date,
    endDate: Date,
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    return client.timetableSubstitutions.findMany({
      where: {
        schoolId,
        timetableId,
        status: 'active',
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      include: this.includes(),
      orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Active covers where one of the given teachers is the substitute and
   * the cover range overlaps [startDate, endDate]. Used to stop a
   * substitute being double-booked through the substitution layer itself.
   */
  async findActiveForSubstitutes(
    schoolId: string,
    substituteTeacherIds: string[],
    startDate: Date,
    endDate: Date,
    tx?: PrismaTransaction,
  ) {
    if (substituteTeacherIds.length === 0) return [];
    const client = tx || this.prisma;
    return client.timetableSubstitutions.findMany({
      where: {
        schoolId,
        substituteTeacherId: { in: substituteTeacherIds },
        status: 'active',
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      include: this.includes(),
      orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async listInRange(
    schoolId: string,
    from: Date,
    to: Date,
    filters: {
      status?: 'active' | 'cancelled';
      timetableId?: string;
      substituteTeacherId?: string;
    },
  ) {
    return this.prisma.timetableSubstitutions.findMany({
      where: {
        schoolId,
        startDate: { lte: to },
        endDate: { gte: from },
        ...(filters.status && { status: filters.status }),
        ...(filters.timetableId && { timetableId: filters.timetableId }),
        ...(filters.substituteTeacherId && {
          substituteTeacherId: filters.substituteTeacherId,
        }),
      },
      include: this.includes(),
      orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
      take: 500,
    });
  }

  async cancel(
    id: string,
    schoolId: string,
    data: { cancelledBy?: string | null; cancelReason?: string | null },
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    const result = await client.timetableSubstitutions.updateMany({
      where: { id, schoolId, status: 'active' },
      data: {
        status: 'cancelled',
        cancelledBy: data.cancelledBy ?? null,
        cancelledAt: new Date(),
        cancelReason: data.cancelReason ?? null,
      },
    });
    return result.count;
  }

  /**
   * Candidate pool: active Teacher-role users of the school, with their
   * qualification for the session subject (TeacherSubjects) when present.
   */
  async findTeacherPool(schoolId: string, subjectId: string | null) {
    const teachers = await this.prisma.users.findMany({
      where: {
        schoolId,
        status: 'Active',
        isDeleted: false,
        roles: { name: 'Teacher' },
      },
      select: { id: true, fullName: true, nameAr: true },
      orderBy: { fullName: 'asc' },
      take: 500,
    });

    const qualifications = subjectId
      ? await this.prisma.teacherSubjects.findMany({
          where: {
            schoolId,
            subjectId,
            isActive: true,
            isDeleted: false,
            teacherId: { in: teachers.map((t) => t.id) },
          },
          select: { teacherId: true, qualificationLevel: true, yearsOfExperience: true },
        })
      : [];

    const byTeacher = new Map(qualifications.map((q) => [q.teacherId, q]));
    return teachers.map((teacher) => ({
      ...teacher,
      qualification: byTeacher.get(teacher.id) ?? null,
    }));
  }

  /**
   * Weekly load per teacher: live weekly entries in the session's
   * academic-year scope (null-year entries count for every year, matching
   * conflict semantics).
   */
  async countWeeklyPeriodsByTeacher(
    schoolId: string,
    academicYearId: string | null,
  ): Promise<Map<string, number>> {
    const rows = await this.prisma.timetables.groupBy({
      by: ['teacherId'],
      where: {
        schoolId,
        teacherId: { not: null },
        OR: [{ status: 'active' }, { status: null }],
        ...(academicYearId && {
          AND: [{ OR: [{ academicYearId }, { academicYearId: null }] }],
        }),
      },
      _count: true,
    });
    return new Map(
      rows
        .filter((row) => row.teacherId)
        .map((row) => [row.teacherId as string, row._count]),
    );
  }
}
