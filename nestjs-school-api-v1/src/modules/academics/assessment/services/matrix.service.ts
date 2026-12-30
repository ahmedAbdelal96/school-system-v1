import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import {
  BulkWorkflowDto,
  MatrixQueryDto,
  ResultsQueryDto,
  SaveMatrixDto,
  SubmitMatrixDto,
} from '../dto/assessment.dto';
import {
  componentStats,
  computeStudentResult,
  computeSubjectResult,
  rankByPercent,
  round2,
} from './assessment-calc';
import { AssessmentActor, requireAdmin } from './assessment-actor';
import { AssessmentScopeService, policyToApi } from './assessment-scope.service';
import { GradeFlowService } from './grade-flow.service';

interface ResolvedMatrixScope {
  cls: { id: string; name: string; nameAr: string | null; gradeLevelId: string };
  subject: { id: string; name: string; nameAr: string | null };
  policy: any;
  students: Array<{ id: string; name: string; code: string }>;
  assignment: any;
  curriculum: any;
}

/**
 * Grade matrix (كشف رصد), submit/approve/publish cycle and term
 * results (نتائج). One screen, one save: the whole class × components
 * grid is read and written atomically; unrecorded stays unrecorded
 * (never an invented zero); families are notified only on publish.
 */
@Injectable()
export class MatrixService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AssessmentScopeService,
    private readonly gradeFlow: GradeFlowService,
    private readonly notifications: NotificationEventsService,
  ) {}

  private async resolveMatrixScope(
    schoolId: string,
    actor: AssessmentActor,
    query: MatrixQueryDto,
  ): Promise<ResolvedMatrixScope> {
    const cls = await this.scope.ensureClass(schoolId, query.classId);
    await this.scope.ensureYearTerm(schoolId, query.academicYearId, query.termId);
    const subject = await this.scope.ensureSubject(schoolId, query.subjectId);
    const policy = await this.scope.requireActivePolicy(
      schoolId,
      query.academicYearId,
      query.termId,
      cls.gradeLevelId,
    );
    const { curriculum, assignment } = await this.scope.requireSubjectPlanned(
      schoolId,
      cls,
      query.subjectId,
      query.academicYearId,
      query.termId,
    );
    await this.scope.requireTeacherAssignment(
      schoolId,
      actor,
      query.classId,
      query.subjectId,
      query.academicYearId,
      query.termId,
    );
    const students = await this.scope.classStudents(schoolId, query.classId, query.academicYearId);
    return { cls, subject, policy, students, assignment, curriculum };
  }

  private async matrixGrades(schoolId: string, query: MatrixQueryDto, componentIds: string[]) {
    return this.prisma.grades.findMany({
      where: {
        schoolId,
        classId: query.classId,
        subjectId: query.subjectId,
        termId: query.termId,
        componentId: { in: componentIds },
        isDeleted: false,
      },
      select: {
        studentId: true,
        componentId: true,
        score: true,
        isAbsent: true,
        status: true,
      },
    });
  }

  private matrixPayload(
    resolved: ResolvedMatrixScope,
    grades: Awaited<ReturnType<MatrixService['matrixGrades']>>,
  ) {
    const policy = policyToApi(resolved.policy);
    const gradeInputs = grades.map((grade) => ({
      componentId: grade.componentId as string,
      score: grade.score != null ? Number(grade.score) : null,
      isAbsent: grade.isAbsent,
    }));
    return {
      policy,
      class: { id: resolved.cls.id, name: resolved.cls.nameAr?.trim() || resolved.cls.name },
      subject: {
        id: resolved.subject.id,
        name: resolved.subject.name,
        nameAr: resolved.subject.nameAr ?? '',
      },
      students: resolved.students,
      components: policy.components,
      grades: grades.map((grade) => ({
        studentId: grade.studentId,
        componentId: grade.componentId,
        score: grade.score != null ? Number(grade.score) : null,
        isAbsent: grade.isAbsent,
        status: grade.status,
      })),
      stats: {
        perComponent: policy.components.map((component: any) =>
          componentStats(component, gradeInputs, resolved.students.length, policy.passPercent),
        ),
      },
    };
  }

  async getMatrix(schoolId: string, actor: AssessmentActor, query: MatrixQueryDto) {
    const resolved = await this.resolveMatrixScope(schoolId, actor, query);
    const grades = await this.matrixGrades(
      schoolId,
      query,
      resolved.policy.components.map((c: any) => c.id),
    );
    return this.matrixPayload(resolved, grades);
  }

  /**
   * Atomic draft save of the whole grid. Every entry is validated
   * before any write; score null clears the recording (غير مرصود لا
   * صفر); editing an approved/published grade returns it to draft.
   */
  async saveMatrix(schoolId: string, actor: AssessmentActor, dto: SaveMatrixDto) {
    const resolved = await this.resolveMatrixScope(schoolId, actor, dto);
    const studentIds = new Set(resolved.students.map((student) => student.id));
    const componentById = new Map<string, any>(
      resolved.policy.components.map((component: any) => [component.id, component]),
    );

    const seen = new Set<string>();
    for (const entry of dto.entries) {
      const key = `${entry.studentId}:${entry.componentId}`;
      if (seen.has(key)) {
        throw new BadRequestException(
          'توجد درجة مكررة لنفس الطالب في نفس المكون داخل الحفظ الواحد',
        );
      }
      seen.add(key);
      if (!studentIds.has(entry.studentId)) {
        throw new BadRequestException(
          'أحد الطلاب في كشف الرصد ليس من طلاب هذه الشعبة في هذه السنة',
        );
      }
      const component = componentById.get(entry.componentId);
      if (!component) {
        throw new BadRequestException(
          'أحد المكونات في كشف الرصد لا يتبع سياسة التقييم النشطة لهذا الصف',
        );
      }
      if (
        entry.score !== null &&
        entry.score !== undefined &&
        !entry.isAbsent &&
        (entry.score < 0 || entry.score > Number(component.maxScore) + 0.001)
      ) {
        const student = resolved.students.find((s) => s.id === entry.studentId);
        throw new BadRequestException(
          `درجة الطالب ${student?.name ?? ''} في مكون «${component.nameAr?.trim() || component.name}» خارج النطاق (من صفر إلى ${Number(component.maxScore)})`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const entry of dto.entries) {
        const component = componentById.get(entry.componentId);
        await this.gradeFlow.writeComponentGrade(
          {
            schoolId,
            studentId: entry.studentId,
            subjectId: dto.subjectId,
            classId: dto.classId,
            academicYearId: dto.academicYearId,
            termId: dto.termId,
            classSubjectId: resolved.assignment?.id ?? null,
            componentId: entry.componentId,
            componentMaxScore: Number(component.maxScore),
            score: entry.score ?? null,
            isAbsent: !!entry.isAbsent,
            teacherId: resolved.assignment?.teacherId ?? actor.userId,
            source: 'matrix',
            changedBy: actor.userId,
          },
          tx,
        );
      }
    });

    const grades = await this.matrixGrades(
      schoolId,
      dto,
      resolved.policy.components.map((c: any) => c.id),
    );
    return { saved: dto.entries.length, ...this.matrixPayload(resolved, grades) };
  }

  private missingEntries(
    resolved: ResolvedMatrixScope,
    grades: Awaited<ReturnType<MatrixService['matrixGrades']>>,
  ) {
    const recorded = new Set(
      grades
        .filter((grade) => grade.score != null || grade.isAbsent)
        .map((grade) => `${grade.studentId}:${grade.componentId}`),
    );
    const missing: Array<{ studentName: string; componentName: string }> = [];
    for (const student of resolved.students) {
      for (const component of resolved.policy.components) {
        if (!recorded.has(`${student.id}:${component.id}`)) {
          missing.push({
            studentName: student.name,
            componentName: component.nameAr?.trim() || component.name,
          });
        }
      }
    }
    return missing;
  }

  /**
   * Submit the matrix for approval. Missing grades block submission
   * (submitted = 0, missing listed by name) unless force is explicit —
   * the decision is the admin's/teacher's, never silent.
   */
  async submitMatrix(schoolId: string, actor: AssessmentActor, dto: SubmitMatrixDto) {
    const resolved = await this.resolveMatrixScope(schoolId, actor, dto);
    const componentIds = resolved.policy.components.map((c: any) => c.id);
    const grades = await this.matrixGrades(schoolId, dto, componentIds);
    const missing = this.missingEntries(resolved, grades);

    if (missing.length > 0 && !dto.force) {
      return {
        submitted: false,
        submittedCount: 0,
        blocked: true,
        missingCount: missing.length,
        missing,
      };
    }

    const result = await this.prisma.grades.updateMany({
      where: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        termId: dto.termId,
        componentId: { in: componentIds },
        status: { in: ['draft', 'rejected'] },
        isDeleted: false,
      },
      data: { status: 'pending_approval', rejectionReason: null },
    });
    return {
      submitted: true,
      submittedCount: result.count,
      blocked: false,
      missingCount: missing.length,
      missing,
    };
  }

  private async workflowScope(schoolId: string, dto: BulkWorkflowDto) {
    const cls = await this.scope.ensureClass(schoolId, dto.classId);
    await this.scope.ensureYearTerm(schoolId, dto.academicYearId, dto.termId);
    if (dto.subjectId) {
      await this.scope.ensureSubject(schoolId, dto.subjectId);
    }
    return cls;
  }

  private workflowWhere(schoolId: string, dto: BulkWorkflowDto) {
    return {
      schoolId,
      classId: dto.classId,
      academicYearId: dto.academicYearId,
      termId: dto.termId,
      componentId: { not: null },
      isDeleted: false,
      ...(dto.subjectId ? { subjectId: dto.subjectId } : {}),
    };
  }

  /** Bulk approve: pending_approval → approved. Nothing else moves. */
  async approve(schoolId: string, actor: AssessmentActor, dto: BulkWorkflowDto) {
    requireAdmin(actor);
    await this.workflowScope(schoolId, dto);
    const where = this.workflowWhere(schoolId, dto);
    const [eligible, total] = await Promise.all([
      this.prisma.grades.count({ where: { ...where, status: 'pending_approval' } }),
      this.prisma.grades.count({ where }),
    ]);
    const result = await this.prisma.grades.updateMany({
      where: { ...where, status: 'pending_approval' },
      data: { status: 'approved', approvedBy: actor.userId, approvedAt: new Date() },
    });
    return { approved: result.count, skipped: total - eligible };
  }

  /**
   * Bulk publish: approved → published, the family-visibility gate.
   * Each published grade sends the existing single family notification;
   * draft/pending/rejected grades stay invisible and are reported.
   */
  async publish(schoolId: string, actor: AssessmentActor, dto: BulkWorkflowDto) {
    requireAdmin(actor);
    await this.workflowScope(schoolId, dto);
    const where = this.workflowWhere(schoolId, dto);
    const eligible = await this.prisma.grades.findMany({
      where: { ...where, status: 'approved' },
      include: {
        students: {
          select: { id: true, users: { select: { id: true, fullName: true } } },
        },
        subjects: { select: { name: true, nameAr: true } },
        assessmentComponents: { select: { name: true, nameAr: true } },
      },
    });
    const total = await this.prisma.grades.count({ where });
    const result = await this.prisma.grades.updateMany({
      where: { ...where, status: 'approved' },
      data: { status: 'published', publishedBy: actor.userId, publishedAt: new Date() },
    });

    for (const grade of eligible) {
      if (!grade.students?.users) continue;
      Promise.resolve(
        this.notifications.onGradePublished({
          studentId: grade.students.id,
          studentUserId: grade.students.users.id,
          studentName: grade.students.users.fullName || 'Student',
          subjectName: grade.subjects?.nameAr?.trim() || grade.subjects?.name || 'Subject',
          gradeType:
            grade.assessmentComponents?.nameAr?.trim() ||
            grade.assessmentComponents?.name ||
            'Assessment',
          score: grade.score != null ? Number(grade.score) : 0,
          maxScore: grade.maxScore != null ? Number(grade.maxScore) : 100,
          gradeLabel: grade.gradeLabel || undefined,
          gradeId: grade.id,
        }),
      ).catch(() => undefined);
    }

    return { published: result.count, skipped: total - eligible.length };
  }

  /**
   * Term results for a whole class: every curriculum subject (or, with
   * no curriculum yet, every assigned subject), داخل/خارج المجموع,
   * percent/band/rank/status per student, and the honest missing list.
   * Shared by the results endpoint and certificate publishing.
   */
  async computeResults(schoolId: string, query: ResultsQueryDto) {
    const cls = await this.scope.ensureClass(schoolId, query.classId);
    const { year, term } = await this.scope.ensureYearTerm(
      schoolId,
      query.academicYearId,
      query.termId,
    );
    const policy = await this.scope.requireActivePolicy(
      schoolId,
      query.academicYearId,
      query.termId,
      cls.gradeLevelId,
    );
    const policyApi = policyToApi(policy);
    const students = await this.scope.classStudents(schoolId, query.classId, query.academicYearId);

    const curriculum = await this.scope.curriculum(
      schoolId,
      cls.gradeLevelId,
      query.academicYearId,
    );
    let subjectPlans: Array<{
      subjectId: string;
      name: string;
      nameAr: string;
      countsInTotal: boolean;
      passMark: number | null;
      maxScore: number | null;
    }> = curriculum.map((row: any) => ({
      subjectId: row.subjectId,
      name: row.subjects.name,
      nameAr: row.subjects.nameAr ?? '',
      countsInTotal: row.countsInTotal,
      passMark: row.passMark != null ? Number(row.passMark) : null,
      maxScore: row.maxScore != null ? Number(row.maxScore) : null,
    }));

    if (subjectPlans.length === 0) {
      const assignments = await this.prisma.classSubjects.findMany({
        where: {
          schoolId,
          classId: query.classId,
          OR: [{ academicYearId: query.academicYearId }, { academicYearId: null }],
          AND: [{ OR: [{ termId: query.termId }, { termId: null }] }],
        },
        include: { subjects: { select: { id: true, name: true, nameAr: true } } },
      });
      const seen = new Set<string>();
      subjectPlans = assignments
        .filter((row) => {
          if (seen.has(row.subjectId)) return false;
          seen.add(row.subjectId);
          return true;
        })
        .map((row) => ({
          subjectId: row.subjectId,
          name: row.subjects.name,
          nameAr: row.subjects.nameAr ?? '',
          countsInTotal: true,
          passMark: null,
          maxScore: null,
        }));
    }

    const componentIds = policyApi.components.map((component: any) => component.id);
    const grades = await this.prisma.grades.findMany({
      where: {
        schoolId,
        classId: query.classId,
        academicYearId: query.academicYearId,
        termId: query.termId,
        componentId: { in: componentIds },
        isDeleted: false,
      },
      select: { studentId: true, subjectId: true, componentId: true, score: true, isAbsent: true },
    });
    const gradeKey = (studentId: string, subjectId: string) => `${studentId}:${subjectId}`;
    const gradesByStudentSubject = new Map<string, typeof grades>();
    for (const grade of grades) {
      const key = gradeKey(grade.studentId as string, grade.subjectId as string);
      const list = gradesByStudentSubject.get(key) ?? [];
      list.push(grade);
      gradesByStudentSubject.set(key, list);
    }

    const missing: Array<{ studentName: string; subjectName: string; componentName: string }> = [];
    const studentRows = students.map((student) => {
      const subjects = subjectPlans.map((plan) => {
        const subjectGrades = (
          gradesByStudentSubject.get(gradeKey(student.id, plan.subjectId)) ?? []
        ).map((grade) => ({
          componentId: grade.componentId as string,
          score: grade.score != null ? Number(grade.score) : null,
          isAbsent: grade.isAbsent,
        }));
        const result = computeSubjectResult(policyApi.components, subjectGrades, policyApi, {
          passMark: plan.passMark,
          maxScore: plan.maxScore,
        });
        for (const componentName of result.missingComponents) {
          missing.push({
            studentName: student.name,
            subjectName: plan.nameAr?.trim() || plan.name,
            componentName,
          });
        }
        return { plan, result };
      });

      const studentResult = computeStudentResult(
        subjects.map(({ plan, result }) => ({
          name: plan.name,
          nameAr: plan.nameAr,
          countsInTotal: plan.countsInTotal,
          result,
        })),
        policyApi,
      );

      return {
        studentId: student.id,
        name: student.name,
        code: student.code,
        subjects: subjects.map(({ plan, result }) => ({
          subjectId: plan.subjectId,
          name: plan.name,
          nameAr: plan.nameAr,
          total: result.total,
          maxTotal: result.maxTotal,
          percent: result.percent,
          band: result.band,
          passed: result.passed,
          countsInTotal: plan.countsInTotal,
          missingComponents: result.missingComponents,
        })),
        total: studentResult.total,
        maxTotal: studentResult.maxTotal,
        percent: studentResult.percent,
        band: studentResult.band,
        rank: null as number | null,
        status: studentResult.status,
        failedSubjects: studentResult.failedSubjects,
      };
    });

    const ranks = rankByPercent(
      studentRows.map((row) => (row.status === 'incomplete' ? null : row.percent)),
    );
    studentRows.forEach((row, index) => {
      row.rank = ranks[index];
    });

    const completePercents = studentRows
      .filter((row) => row.status !== 'incomplete' && row.percent !== null)
      .map((row) => row.percent as number);

    return {
      policy: policyApi,
      class: { id: cls.id, name: cls.nameAr?.trim() || cls.name, gradeLevelId: cls.gradeLevelId },
      academicYear: { id: year.id, name: year.nameAr?.trim() || year.name },
      term: { id: term.id, name: term.nameAr?.trim() || term.name },
      students: studentRows,
      summary: {
        studentsCount: studentRows.length,
        passCount: studentRows.filter((row) => row.status === 'pass').length,
        secondRoundCount: studentRows.filter((row) => row.status === 'second_round').length,
        failCount: studentRows.filter((row) => row.status === 'fail').length,
        incompleteCount: studentRows.filter((row) => row.status === 'incomplete').length,
        averagePercent: completePercents.length
          ? round2(completePercents.reduce((sum, p) => sum + p, 0) / completePercents.length)
          : null,
      },
      missing,
    };
  }

  async results(schoolId: string, actor: AssessmentActor, query: ResultsQueryDto) {
    await this.scope.ensureClass(schoolId, query.classId);
    await this.scope.requireTeacherInClass(
      schoolId,
      actor,
      query.classId,
      query.academicYearId,
      query.termId,
    );
    const computed = await this.computeResults(schoolId, query);
    return {
      students: computed.students,
      summary: computed.summary,
      missing: computed.missing,
    };
  }
}
