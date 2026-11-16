import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AcademicContextService } from '../../../academics/academic-years/services/academic-context.service';
import { StudentStatus } from '@prisma/client';

const OPERATIONAL_ENROLLMENT_STATUSES = [
  StudentStatus.Active,
  StudentStatus.Inactive,
  StudentStatus.Suspended,
] as const;

/**
 * Billing preserves the existing finance behavior for non-terminal students.
 * Inactive/Suspended records can represent historical or planned obligations;
 * Graduated/Transferred students are excluded by this policy and by placement resolution.
 */
const BILLING_ELIGIBLE_STUDENT_STATUSES = [
  StudentStatus.Active,
  StudentStatus.Inactive,
  StudentStatus.Suspended,
] as const;

export type CurrentStudentPlacement = {
  academicYearId: string;
  gradeLevelId: string;
  classId: string | null;
  placementStatus: string;
  status: string | null;
  gradeLevel: { id: string; name: string; nameAr: string | null } | null;
  class: { id: string; name: string; nameAr: string | null } | null;
};

export type DatedStudentPlacement = CurrentStudentPlacement & { date: Date };

type PlacementDb = PrismaService | any;

/**
 * Resolves the operational student placement from StudentAcademicYears.
 * Students.gradeLevelId/classId remain a compatibility projection only.
 */
