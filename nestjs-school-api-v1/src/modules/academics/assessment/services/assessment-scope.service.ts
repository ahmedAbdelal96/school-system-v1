import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CurriculumScopeService } from '../../curriculum/services/curriculum-scope.service';
import { AssessmentActor, isAdmin } from './assessment-actor';

/**
 * Shared scope resolution for assessment: class/year/term/subject
 * existence inside the school, the active policy for a grade scope,
 * the students of a class in a year, the effective teaching assignment
 * (term row > year row > legacy undated, same priority as teaching
 * assignments), and the grade curriculum. Ids from another school read
 * as 404; every message is Arabic and says what to do next.
 */
@Injectable()
export class AssessmentScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: CurriculumScopeService,
  ) {}

  requireSchool(schoolId?: string | null): string {
    return this.scope.requireSchool(schoolId ?? undefined);
  }

  async ensureClass(schoolId: string, classId: string) {
    return this.scope.ensureClass(schoolId, classId);
  }

  async ensureYearTerm(schoolId: string, academicYearId: string, termId: string) {
    const year = await this.scope.ensureAcademicYear(schoolId, academicYearId);
    const term = await this.scope.ensureTerm(schoolId, academicYearId, termId);
    return { year, term };
  }

  async ensureSubject(schoolId: string, subjectId: string) {
    return this.scope.ensureSubject(schoolId, subjectId);
  }

  async ensureGradeLevel(schoolId: string, gradeLevelId: string) {
    return this.scope.ensureGradeLevel(schoolId, gradeLevelId);
  }

  /** Active policy (with components + bands) for a grade scope, or null. */
  async activePolicy(
    schoolId: string,
    academicYearId: string,
    termId: string,
    gradeLevelId: string,
  ) {
    return this.prisma.assessmentPolicies.findFirst({
      where: { schoolId, academicYearId, termId, gradeLevelId, status: 'active' },
      include: {
        components: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        bands: { orderBy: [{ displayOrder: 'asc' }, { minPercent: 'desc' }] },
      },
    });
  }

  /** Active policy or an Arabic error directing the admin to set one up. */
  async requireActivePolicy(
    schoolId: string,
    academicYearId: string,
    termId: string,
    gradeLevelId: string,
  ) {
    const policy = await this.activePolicy(schoolId, academicYearId, termId, gradeLevelId);
    if (!policy) {
      throw new NotFoundException(
        'لا توجد سياسة تقييم مضبوطة لهذا الصف في هذا الترم — اضبط سياسة التقييم أولًا من شاشة سياسات التقييم ثم ارجع للرصد',
      );
    }
    return policy;
  }

  /**
   * Students of a class in an academic year. The yearly placement
   * (StudentAcademicYears) is authoritative; schools that never placed
   * students fall back to the student's current class.
   */
  async classStudents(schoolId: string, classId: string, academicYearId: string) {
    const placements = await this.prisma.studentAcademicYears.findMany({
      where: { schoolId, classId, academicYearId, studentId: { not: null } },
      include: {
        students: {
          select: {
            id: true,
            studentCode: true,
            isDeleted: true,
            status: true,
            users: { select: { fullName: true, nameAr: true } },
          },
        },
      },
    });
    const placed = placements
      .map((placement) => placement.students)
      .filter(
        (student): student is NonNullable<typeof student> =>
          !!student && !student.isDeleted && student.status === 'Active',
      );
    if (placed.length > 0) {
      return placed
        .map((student) => ({
          id: student.id,
          name: student.users?.nameAr?.trim() || student.users?.fullName || '',
          code: student.studentCode,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }

    const students = await this.prisma.students.findMany({
      where: { schoolId, classId, isDeleted: false, status: 'Active' },
      select: {
        id: true,
        studentCode: true,
        users: { select: { fullName: true, nameAr: true } },
      },
    });
    return students
      .map((student) => ({
        id: student.id,
        name: student.users?.nameAr?.trim() || student.users?.fullName || '',
        code: student.studentCode,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }

  /**
   * Effective teaching assignment for class+subject in a year/term
   * scope, or null. Priority mirrors teaching assignments: term row >
   * year-wide row > legacy undated row.
   */
  async effectiveAssignment(
    schoolId: string,
    classId: string,
    subjectId: string,
    academicYearId: string,
    termId: string,
  ) {
    const rows = await this.prisma.classSubjects.findMany({
      where: {
        schoolId,
        classId,
        subjectId,
        OR: [{ academicYearId }, { academicYearId: null }],
        AND: [{ OR: [{ termId }, { termId: null }] }],
      },
      include: { assistants: { select: { teacherId: true } } },
    });
    const priority = (row: (typeof rows)[number]) =>
      row.termId === termId ? 3 : row.academicYearId === academicYearId ? 2 : 1;
    return rows.sort((a, b) => priority(b) - priority(a))[0] ?? null;
  }

  /** Curriculum row for one subject of a grade level in a year, or null. */
  async curriculumRow(
    schoolId: string,
    gradeLevelId: string,
    academicYearId: string,
    subjectId: string,
  ) {
    return this.prisma.gradeLevelCurriculum.findFirst({
      where: { schoolId, gradeLevelId, academicYearId, subjectId },
    });
  }

  /** Whole curriculum of a grade level in a year, in display order. */
  async curriculum(schoolId: string, gradeLevelId: string, academicYearId: string) {
    return this.prisma.gradeLevelCurriculum.findMany({
      where: { schoolId, gradeLevelId, academicYearId },
      include: { subjects: { select: { id: true, name: true, nameAr: true } } },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * A subject may be recorded for a class only when it is in the grade
   * curriculum or assigned to the class — otherwise the matrix would
   * invent a subject the school never planned.
   */
  async requireSubjectPlanned(
    schoolId: string,
    cls: { id: string; gradeLevelId: string },
    subjectId: string,
    academicYearId: string,
    termId: string,
  ) {
    const [curriculum, assignment] = await Promise.all([
      this.curriculumRow(schoolId, cls.gradeLevelId, academicYearId, subjectId),
      this.effectiveAssignment(schoolId, cls.id, subjectId, academicYearId, termId),
    ]);
    if (!curriculum && !assignment) {
      throw new BadRequestException(
        'هذه المادة ليست في منهج الصف ولا مسندة لهذه الشعبة في هذا الترم — أضفها للمنهج أو أسندها أولًا',
      );
    }
    return { curriculum, assignment };
  }

  /**
   * Teacher gate: a teacher touches only their own assignments (primary
   * or assistant). Admins pass. Anyone else is refused in Arabic.
   */
  async requireTeacherAssignment(
    schoolId: string,
    actor: AssessmentActor,
    classId: string,
    subjectId: string,
    academicYearId: string,
    termId: string,
  ) {
    if (isAdmin(actor)) return;
    const assignment = await this.effectiveAssignment(
      schoolId,
      classId,
      subjectId,
      academicYearId,
      termId,
    );
    const mine =
      assignment &&
      (assignment.teacherId === actor.userId ||
        assignment.assistants.some((assistant) => assistant.teacherId === actor.userId));
    if (!mine) {
      throw new ForbiddenException(
        'هذه المادة غير مسندة إليك في هذه الشعبة، فلا يمكنك رصد درجاتها',
      );
    }
  }

  /** Teacher gate for class-wide reads (results): any assignment in the class. */
  async requireTeacherInClass(
    schoolId: string,
    actor: AssessmentActor,
    classId: string,
    academicYearId: string,
    termId: string,
  ) {
    if (isAdmin(actor)) return;
    const rows = await this.prisma.classSubjects.findMany({
      where: {
        schoolId,
        classId,
        OR: [{ academicYearId }, { academicYearId: null }],
        AND: [{ OR: [{ termId }, { termId: null }] }],
      },
      include: { assistants: { select: { teacherId: true } } },
    });
    const mine = rows.some(
      (row) =>
        row.teacherId === actor.userId ||
        row.assistants.some((assistant) => assistant.teacherId === actor.userId),
    );
    if (!mine) {
      throw new ForbiddenException('ليست لك مادة مسندة في هذه الشعبة، فلا يمكنك عرض نتائجها');
    }
  }
}

/** Decimal/Date-safe policy shape for the API contract. */
export function policyToApi(policy: any) {
  return {
    id: policy.id,
    name: policy.name,
    academicYearId: policy.academicYearId,
    termId: policy.termId,
    gradeLevelId: policy.gradeLevelId,
    version: policy.version,
    status: policy.status,
    passPercent: Number(policy.passPercent),
    secondRoundMaxFailed: policy.secondRoundMaxFailed,
    components: (policy.components ?? []).map((component: any) => ({
      id: component.id,
      name: component.name,
      nameAr: component.nameAr ?? '',
      maxScore: Number(component.maxScore),
      weight: Number(component.weight),
      displayOrder: component.displayOrder,
      sourceType: component.sourceType,
    })),
    bands: (policy.bands ?? []).map((band: any) => ({
      id: band.id,
      labelAr: band.labelAr,
      minPercent: Number(band.minPercent),
      maxPercent: Number(band.maxPercent),
    })),
  };
}
