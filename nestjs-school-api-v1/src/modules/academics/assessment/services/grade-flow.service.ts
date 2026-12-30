import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { examComponentScore, homeworkComponentScore, round2 } from './assessment-calc';

export type GradeChangeSource = 'matrix' | 'exam' | 'homework' | 'control' | 'grace';

export interface ComponentGradeWrite {
  schoolId: string;
  studentId: string;
  subjectId: string;
  classId: string;
  academicYearId: string;
  termId: string;
  classSubjectId?: string | null;
  componentId: string;
  componentMaxScore: number;
  /** null clears the recording (غير مرصود) unless isAbsent. */
  score: number | null;
  isAbsent?: boolean;
  teacherId?: string | null;
  examId?: string | null;
  source: GradeChangeSource;
  reason?: string;
  changedBy?: string | null;
}

/**
 * The one write path for a component grade (درجة مكون), shared by the
 * matrix, exam results, homework grading and control finalize so a
 * score is entered once and flows everywhere:
 * - upsert by (student, subject, component) — the partial unique
 *   index backs it (components are policy-wide, shared by subjects);
 * - clearing (score null, not absent) removes the row: unrecorded is
 *   not zero;
 * - editing an approved/published grade returns it to draft and hides
 *   it from families until it is approved and published again;
 * - locked grades refuse edits;
 * - every change writes a GradeChangeLogs row (سجل تغيير درجة).
 */
@Injectable()
export class GradeFlowService {
  constructor(private readonly prisma: PrismaService) {}

  async writeComponentGrade(
    write: ComponentGradeWrite,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    const isAbsent = !!write.isAbsent;
    const score = isAbsent ? null : write.score;

    if (score !== null && (score < 0 || score > write.componentMaxScore + 0.001)) {
      throw new BadRequestException(
        `الدرجة ${score} خارج نطاق المكون (من صفر إلى ${write.componentMaxScore})`,
      );
    }

    const existing = await client.grades.findFirst({
      where: {
        studentId: write.studentId,
        subjectId: write.subjectId,
        componentId: write.componentId,
        isDeleted: false,
      },
    });

    if (existing?.isLocked) {
      throw new BadRequestException(
        'هذه الدرجة مقفلة ولا يمكن تعديلها — فك قفلها من الإدارة أولًا',
      );
    }

    const oldScore = existing?.score != null ? Number(existing.score) : null;
    const oldIsAbsent = existing?.isAbsent ?? false;

    let gradeId: string | null = existing?.id ?? null;
    if (score === null && !isAbsent) {
      // Clear the recording entirely; the change log keeps the history.
      if (existing) {
        await client.grades.delete({ where: { id: existing.id } });
        gradeId = null;
      }
    } else if (existing) {
      const editedAfterApproval = ['approved', 'published'].includes(existing.status);
      await client.grades.update({
        where: { id: existing.id },
        data: {
          schoolId: write.schoolId,
          subjectId: write.subjectId,
          classId: write.classId,
          academicYearId: write.academicYearId,
          termId: write.termId,
          classSubjectId: write.classSubjectId ?? existing.classSubjectId,
          examId: write.examId !== undefined ? write.examId : existing.examId,
          teacherId: write.teacherId ?? existing.teacherId,
          score,
          maxScore: write.componentMaxScore,
          isAbsent,
          ...(editedAfterApproval
            ? {
                status: 'draft',
                approvedBy: null,
                approvedAt: null,
                publishedBy: null,
                publishedAt: null,
                rejectionReason: null,
              }
            : {}),
        },
      });
    } else {
      const created = await client.grades.create({
        data: {
          schoolId: write.schoolId,
          studentId: write.studentId,
          subjectId: write.subjectId,
          classId: write.classId,
          academicYearId: write.academicYearId,
          termId: write.termId,
          classSubjectId: write.classSubjectId ?? null,
          componentId: write.componentId,
          examId: write.examId ?? null,
          teacherId: write.teacherId ?? null,
          score,
          maxScore: write.componentMaxScore,
          isAbsent,
          status: 'draft',
        },
      });
      gradeId = created.id;
    }

    const changed =
      oldScore !== score || oldIsAbsent !== isAbsent || (!existing && gradeId !== null);
    if (changed) {
      await client.gradeChangeLogs.create({
        data: {
          schoolId: write.schoolId,
          gradeId,
          studentId: write.studentId,
          subjectId: write.subjectId,
          componentId: write.componentId,
          classId: write.classId,
          termId: write.termId,
          oldScore,
          newScore: score,
          oldIsAbsent,
          newIsAbsent: isAbsent,
          source: write.source,
          reason: write.reason ?? null,
          changedBy: write.changedBy ?? null,
        },
      });
    }

    return { gradeId, changed };
  }