@Injectable()
export class StudentCurrentPlacementService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  async getCurrentAcademicYearId(
    schoolId: string,
    now = new Date(),
  ): Promise<string | null | undefined> {
    if (!this.academicContext) return undefined;
    return (await this.academicContext.getCurrentYear(schoolId, now))?.id ?? null;
  }

  async getForStudent(
    studentId: string,
    schoolId: string,
    now = new Date(),
  ): Promise<CurrentStudentPlacement | null> {
    const academicYearId = await this.getCurrentAcademicYearId(schoolId, now);
    if (!academicYearId) return null;

    const enrollment = await this.prisma.studentAcademicYears.findFirst({
      where: {
        studentId,
        schoolId,
        academicYearId,
        status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
        students: {
          schoolId,
          isDeleted: false,
          status: { notIn: [StudentStatus.Graduated, StudentStatus.Transferred] },
        },
      },
      include: {
        students: { select: { status: true, isDeleted: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true } },
        classes: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
    });

    return this.toPlacement(enrollment);
  }

  /**
   * Resolve the canonical enrollment for a specifically selected academic year.
   * Billing and historical reports must use this method instead of the mutable
   * Students.gradeLevelId/classId compatibility projection.
   */
  async getForAcademicYear(
    studentId: string,
    schoolId: string,
    academicYearId: string,
    db: PlacementDb = this.prisma,
  ): Promise<CurrentStudentPlacement | null> {
    const enrollment = await db.studentAcademicYears.findFirst({
      where: {
        studentId,
        schoolId,
        academicYearId,
        status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
        students: {
          schoolId,
          isDeleted: false,
          status: { notIn: [StudentStatus.Graduated, StudentStatus.Transferred] },
        },
      },
      include: {
        students: { select: { status: true, isDeleted: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true } },
        classes: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
    });

    return this.toPlacement(enrollment);
  }

  /** Resolve the authoritative placement on a calendar date. */
  async getForDate(
    studentId: string,
    schoolId: string,
    date: Date,
    db: PlacementDb = this.prisma,
  ): Promise<DatedStudentPlacement | null> {
    const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const endOfDay = new Date(day.getTime() + 86_400_000 - 1);
    const academicYear = await db.academicYears.findFirst({
      where: { schoolId, deletedAt: null, startDate: { lte: day }, endDate: { gte: day } },
      select: { id: true },
      orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
    });
    if (!academicYear) return null;

    const enrollment = await db.studentAcademicYears.findFirst({
      where: {
        studentId,
        schoolId,
        academicYearId: academicYear.id,
        status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
        OR: [{ enrolledAt: null }, { enrolledAt: { lte: endOfDay } }],
        students: {
          schoolId,
          isDeleted: false,
          status: { notIn: [StudentStatus.Graduated, StudentStatus.Transferred] },
        },
      },
      include: {
        students: { select: { status: true, isDeleted: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
    });
    const base = this.toPlacement(enrollment);
    if (!base) return null;

    const history = await db.studentPlacementHistory.findMany({
      where: { studentId, schoolId, academicYearId: academicYear.id },
      select: { previousClassId: true, newClassId: true, effectiveDate: true },
      orderBy: [{ effectiveDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    let classId = history.length ? history[0].previousClassId : base.classId;
    for (const movement of history) {
      if (movement.effectiveDate.getTime() <= day.getTime()) classId = movement.newClassId;
    }

    const classRecord = classId
      ? await db.classes.findFirst({
          where: { id: classId, schoolId, isDeleted: false, gradeLevelId: base.gradeLevelId },
          select: { id: true, name: true, nameAr: true },
        })
      : null;
    return { ...base, date: day, classId: classRecord?.id ?? null, class: classRecord };
  }

  async getForStudentsInAcademicYear(
    studentIds: string[],
    schoolId: string,
    academicYearId: string,
    db: PlacementDb = this.prisma,
  ): Promise<Map<string, CurrentStudentPlacement>> {
    const placements = new Map<string, CurrentStudentPlacement>();
    const uniqueStudentIds = [...new Set(studentIds)];
    if (!uniqueStudentIds.length) return placements;

    const enrollments = await db.studentAcademicYears.findMany({
      where: {
        studentId: { in: uniqueStudentIds },
        schoolId,
        academicYearId,
        status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
        students: {
          schoolId,
          isDeleted: false,
          status: { notIn: [StudentStatus.Graduated, StudentStatus.Transferred] },
        },
      },
      include: {
        students: { select: { status: true, isDeleted: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true } },
        classes: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
    });

    for (const enrollment of enrollments) {
      if (!enrollment.studentId || placements.has(enrollment.studentId)) continue;
      const placement = this.toPlacement(enrollment);
      if (placement) placements.set(enrollment.studentId, placement);
    }
    return placements;
  }

  async getForStudents(
    studentIds: string[],
    schoolId: string,
    now = new Date(),
  ): Promise<Map<string, CurrentStudentPlacement>> {
    const placements = new Map<string, CurrentStudentPlacement>();
    const academicYearId = await this.getCurrentAcademicYearId(schoolId, now);
    if (!academicYearId || studentIds.length === 0) return placements;

    const enrollments = await this.prisma.studentAcademicYears.findMany({
      where: {
        studentId: { in: [...new Set(studentIds)] },
        schoolId,
        academicYearId,
        status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
        students: {
          schoolId,
          isDeleted: false,
          status: { notIn: [StudentStatus.Graduated, StudentStatus.Transferred] },
        },
      },
      include: {
        students: { select: { status: true, isDeleted: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true } },
        classes: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
    });

    for (const enrollment of enrollments) {
      if (placements.has(enrollment.studentId ?? '')) continue;
      const placement = this.toPlacement(enrollment);
      if (placement && enrollment.studentId) placements.set(enrollment.studentId, placement);
    }
    return placements;
  }

  static operationalEnrollmentWhere(academicYearId: string) {
    return {
      academicYearId,
      status: { in: [...OPERATIONAL_ENROLLMENT_STATUSES] },
    };
  }

  static billingEligibleStudentWhere(schoolId: string, studentIds?: string[]) {
    return {
      schoolId,
      isDeleted: false,
      status: { in: [...BILLING_ELIGIBLE_STUDENT_STATUSES] },
      ...(studentIds?.length ? { id: { in: studentIds } } : {}),
    };
  }

  private toPlacement(enrollment: any): CurrentStudentPlacement | null {
    if (!enrollment || enrollment.students?.isDeleted) return null;
    if (['Graduated', 'Transferred'].includes(String(enrollment.students?.status))) return null;

    return {
      academicYearId: enrollment.academicYearId,
      gradeLevelId: enrollment.gradeLevelId,
      classId: enrollment.classId ?? null,
      placementStatus: enrollment.placementStatus || (enrollment.classId ? 'assigned' : 'pending'),
      status: enrollment.status ?? null,
      gradeLevel: enrollment.gradeLevels ?? null,
      class: enrollment.classes ?? null,
    };
  }
}
