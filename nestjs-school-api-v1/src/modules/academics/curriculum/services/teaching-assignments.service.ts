import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { BulkSaveAssignmentsDto } from '../dto/curriculum.dto';
import { CurriculumScopeService } from './curriculum-scope.service';

export interface AssignmentWarning {
  code:
    | 'UNQUALIFIED_TEACHER'
    | 'TEACHER_OVERLOAD'
    | 'SUBJECT_NOT_IN_CURRICULUM'
    | 'MISSING_ASSIGNMENT';
  message: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  weeklyLoad?: number;
  maxWeeklyPeriods?: number;
}

interface Scope {
  academicYearId: string;
  termId: string | null;
}

/**
 * Teaching assignments (إسناد تدريس) on top of the dated ClassSubjects
 * rows: assignment matrix (sections x curriculum subjects), bulk save
 * with warnings, teacher weekly load, and timetable completeness
 * against the grade curriculum.
 *
 * Effective assignment for a scope (year, optional term), in priority:
 * term-specific row > year-wide row (termId null) > legacy undated row
 * (academicYearId null, only for schools that had no year to migrate to).
 * Warnings never block saving: an unqualified or overloaded teacher is
 * the admin's decision, surfaced explicitly instead of silently allowed.
 */
@Injectable()
export class TeachingAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: CurriculumScopeService,
  ) {}

  // ------------------------------------------------------------------
  // Shared loading
  // ------------------------------------------------------------------

  private async resolveScope(
    schoolId: string,
    academicYearId: string,
    termId?: string | null,
  ): Promise<Scope> {
    await this.scope.ensureAcademicYear(schoolId, academicYearId);
    if (termId) {
      await this.scope.ensureTerm(schoolId, academicYearId, termId);
    }
    return { academicYearId, termId: termId ?? null };
  }

  /** All assignment rows that can be effective in this scope. */
  private async loadAssignments(schoolId: string, scope: Scope, classIds?: string[]) {
    return this.prisma.classSubjects.findMany({
      where: {
        schoolId,
        ...(classIds ? { classId: { in: classIds } } : {}),
        OR: [{ academicYearId: scope.academicYearId }, { academicYearId: null }],
        AND: [
          {
            OR: scope.termId ? [{ termId: scope.termId }, { termId: null }] : [{ termId: null }],
          },
        ],
      },
      include: {
        assistants: { select: { teacherId: true } },
        users: { select: { id: true, fullName: true, nameAr: true } },
      },
    });
  }

  private priority(row: any, scope: Scope): number {
    if (scope.termId && row.termId === scope.termId) return 3;
    if (row.academicYearId === scope.academicYearId && !row.termId) return 2;
    return 1; // legacy undated
  }

  /** Effective assignment per `${classId}:${subjectId}`. */
  private effective(rows: any[], scope: Scope): Map<string, any> {
    const map = new Map<string, any>();
    for (const row of rows) {
      const key = `${row.classId}:${row.subjectId}`;
      const current = map.get(key);
      if (!current || this.priority(row, scope) > this.priority(current, scope)) {
        map.set(key, row);
      }
    }
    return map;
  }

  private async loadCurriculum(schoolId: string, academicYearId: string, gradeLevelIds?: string[]) {
    return this.prisma.gradeLevelCurriculum.findMany({
      where: {
        schoolId,
        academicYearId,
        ...(gradeLevelIds ? { gradeLevelId: { in: gradeLevelIds } } : {}),
      },
      include: { subjects: { select: { id: true, name: true, nameAr: true, code: true } } },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private async loadTeachers(schoolId: string) {
    const [teachers, qualifications] = await Promise.all([
      this.prisma.teachers.findMany({
        where: { schoolId, isDeleted: false },
        select: {
          userId: true,
          users: { select: { id: true, fullName: true, nameAr: true, isDeleted: true } },
        },
      }),
      this.prisma.teacherSubjects.findMany({
        where: { schoolId, isActive: true, isDeleted: false },
        select: { teacherId: true, subjectId: true },
      }),
    ]);
    const qualifiedByTeacher = new Map<string, Set<string>>();
    for (const q of qualifications) {
      if (!qualifiedByTeacher.has(q.teacherId)) qualifiedByTeacher.set(q.teacherId, new Set());
      qualifiedByTeacher.get(q.teacherId)!.add(q.subjectId);
    }
    return {
      teachers: teachers
        .filter((t) => !t.users.isDeleted)
        .map((t) => ({
          id: t.users.id,
          fullName: t.users.fullName,
          nameAr: t.users.nameAr,
          qualifiedSubjectIds: [...(qualifiedByTeacher.get(t.users.id) ?? [])],
        })),
      qualifiedByTeacher,
    };
  }

  /**
   * Weekly load per teacher from effective assignments. Periods come
   * from the assignment, falling back to the grade curriculum; when
   * neither exists the assignment counts as unknownPeriods, not zero
   * silently.
   */
  private computeLoads(
    effective: Map<string, any>,
    classGrade: Map<string, string>,
    curriculumPeriods: Map<string, number>,
  ) {
    const loads = new Map<
      string,
      { weeklyLoad: number; assignmentCount: number; unknownPeriods: number }
    >();
    for (const row of effective.values()) {
      const gradeLevelId = classGrade.get(row.classId);
      const fallback =
        gradeLevelId !== undefined
          ? curriculumPeriods.get(`${gradeLevelId}:${row.subjectId}`)
          : undefined;
      const periods = row.weeklyPeriods ?? fallback;
      const entry = loads.get(row.teacherId) ?? {
        weeklyLoad: 0,
        assignmentCount: 0,
        unknownPeriods: 0,
      };
      entry.assignmentCount += 1;
      if (periods === undefined || periods === null) entry.unknownPeriods += 1;
      else entry.weeklyLoad += periods;
      loads.set(row.teacherId, entry);
    }
    return loads;
  }

  private async schoolContext(schoolId: string, scope: Scope) {
    const [classes, curriculum, teacherData] = await Promise.all([
      this.prisma.classes.findMany({
        where: { schoolId, isDeleted: false },
        select: { id: true, name: true, nameAr: true, gradeLevelId: true },
        orderBy: { name: 'asc' },
      }),
      this.loadCurriculum(schoolId, scope.academicYearId),
      this.loadTeachers(schoolId),
    ]);
    const classGrade = new Map(classes.map((c) => [c.id, c.gradeLevelId]));
    const curriculumPeriods = new Map(
      curriculum.map((row) => [`${row.gradeLevelId}:${row.subjectId}`, row.weeklyPeriods]),
    );
    const curriculumKeys = new Set(curriculumPeriods.keys());
    return { classes, curriculum, classGrade, curriculumPeriods, curriculumKeys, ...teacherData };
  }

  private warningsFor(
    effective: Map<string, any>,
    ctx: Awaited<ReturnType<TeachingAssignmentsService['schoolContext']>>,
    loads: ReturnType<TeachingAssignmentsService['computeLoads']>,
    maxWeeklyPeriods: number,
    onlyCells?: Set<string>,
    onlyTeachers?: Set<string>,
  ): AssignmentWarning[] {
    const warnings: AssignmentWarning[] = [];
    const teacherName = new Map(ctx.teachers.map((t) => [t.id, t.nameAr || t.fullName]));
    const className = new Map(ctx.classes.map((c) => [c.id, c.nameAr || c.name]));
    for (const [key, row] of effective.entries()) {
      if (onlyCells && !onlyCells.has(key)) continue;
      const gradeLevelId = ctx.classGrade.get(row.classId);
      if (gradeLevelId && !ctx.curriculumKeys.has(`${gradeLevelId}:${row.subjectId}`)) {
        warnings.push({
          code: 'SUBJECT_NOT_IN_CURRICULUM',
          message: `المادة المسندة لشعبة «${className.get(row.classId) ?? ''}» غير موجودة في منهج صفها لهذه السنة`,
          classId: row.classId,
          subjectId: row.subjectId,
          teacherId: row.teacherId,
        });
      }
      const qualified = ctx.qualifiedByTeacher.get(row.teacherId);
      if (!qualified || !qualified.has(row.subjectId)) {
        warnings.push({
          code: 'UNQUALIFIED_TEACHER',
          message: `المعلم «${teacherName.get(row.teacherId) ?? ''}» غير مسجل كمؤهل لتدريس هذه المادة في تخصصات المعلمين`,
          classId: row.classId,
          subjectId: row.subjectId,
          teacherId: row.teacherId,
        });
      }
    }
    for (const [teacherId, load] of loads.entries()) {
      if (onlyTeachers && !onlyTeachers.has(teacherId)) continue;
      if (load.weeklyLoad > maxWeeklyPeriods) {
        warnings.push({
          code: 'TEACHER_OVERLOAD',
          message: `عبء المعلم «${teacherName.get(teacherId) ?? ''}» ${load.weeklyLoad} حصة أسبوعيًا، فوق الحد المضبوط ${maxWeeklyPeriods}`,
          teacherId,
          weeklyLoad: load.weeklyLoad,
          maxWeeklyPeriods,
        });
      }
    }
    return warnings;
  }

  // ------------------------------------------------------------------
  // Matrix
  // ------------------------------------------------------------------

  async matrix(
    schoolId: string,
    academicYearId: string,
    termId?: string | null,
    gradeLevelId?: string,
  ) {
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    if (gradeLevelId) await this.scope.ensureGradeLevel(schoolId, gradeLevelId);
    const maxWeeklyPeriods = await this.scope.maxTeacherWeeklyPeriods(schoolId);
    const ctx = await this.schoolContext(schoolId, scope);
    const rows = await this.loadAssignments(schoolId, scope);
    const effective = this.effective(rows, scope);
    const loads = this.computeLoads(effective, ctx.classGrade, ctx.curriculumPeriods);

    const visibleClasses = gradeLevelId
      ? ctx.classes.filter((c) => c.gradeLevelId === gradeLevelId)
      : ctx.classes;
    const gradeLevels = await this.prisma.gradeLevels.findMany({
      where: {
        schoolId,
        isDeleted: false,
        ...(gradeLevelId ? { id: gradeLevelId } : {}),
      },
      select: { id: true, name: true, nameAr: true, displayOrder: true },
      orderBy: { displayOrder: 'asc' },
    });

    const cells: any[] = [];
    const seen = new Set<string>();
    for (const cls of visibleClasses) {
      const subjects = ctx.curriculum.filter((row) => row.gradeLevelId === cls.gradeLevelId);
      for (const subject of subjects) {
        const key = `${cls.id}:${subject.subjectId}`;
        seen.add(key);
        const row = effective.get(key);
        cells.push(this.cell(cls.id, subject.subjectId, row, ctx, true, subject.weeklyPeriods));
      }
    }
    // Assignments whose subject is not in the class grade curriculum.
    for (const [key, row] of effective.entries()) {
      if (seen.has(key)) continue;
      if (gradeLevelId && ctx.classGrade.get(row.classId) !== gradeLevelId) continue;
      cells.push(this.cell(row.classId, row.subjectId, row, ctx, false, null));
    }

    const warnings = this.warningsFor(effective, ctx, loads, maxWeeklyPeriods);
    for (const cell of cells) {
      if (cell.inCurriculum && !cell.teacherId) {
        warnings.push({
          code: 'MISSING_ASSIGNMENT',
          message: 'مادة في المنهج بلا معلم مسند لهذه الشعبة',
          classId: cell.classId,
          subjectId: cell.subjectId,
        });
      }
    }

    return {
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      maxWeeklyPeriods,
      gradeLevels: gradeLevels.map((grade) => ({
        ...grade,
        subjects: ctx.curriculum
          .filter((row) => row.gradeLevelId === grade.id)
          .map((row) => ({
            curriculumId: row.id,
            subjectId: row.subjectId,
            name: row.subjects.name,
            nameAr: row.subjects.nameAr,
            code: row.subjects.code,
            weeklyPeriods: row.weeklyPeriods,
            countsInTotal: row.countsInTotal,
            isElective: row.isElective,
            displayOrder: row.displayOrder,
          })),
      })),
      classes: visibleClasses,
      cells,
      teachers: ctx.teachers.map((teacher) => {
        const load = loads.get(teacher.id);
        return {
          ...teacher,
          weeklyLoad: load?.weeklyLoad ?? 0,
          assignmentCount: load?.assignmentCount ?? 0,
          unknownPeriods: load?.unknownPeriods ?? 0,
          overLimit: (load?.weeklyLoad ?? 0) > maxWeeklyPeriods,
        };
      }),
      warnings,
    };
  }

  private cell(
    classId: string,
    subjectId: string,
    row: any | undefined,
    ctx: Awaited<ReturnType<TeachingAssignmentsService['schoolContext']>>,
    inCurriculum: boolean,
    curriculumWeeklyPeriods: number | null,
  ) {
    if (!row) {
      return {
        classId,
        subjectId,
        assignmentId: null,
        teacherId: null,
        teacherName: null,
        assistantTeacherIds: [],
        weeklyPeriods: curriculumWeeklyPeriods,
        qualified: null,
        inCurriculum,
        legacyUndated: false,
      };
    }
    const qualified = ctx.qualifiedByTeacher.get(row.teacherId)?.has(subjectId) ?? false;
    return {
      classId,
      subjectId,
      assignmentId: row.id,
      teacherId: row.teacherId,
      teacherName: row.users?.nameAr || row.users?.fullName || null,
      assistantTeacherIds: (row.assistants ?? []).map((a: any) => a.teacherId),
      weeklyPeriods: row.weeklyPeriods ?? curriculumWeeklyPeriods,
      qualified,
      inCurriculum,
      legacyUndated: row.academicYearId === null,
    };
  }

  // ------------------------------------------------------------------
  // Bulk save
  // ------------------------------------------------------------------

  async bulkSave(schoolId: string, dto: BulkSaveAssignmentsDto) {
    const scope = await this.resolveScope(schoolId, dto.academicYearId, dto.termId);
    const maxWeeklyPeriods = await this.scope.maxTeacherWeeklyPeriods(
      schoolId,
      dto.maxWeeklyPeriods,
    );

    const keys = dto.assignments.map((a) => `${a.classId}:${a.subjectId}`);
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException('توجد خلية شعبة×مادة مكررة في طلب الحفظ');
    }

    // Validate every referenced id belongs to this school before writing
    // anything: a foreign id fails the whole save, nothing is partial.
    const classIds = [...new Set(dto.assignments.map((a) => a.classId))];
    const subjectIds = [...new Set(dto.assignments.map((a) => a.subjectId))];
    const teacherIds = [
      ...new Set(
        dto.assignments.flatMap((a) => [
          ...(a.teacherId ? [a.teacherId] : []),
          ...(a.assistantTeacherIds ?? []),
        ]),
      ),
    ];
    const [classes, subjects, teachers] = await Promise.all([
      this.prisma.classes.findMany({
        where: { id: { in: classIds }, schoolId, isDeleted: false },
        select: { id: true, gradeLevelId: true },
      }),
      this.prisma.subjects.findMany({
        where: { id: { in: subjectIds }, schoolId, isDeleted: false },
        select: { id: true },
      }),
      teacherIds.length
        ? this.prisma.teachers.findMany({
            where: { userId: { in: teacherIds }, schoolId, isDeleted: false },
            select: { userId: true },
          })
        : Promise.resolve([]),
    ]);
    if (classes.length !== classIds.length) {
      throw new NotFoundException('إحدى الشعب غير موجودة في هذه المدرسة');
    }
    if (subjects.length !== subjectIds.length) {
      throw new NotFoundException('إحدى المواد غير موجودة في هذه المدرسة');
    }
    if (teachers.length !== teacherIds.length) {
      throw new NotFoundException('أحد المعلمين غير موجود في هذه المدرسة');
    }
    const classGrade = new Map(classes.map((c) => [c.id, c.gradeLevelId]));

    const curriculum = await this.loadCurriculum(schoolId, scope.academicYearId);
    const curriculumPeriods = new Map(
      curriculum.map((row) => [`${row.gradeLevelId}:${row.subjectId}`, row.weeklyPeriods]),
    );

    const saved: any[] = [];
    const removed: Array<{ classId: string; subjectId: string }> = [];

    await this.prisma.$transaction(async (tx) => {
      for (const cellInput of dto.assignments) {
        const exact = await tx.classSubjects.findFirst({
          where: {
            schoolId,
            classId: cellInput.classId,
            subjectId: cellInput.subjectId,
            academicYearId: scope.academicYearId,
            termId: scope.termId,
          },
        });
        const legacy = exact
          ? null
          : await tx.classSubjects.findFirst({
              where: {
                schoolId,
                classId: cellInput.classId,
                subjectId: cellInput.subjectId,
                academicYearId: null,
                termId: null,
              },
            });

        if (!cellInput.teacherId) {
          // Remove only the exact scope row (or the legacy row in a
          // year-wide save); a year-wide row survives a term-scope clear.
          const target = exact ?? (!scope.termId ? legacy : null);
          if (target) {
            await tx.classSubjects.delete({ where: { id: target.id } });
            removed.push({ classId: cellInput.classId, subjectId: cellInput.subjectId });
          }
          continue;
        }

        const gradeLevelId = classGrade.get(cellInput.classId);
        const defaultPeriods =
          gradeLevelId !== undefined
            ? (curriculumPeriods.get(`${gradeLevelId}:${cellInput.subjectId}`) ?? null)
            : null;
        const weeklyPeriods =
          cellInput.weeklyPeriods !== undefined
            ? cellInput.weeklyPeriods
            : (exact?.weeklyPeriods ?? legacy?.weeklyPeriods ?? defaultPeriods);

        let row: any;
        if (exact) {
          row = await tx.classSubjects.update({
            where: { id: exact.id },
            data: { teacherId: cellInput.teacherId, weeklyPeriods },
          });
        } else if (legacy && !scope.termId) {
          // Adopt the undated legacy row into this year instead of
          // leaving two covering rows behind.
          row = await tx.classSubjects.update({
            where: { id: legacy.id },
            data: {
              teacherId: cellInput.teacherId,
              weeklyPeriods,
              academicYearId: scope.academicYearId,
              termId: null,
            },
          });
        } else {
          row = await tx.classSubjects.create({
            data: {
              schoolId,
              classId: cellInput.classId,
              subjectId: cellInput.subjectId,
              teacherId: cellInput.teacherId,
              academicYearId: scope.academicYearId,
              termId: scope.termId,
              weeklyPeriods,
            },
          });
        }

        if (cellInput.assistantTeacherIds !== undefined) {
          const assistants = [...new Set(cellInput.assistantTeacherIds)].filter(
            (id) => id !== cellInput.teacherId,
          );
          await tx.classSubjectAssistants.deleteMany({ where: { classSubjectId: row.id } });
          if (assistants.length) {
            await tx.classSubjectAssistants.createMany({
              data: assistants.map((teacherId) => ({
                schoolId,
                classSubjectId: row.id,
                teacherId,
              })),
            });
          }
        }

        saved.push({
          assignmentId: row.id,
          classId: row.classId,
          subjectId: row.subjectId,
          teacherId: row.teacherId,
          weeklyPeriods: row.weeklyPeriods,
        });
      }
    });

    // Warnings reflect the resulting state for the touched cells and
    // every teacher whose load the save could have changed.
    const ctx = await this.schoolContext(schoolId, scope);
    const rows = await this.loadAssignments(schoolId, scope);
    const effective = this.effective(rows, scope);
    const loads = this.computeLoads(effective, ctx.classGrade, ctx.curriculumPeriods);
    const touchedTeachers = new Set<string>([
      ...dto.assignments.flatMap((a) => (a.teacherId ? [a.teacherId] : [])),
      ...saved.map((s) => s.teacherId),
    ]);
    // Teachers who lost cells in this save can only drop load; including
    // all loaded teachers keeps overload warnings complete and honest.
    for (const teacherId of loads.keys()) touchedTeachers.add(teacherId);
    const warnings = this.warningsFor(
      effective,
      ctx,
      loads,
      maxWeeklyPeriods,
      new Set(keys),
      touchedTeachers,
    );

    return {
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      maxWeeklyPeriods,
      saved,
      removed,
      warnings,
      teacherLoads: [...touchedTeachers].map((teacherId) => ({
        teacherId,
        weeklyLoad: loads.get(teacherId)?.weeklyLoad ?? 0,
        assignmentCount: loads.get(teacherId)?.assignmentCount ?? 0,
        unknownPeriods: loads.get(teacherId)?.unknownPeriods ?? 0,
        overLimit: (loads.get(teacherId)?.weeklyLoad ?? 0) > maxWeeklyPeriods,
      })),
    };
  }

  // ------------------------------------------------------------------
  // Workload
  // ------------------------------------------------------------------

  async workload(
    schoolId: string,
    academicYearId: string,
    termId?: string | null,
    maxWeeklyPeriodsOverride?: number,
  ) {
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const maxWeeklyPeriods = await this.scope.maxTeacherWeeklyPeriods(
      schoolId,
      maxWeeklyPeriodsOverride,
    );
    const ctx = await this.schoolContext(schoolId, scope);
    const rows = await this.loadAssignments(schoolId, scope);
    const effective = this.effective(rows, scope);
    const loads = this.computeLoads(effective, ctx.classGrade, ctx.curriculumPeriods);

    const scheduled = await this.prisma.timetables.groupBy({
      by: ['teacherId'],
      where: {
        schoolId,
        academicYearId: scope.academicYearId,
        teacherId: { not: null },
        OR: [{ status: null }, { status: 'active' }],
        AND: [
          {
            OR: scope.termId ? [{ termId: scope.termId }, { termId: null }] : [{ termId: null }],
          },
        ],
      },
      _count: { _all: true },
    });
    const scheduledByTeacher = new Map(
      scheduled.map((row) => [row.teacherId as string, row._count._all]),
    );

    const teachers = ctx.teachers
      .map((teacher) => {
        const load = loads.get(teacher.id);
        return {
          teacherId: teacher.id,
          fullName: teacher.fullName,
          nameAr: teacher.nameAr,
          weeklyLoad: load?.weeklyLoad ?? 0,
          assignmentCount: load?.assignmentCount ?? 0,
          unknownPeriods: load?.unknownPeriods ?? 0,
          scheduledPeriods: scheduledByTeacher.get(teacher.id) ?? 0,
          overLimit: (load?.weeklyLoad ?? 0) > maxWeeklyPeriods,
        };
      })
      .sort((a, b) => b.weeklyLoad - a.weeklyLoad);

    return {
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      maxWeeklyPeriods,
      teachers,
      overloadedTeacherIds: teachers.filter((t) => t.overLimit).map((t) => t.teacherId),
    };
  }

  // ------------------------------------------------------------------
  // Timetable completeness for one class
  // ------------------------------------------------------------------

  async completeness(
    schoolId: string,
    classId: string,
    academicYearId: string,
    termId?: string | null,
  ) {
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const cls = await this.scope.ensureClass(schoolId, classId);
    const ctx = await this.schoolContext(schoolId, scope);
    const rows = await this.loadAssignments(schoolId, scope, [classId]);
    const effective = this.effective(rows, scope);

    const scheduledRows = await this.prisma.timetables.groupBy({
      by: ['subjectId'],
      where: {
        schoolId,
        classId,
        academicYearId: scope.academicYearId,
        subjectId: { not: null },
        OR: [{ status: null }, { status: 'active' }],
        AND: [
          {
            OR: scope.termId ? [{ termId: scope.termId }, { termId: null }] : [{ termId: null }],
          },
        ],
      },
      _count: { _all: true },
    });
    const scheduledBySubject = new Map(
      scheduledRows.map((row) => [row.subjectId as string, row._count._all]),
    );

    const curriculumRows = ctx.curriculum.filter((row) => row.gradeLevelId === cls.gradeLevelId);
    const subjects = curriculumRows.map((row) => {
      const scheduledPeriods = scheduledBySubject.get(row.subjectId) ?? 0;
      const assignment = effective.get(`${classId}:${row.subjectId}`);
      return {
        subjectId: row.subjectId,
        name: row.subjects.name,
        nameAr: row.subjects.nameAr,
        code: row.subjects.code,
        countsInTotal: row.countsInTotal,
        isElective: row.isElective,
        requiredPeriods: row.weeklyPeriods,
        assignedPeriods: assignment ? (assignment.weeklyPeriods ?? row.weeklyPeriods) : null,
        scheduledPeriods,
        missingPeriods: Math.max(0, row.weeklyPeriods - scheduledPeriods),
        extraPeriods: Math.max(0, scheduledPeriods - row.weeklyPeriods),
        teacherId: assignment?.teacherId ?? null,
        teacherName: assignment?.users?.nameAr || assignment?.users?.fullName || null,
      };
    });

    const curriculumSubjectIds = new Set(curriculumRows.map((row) => row.subjectId));
    const extraSubjectIds = [...scheduledBySubject.keys()].filter(
      (subjectId) => !curriculumSubjectIds.has(subjectId),
    );
    const extraSubjects = extraSubjectIds.length
      ? (
          await this.prisma.subjects.findMany({
            where: { id: { in: extraSubjectIds }, schoolId },
            select: { id: true, name: true, nameAr: true, code: true },
          })
        ).map((subject) => ({
          subjectId: subject.id,
          name: subject.name,
          nameAr: subject.nameAr,
          code: subject.code,
          scheduledPeriods: scheduledBySubject.get(subject.id) ?? 0,
        }))
      : [];

    const totals = {
      requiredPeriods: subjects.reduce((sum, s) => sum + s.requiredPeriods, 0),
      scheduledPeriods: subjects.reduce((sum, s) => sum + s.scheduledPeriods, 0),
      missingPeriods: subjects.reduce((sum, s) => sum + s.missingPeriods, 0),
      extraPeriods: subjects.reduce((sum, s) => sum + s.extraPeriods, 0),
    };

    return {
      class: cls,
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      subjects,
      extraSubjects,
      unassignedSubjectIds: subjects.filter((s) => !s.teacherId).map((s) => s.subjectId),
      totals,
      isComplete: totals.missingPeriods === 0 && curriculumRows.length > 0,
      hasCurriculum: curriculumRows.length > 0,
    };
  }
}