  /**
   * Validate an exam/homework → component link inside the school: the
   * component exists, its policy scope matches the class grade level
   * (and term/year when given), and the teaching assignment really is
   * this class+subject. Returns the component with its policy.
   */
  async validateComponentLink(
    schoolId: string,
    link: {
      componentId?: string | null;
      classSubjectId?: string | null;
      termId?: string | null;
      classId: string;
      subjectId: string;
      academicYearId?: string | null;
    },
  ) {
    if (link.classSubjectId) {
      const assignment = await this.prisma.classSubjects.findFirst({
        where: { id: link.classSubjectId, schoolId },
        select: { id: true, classId: true, subjectId: true },
      });
      if (!assignment) {
        throw new NotFoundException('إسناد التدريس غير موجود في هذه المدرسة');
      }
      if (assignment.classId !== link.classId || assignment.subjectId !== link.subjectId) {
        throw new BadRequestException('إسناد التدريس المختار لا يطابق الشعبة والمادة');
      }
    }
    if (link.termId) {
      const term = await this.prisma.academicTerms.findFirst({
        where: { id: link.termId, schoolId, isDeleted: false },
        select: { id: true, academicYearId: true },
      });
      if (!term) {
        throw new NotFoundException('الترم غير موجود في هذه المدرسة');
      }
      if (link.academicYearId && term.academicYearId !== link.academicYearId) {
        throw new BadRequestException('الترم المختار لا يتبع السنة الدراسية المحددة');
      }
    }
    if (!link.componentId) return null;

    const component = await this.prisma.assessmentComponents.findFirst({
      where: { id: link.componentId, schoolId },
      include: { policy: true },
    });
    if (!component) {
      throw new NotFoundException('مكون سياسة التقييم غير موجود في هذه المدرسة');
    }
    const cls = await this.prisma.classes.findFirst({
      where: { id: link.classId, schoolId, isDeleted: false },
      select: { gradeLevelId: true },
    });
    if (cls && component.policy.gradeLevelId !== cls.gradeLevelId) {
      throw new BadRequestException('مكون سياسة التقييم المختار يخص صفًا آخر غير صف هذه الشعبة');
    }
    if (link.termId && component.policy.termId !== link.termId) {
      throw new BadRequestException('مكون سياسة التقييم المختار يخص ترمًا آخر');
    }
    if (link.academicYearId && component.policy.academicYearId !== link.academicYearId) {
      throw new BadRequestException('مكون سياسة التقييم المختار يخص سنة دراسية أخرى');
    }
    return component;
  }

  /**
   * Exam result → component grade. The stored grade is scaled onto the
   * component maximum (an exam out of 40 feeding a 60-mark component
   * stores score/40*60), so the matrix, results and certificate all
   * read one number with no duplicate entry.
   */
  async syncExamResult(
    exam: {
      id: string;
      schoolId: string;
      subjectId: string;
      classId: string;
      academicYearId: string;
      termId?: string | null;
      classSubjectId?: string | null;
      componentId?: string | null;
      totalMarks: number;
    },
    studentId: string,
    rawScore: number,
    changedBy?: string | null,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    if (!exam.componentId) return null;
    const component = await client.assessmentComponents.findFirst({
      where: { id: exam.componentId, schoolId: exam.schoolId },
      include: { policy: { select: { termId: true } } },
    });
    if (!component) return null;

    const maxScore = Number(component.maxScore);
    return this.writeComponentGrade(
      {
        schoolId: exam.schoolId,
        studentId,
        subjectId: exam.subjectId,
        classId: exam.classId,
        academicYearId: exam.academicYearId,
        termId: exam.termId ?? component.policy.termId,
        classSubjectId: exam.classSubjectId ?? null,
        componentId: component.id,
        componentMaxScore: maxScore,
        score: examComponentScore(rawScore, exam.totalMarks, maxScore),
        examId: exam.id,
        source: 'exam',
        changedBy: changedBy ?? null,
      },
      client,
    );
  }

  /**
   * Homework grading → component grade. Rule (documented, simple): the
   * component score is the average percent across all graded homework
   * linked to the same component for this class+subject, scaled to the
   * component maximum. Ungraded homework never counts as zero; when no
   * graded homework remains, the component recording is cleared.
   */
  async syncHomeworkComponent(
    homework: {
      id: string;
      schoolId: string;
      subjectId: string;
      classId: string;
      termId?: string | null;
      classSubjectId?: string | null;
      componentId?: string | null;
    },
    studentId: string,
    changedBy?: string | null,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    if (!homework.componentId) return null;
    const component = await client.assessmentComponents.findFirst({
      where: { id: homework.componentId, schoolId: homework.schoolId },
      include: { policy: { select: { termId: true, academicYearId: true } } },
    });
    if (!component) return null;

    const linked = await client.homework.findMany({
      where: {
        schoolId: homework.schoolId,
        classId: homework.classId,
        subjectId: homework.subjectId,
        componentId: homework.componentId,
      },
      select: { id: true, totalMarks: true },
    });
    const submissions = await client.homeworkSubmissions.findMany({
      where: {
        schoolId: homework.schoolId,
        studentId,
        homeworkId: { in: linked.map((row) => row.id) },
        marksObtained: { not: null },
      },
      select: { homeworkId: true, marksObtained: true },
    });
    const totalByHomework = new Map(
      linked.map((row) => [row.id, row.totalMarks != null ? Number(row.totalMarks) : 0]),
    );
    const graded = submissions.map((submission) => ({
      marksObtained: Number(submission.marksObtained),
      totalMarks: totalByHomework.get(submission.homeworkId) ?? 0,
    }));

    const maxScore = Number(component.maxScore);
    const score = homeworkComponentScore(graded, maxScore);
    return this.writeComponentGrade(
      {
        schoolId: homework.schoolId,
        studentId,
        subjectId: homework.subjectId,
        classId: homework.classId,
        academicYearId: component.policy.academicYearId,
        termId: homework.termId ?? component.policy.termId,
        classSubjectId: homework.classSubjectId ?? null,
        componentId: component.id,
        componentMaxScore: maxScore,
        score: score === null ? null : round2(score),
        source: 'homework',
        changedBy: changedBy ?? null,
      },
      client,
    );
  }
}
