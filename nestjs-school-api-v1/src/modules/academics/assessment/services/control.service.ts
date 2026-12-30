import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  ControlScoreDto,
  CreateControlBatchDto,
  QueryControlBatchesDto,
  ResolveControlEntryDto,
} from '../dto/assessment.dto';
import { applyGrace, controlAgreedScore, controlEntryStatus, round2 } from './assessment-calc';
import { AssessmentActor, requireAdmin, requireTopAdmin } from './assessment-actor';
import { AssessmentScopeService } from './assessment-scope.service';
import { GradeFlowService } from './grade-flow.service';

/**
 * Control (كنترول): secret numbers + double entry + grace (رأفة) for
 * one class/subject/component, the Egyptian exam-control workflow.
 *
 * Privacy contract: batch detail and the recording sheet NEVER expose
 * student names or ids — only secret numbers. The secret → student
 * mapping is a separate endpoint for top admin only.
 *
 * Integrity: first and second entry must be two different people; a
 * mismatch needs an explicit resolve with a note; grace raises a
 * near-miss exactly to the pass mark within graceMax and records who
 * applied how much; finalize writes the final scores into component
 * grades (draft) with a change-log entry per student.
 */
@Injectable()
export class ControlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AssessmentScopeService,
    private readonly gradeFlow: GradeFlowService,
  ) {}

  private batchToApi(batch: any) {
    return {
      id: batch.id,
      examId: batch.examId,
      classId: batch.classId,
      className: batch.classes ? batch.classes.nameAr?.trim() || batch.classes.name : undefined,
      subjectId: batch.subjectId,
      subjectName: batch.subjects
        ? batch.subjects.nameAr?.trim() || batch.subjects.name
        : undefined,
      academicYearId: batch.academicYearId,
      termId: batch.termId,
      componentId: batch.componentId,
      componentName: batch.component
        ? batch.component.nameAr?.trim() || batch.component.name
        : undefined,
      componentMaxScore: batch.component ? Number(batch.component.maxScore) : undefined,
      graceMax: Number(batch.graceMax),
      status: batch.status,
      createdAt: batch.createdAt,
      finalizedAt: batch.finalizedAt,
    };
  }

  /** Entry shape with NO student identity, per the privacy contract. */
  private entryToApi(entry: any) {
    return {
      id: entry.id,
      secretNumber: entry.secretNumber,
      firstScore: entry.firstScore != null ? Number(entry.firstScore) : null,
      secondScore: entry.secondScore != null ? Number(entry.secondScore) : null,
      finalScore: entry.finalScore != null ? Number(entry.finalScore) : null,
      status: entry.status,
      graceApplied: Number(entry.graceApplied),
    };
  }

  private async loadBatch(schoolId: string, id: string) {
    const batch = await this.prisma.controlBatches.findFirst({
      where: { id, schoolId },
      include: {
        classes: { select: { name: true, nameAr: true, gradeLevelId: true } },
        subjects: { select: { name: true, nameAr: true } },
        component: {
          select: { id: true, name: true, nameAr: true, maxScore: true, policyId: true },
        },
      },
    });
    if (!batch) {
      throw new NotFoundException('دفعة الكنترول غير موجودة في هذه المدرسة');
    }
    return batch;
  }

  private async batchDetail(schoolId: string, id: string) {
    const batch = await this.loadBatch(schoolId, id);
    const entries = await this.prisma.controlEntries.findMany({
      where: { schoolId, batchId: id },
      orderBy: [{ secretNumber: 'asc' }, { createdAt: 'asc' }],
    });
    return { batch: this.batchToApi(batch), entries: entries.map((e) => this.entryToApi(e)) };
  }

  async createBatch(schoolId: string, actor: AssessmentActor, dto: CreateControlBatchDto) {
    requireAdmin(actor);
    const cls = await this.scope.ensureClass(schoolId, dto.classId);
    await this.scope.ensureYearTerm(schoolId, dto.academicYearId, dto.termId);
    await this.scope.ensureSubject(schoolId, dto.subjectId);
    const policy = await this.scope.requireActivePolicy(
      schoolId,
      dto.academicYearId,
      dto.termId,
      cls.gradeLevelId,
    );
    const component = policy.components.find((c: any) => c.id === dto.componentId);
    if (!component) {
      throw new BadRequestException(
        'مكون سياسة التقييم المختار لا يتبع السياسة النشطة لصف هذه الشعبة',
      );
    }
    if (dto.examId) {
      const exam = await this.prisma.exams.findFirst({
        where: { id: dto.examId, schoolId },
        select: { id: true, classId: true, subjectId: true, academicYearId: true },
      });
      if (!exam) {
        throw new NotFoundException('الامتحان غير موجود في هذه المدرسة');
      }
      if (
        exam.classId !== dto.classId ||
        exam.subjectId !== dto.subjectId ||
        exam.academicYearId !== dto.academicYearId
      ) {
        throw new BadRequestException(
          'الامتحان المختار لا يطابق الشعبة والمادة والسنة في دفعة الكنترول',
        );
      }
    }
    const graceMax = dto.graceMax ?? dto.maxGrace ?? 0;
    if (graceMax > Number(component.maxScore)) {
      throw new BadRequestException('درجات الرأفة لا يمكن أن تتجاوز الدرجة العظمى للمكون');
    }

    const batch = await this.prisma.controlBatches.create({
      data: {
        schoolId,
        examId: dto.examId ?? null,
        classId: dto.classId,
        subjectId: dto.subjectId,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
        componentId: dto.componentId,
        graceMax,
        status: 'open',
        createdBy: actor.userId,
      },
      include: {
        classes: { select: { name: true, nameAr: true, gradeLevelId: true } },
        subjects: { select: { name: true, nameAr: true } },
        component: {
          select: { id: true, name: true, nameAr: true, maxScore: true, policyId: true },
        },
      },
    });
    return { batch: this.batchToApi(batch), entries: [] };
  }

  async listBatches(schoolId: string, actor: AssessmentActor, query: QueryControlBatchesDto) {
    requireAdmin(actor);
    const batches = await this.prisma.controlBatches.findMany({
      where: {
        schoolId,
        ...(query.classId ? { classId: query.classId } : {}),
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        ...(query.termId ? { termId: query.termId } : {}),
      },
      include: {
        classes: { select: { name: true, nameAr: true, gradeLevelId: true } },
        subjects: { select: { name: true, nameAr: true } },
        component: {
          select: { id: true, name: true, nameAr: true, maxScore: true, policyId: true },
        },
        _count: { select: { entries: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return batches.map((batch) => ({
      ...this.batchToApi(batch),
      entriesCount: batch._count.entries,
    }));
  }

  async getBatch(schoolId: string, actor: AssessmentActor, id: string) {
    requireAdmin(actor);
    return this.batchDetail(schoolId, id);
  }

  /**
   * Generate secret numbers: one shuffled number per class student.
   * Idempotent once scores exist — regenerating would break the link
   * between papers and entries, so it is refused after any entry.
   */
  async generateSecrets(schoolId: string, actor: AssessmentActor, id: string) {
    requireAdmin(actor);
    const batch = await this.loadBatch(schoolId, id);
    if (batch.status === 'finalized') {
      throw new BadRequestException('دفعة الكنترول معتمدة نهائيًا ولا يمكن تغيير أرقامها السرية');
    }
    const students = await this.scope.classStudents(schoolId, batch.classId, batch.academicYearId);
    if (students.length === 0) {
      throw new BadRequestException(
        'لا يوجد طلاب في هذه الشعبة في هذه السنة لتوليد أرقام سرية لهم',
      );
    }

    const existing = await this.prisma.controlEntries.findMany({
      where: { schoolId, batchId: id },
    });
    const anyScore = existing.some(
      (entry) => entry.firstScore != null || entry.secondScore != null,
    );
    if (existing.length > 0 && anyScore) {
      throw new BadRequestException(
        'بدأ رصد درجات الكنترول بالفعل، فلا يمكن إعادة توليد الأرقام السرية حتى لا تختلط الأوراق',
      );
    }

    // Shuffled sequential numbers: unpredictable order, readable on paper.
    const numbers = students.map((_, index) => String(1001 + index));
    for (let i = numbers.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.controlEntries.deleteMany({ where: { schoolId, batchId: id } });
      await tx.controlEntries.createMany({
        data: students.map((student, index) => ({
          schoolId,
          batchId: id,
          studentId: student.id,
          secretNumber: numbers[index],
          status: 'pending',
        })),
      });
    });
    return this.batchDetail(schoolId, id);
  }

  private async loadEntry(schoolId: string, batchId: string, entryId: string) {
    const batch = await this.loadBatch(schoolId, batchId);
    if (batch.status === 'finalized') {
      throw new BadRequestException('دفعة الكنترول معتمدة نهائيًا ولا يمكن تعديل درجاتها');
    }
    const entry = await this.prisma.controlEntries.findFirst({
      where: { id: entryId, batchId, schoolId },
    });
    if (!entry) {
      throw new NotFoundException('ورقة الكنترول غير موجودة في هذه الدفعة');
    }
    return { batch, entry };
  }

  private assertScoreInRange(batch: any, score: number) {
    const maxScore = Number(batch.component.maxScore);
    if (score < 0 || score > maxScore + 0.001) {
      throw new BadRequestException(`الدرجة ${score} خارج نطاق المكون (من صفر إلى ${maxScore})`);
    }
  }

  private async saveEntry(entryId: string, data: any) {
    const current = await this.prisma.controlEntries.findFirst({ where: { id: entryId } });
    const merged = { ...current, ...data };
    const status = controlEntryStatus({
      firstScore: merged.firstScore != null ? Number(merged.firstScore) : null,
      secondScore: merged.secondScore != null ? Number(merged.secondScore) : null,
      resolvedScore: merged.resolvedScore != null ? Number(merged.resolvedScore) : null,
    });
    const saved = await this.prisma.controlEntries.update({
      where: { id: entryId },
      data: { ...data, status },
    });
    return this.entryToApi(saved);
  }

  async enterFirst(
    schoolId: string,
    actor: AssessmentActor,
    batchId: string,
    entryId: string,
    dto: ControlScoreDto,
  ) {
    requireAdmin(actor);
    const { batch, entry } = await this.loadEntry(schoolId, batchId, entryId);
    this.assertScoreInRange(batch, dto.score);
    if (entry.secondEnteredBy && entry.secondEnteredBy === actor.userId) {
      throw new BadRequestException(
        'أنت من أدخل الدرجة الثانية لهذه الورقة، والإدخال الأول يجب أن يكون من شخص آخر',
      );
    }
    return this.saveEntry(entryId, {
      firstScore: dto.score,
      firstEnteredBy: actor.userId,
      firstEnteredAt: new Date(),
      // Changing an entry after a resolve reopens the mismatch honestly.
      resolvedScore: null,
      resolvedBy: null,
      resolvedAt: null,
      resolveNote: null,
      graceApplied: 0,
      graceAppliedBy: null,
      finalScore: null,
    });
  }

  async enterSecond(
    schoolId: string,
    actor: AssessmentActor,
    batchId: string,
    entryId: string,
    dto: ControlScoreDto,
  ) {
    requireAdmin(actor);
    const { batch, entry } = await this.loadEntry(schoolId, batchId, entryId);
    this.assertScoreInRange(batch, dto.score);
    if (entry.firstEnteredBy && entry.firstEnteredBy === actor.userId) {
      throw new BadRequestException(
        'أنت من أدخل الدرجة الأولى لهذه الورقة، والإدخال الثاني يجب أن يكون من شخص آخر حتى تكون المراجعة حقيقية',
      );
    }
    return this.saveEntry(entryId, {
      secondScore: dto.score,
      secondEnteredBy: actor.userId,
      secondEnteredAt: new Date(),
      resolvedScore: null,
      resolvedBy: null,
      resolvedAt: null,
      resolveNote: null,
      graceApplied: 0,
      graceAppliedBy: null,
      finalScore: null,
    });
  }

  async resolveEntry(
    schoolId: string,
    actor: AssessmentActor,
    batchId: string,
    entryId: string,
    dto: ResolveControlEntryDto,
  ) {
    requireAdmin(actor);
    const { batch, entry } = await this.loadEntry(schoolId, batchId, entryId);
    this.assertScoreInRange(batch, dto.score);
    if (!dto.note?.trim()) {
      throw new BadRequestException('حسم اختلاف الدرجتين يحتاج ملاحظة توضح سبب اختيار الدرجة');
    }
    if (entry.firstScore == null || entry.secondScore == null) {
      throw new BadRequestException('لا يمكن حسم الورقة قبل إدخال الدرجتين الأولى والثانية');
    }
    if (Math.abs(Number(entry.firstScore) - Number(entry.secondScore)) < 0.001) {
      throw new BadRequestException('الدرجتان متطابقتان بالفعل ولا تحتاج الورقة إلى حسم');
    }
    return this.saveEntry(entryId, {
      resolvedScore: dto.score,
      resolvedBy: actor.userId,
      resolvedAt: new Date(),
      resolveNote: dto.note.trim(),
      graceApplied: 0,
      graceAppliedBy: null,
      finalScore: null,
    });
  }

  /**
   * Apply grace (رأفة): agreed scores below the pass mark by at most
   * graceMax rise exactly to the pass mark. Records who applied it and
   * how much each student received; recomputed from the agreed score
   * so re-applying never stacks.
   */
  async applyGraceToBatch(schoolId: string, actor: AssessmentActor, id: string) {
    requireAdmin(actor);
    const batch = await this.loadBatch(schoolId, id);
    if (batch.status === 'finalized') {
      throw new BadRequestException(
        'دفعة الكنترول معتمدة نهائيًا ولا يمكن تطبيق رأفة بعد اعتمادها',
      );
    }
    const policy = await this.prisma.assessmentPolicies.findFirst({
      where: { id: batch.component.policyId, schoolId },
      select: { passPercent: true },
    });
    const passPercent = policy ? Number(policy.passPercent) : 50;
    const maxScore = Number(batch.component.maxScore);
    const entries = await this.prisma.controlEntries.findMany({
      where: { schoolId, batchId: id },
    });

    let applied = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        const agreed = controlAgreedScore({
          firstScore: entry.firstScore != null ? Number(entry.firstScore) : null,
          secondScore: entry.secondScore != null ? Number(entry.secondScore) : null,
          resolvedScore: entry.resolvedScore != null ? Number(entry.resolvedScore) : null,
        });
        if (agreed === null) continue;
        const outcome = applyGrace(agreed, maxScore, passPercent, Number(batch.graceMax));
        if (outcome.applied > 0) applied += 1;
        await tx.controlEntries.update({
          where: { id: entry.id },
          data: {
            graceApplied: outcome.applied,
            graceAppliedBy: outcome.applied > 0 ? actor.userId : null,
            finalScore: outcome.finalScore,
          },
        });
      }
      await tx.controlBatches.update({
        where: { id },
        data: { graceAppliedBy: actor.userId, graceAppliedAt: new Date() },
      });
    });

    const detail = await this.batchDetail(schoolId, id);
    return { applied, ...detail };
  }

  /**
   * Finalize: every paper must have an agreed score; final scores
   * (agreed + grace, capped at the component maximum) are written into
   * component grades as draft with a change-log entry, ready for the
   * normal submit/approve/publish cycle.
   */
  async finalize(schoolId: string, actor: AssessmentActor, id: string) {
    requireAdmin(actor);
    const batch = await this.loadBatch(schoolId, id);
    if (batch.status === 'finalized') {
      throw new BadRequestException('دفعة الكنترول معتمدة نهائيًا بالفعل');
    }
    const entries = await this.prisma.controlEntries.findMany({
      where: { schoolId, batchId: id },
      orderBy: { secretNumber: 'asc' },
    });
    if (entries.length === 0) {
      throw new BadRequestException('لا توجد أوراق في دفعة الكنترول — ولّد الأرقام السرية أولًا');
    }
    const undecided = entries.filter(
      (entry) =>
        controlAgreedScore({
          firstScore: entry.firstScore != null ? Number(entry.firstScore) : null,
          secondScore: entry.secondScore != null ? Number(entry.secondScore) : null,
          resolvedScore: entry.resolvedScore != null ? Number(entry.resolvedScore) : null,
        }) === null,
    );
    if (undecided.length > 0) {
      const secrets = undecided.map((entry) => entry.secretNumber ?? 'بدون رقم').join('، ');
      throw new BadRequestException(
        `لا يمكن اعتماد الكنترول: توجد أوراق ناقصة الإدخال أو مختلفة الدرجتين (أرقام سرية: ${secrets})`,
      );
    }

    const assignment = await this.scope.effectiveAssignment(
      schoolId,
      batch.classId,
      batch.subjectId,
      batch.academicYearId,
      batch.termId,
    );
    const maxScore = Number(batch.component.maxScore);

    await this.prisma.$transaction(async (tx) => {
      for (const entry of entries) {
        const agreed = controlAgreedScore({
          firstScore: entry.firstScore != null ? Number(entry.firstScore) : null,
          secondScore: entry.secondScore != null ? Number(entry.secondScore) : null,
          resolvedScore: entry.resolvedScore != null ? Number(entry.resolvedScore) : null,
        }) as number;
        const finalScore = Math.min(round2(agreed + Number(entry.graceApplied)), maxScore);
        await this.gradeFlow.writeComponentGrade(
          {
            schoolId,
            studentId: entry.studentId,
            subjectId: batch.subjectId,
            classId: batch.classId,
            academicYearId: batch.academicYearId,
            termId: batch.termId,
            classSubjectId: assignment?.id ?? null,
            componentId: batch.componentId,
            componentMaxScore: maxScore,
            score: finalScore,
            teacherId: assignment?.teacherId ?? actor.userId,
            examId: batch.examId ?? undefined,
            source: Number(entry.graceApplied) > 0 ? 'grace' : 'control',
            reason:
              Number(entry.graceApplied) > 0
                ? `كنترول رقم سري ${entry.secretNumber} مع رأفة ${Number(entry.graceApplied)}`
                : `كنترول رقم سري ${entry.secretNumber}`,
            changedBy: actor.userId,
          },
          tx,
        );
        await tx.controlEntries.update({
          where: { id: entry.id },
          data: { finalScore, status: 'finalized' },
        });
      }
      await tx.controlBatches.update({
        where: { id },
        data: { status: 'finalized', finalizedBy: actor.userId, finalizedAt: new Date() },
      });
    });

    const detail = await this.batchDetail(schoolId, id);
    return { finalized: entries.length, ...detail };
  }

  /** Recording sheet by secret number — no names, ever. */
  async sheet(schoolId: string, actor: AssessmentActor, id: string) {
    requireAdmin(actor);
    const detail = await this.batchDetail(schoolId, id);
    return {
      batch: detail.batch,
      entries: detail.entries.map((entry) => ({
        secretNumber: entry.secretNumber,
        firstScore: entry.firstScore,
        secondScore: entry.secondScore,
        finalScore: entry.finalScore,
        status: entry.status,
        graceApplied: entry.graceApplied,
      })),
    };
  }

  /** Secret number → student mapping. Top admin only. */
  async mapping(schoolId: string, actor: AssessmentActor, id: string) {
    requireTopAdmin(actor);
    await this.loadBatch(schoolId, id);
    const entries = await this.prisma.controlEntries.findMany({
      where: { schoolId, batchId: id },
      include: {
        students: {
          select: {
            id: true,
            studentCode: true,
            users: { select: { fullName: true, nameAr: true } },
          },
        },
      },
      orderBy: { secretNumber: 'asc' },
    });
    return entries.map((entry) => ({
      secretNumber: entry.secretNumber,
      studentId: entry.students.id,
      studentName: entry.students.users?.nameAr?.trim() || entry.students.users?.fullName || '',
      studentCode: entry.students.studentCode,
    }));
  }
}
