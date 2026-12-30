/**
 * Client for the Phase-1 academic core: grade curriculum,
 * teaching-assignment matrix, teacher workload, timetable completeness.
 *
 * Bound to the actual backend contract documented in
 * `@/types/curriculum` (module `academics/curriculum`). There is no
 * client-side composition fallback anymore: the endpoints exist, a 404
 * now means "grade/year/class not in this school" (masking it as an
 * empty screen would hide real errors), and writing assignments
 * through the old undated class-subjects CRUD would bypass the
 * year scope and the server warnings.
 *
 * Note on nulls: the shared http client strips null/undefined fields
 * from request bodies. The backend contract is written for that:
 *  - curriculum weight/maxScore/passMark omitted  -> stored as null,
 *  - assignment teacherId omitted                 -> assignment removed,
 *  - assignment weeklyPeriods/assistantTeacherIds omitted -> kept.
 * Do not send extra fields: the API rejects non-whitelisted properties.
 */

import httpClient from './http-client';
import type {
  AssignmentMatrix,
  AssignmentWarning,
  CompletenessClassRow,
  CompletenessReport,
  CopyCurriculumPayload,
  CopyCurriculumPreview,
  CopyCurriculumResult,
  CurriculumItem,
  GradeCurriculum,
  MatrixAssignment,
  MatrixSubject,
  MatrixTeacher,
  SaveAssignmentsResult,
  SaveCurriculumPayload,
  SaveCurriculumResult,
  TeacherLoadRow,
} from '@/types/curriculum';

// ---------------------------------------------------------------------------
// Small normalization helpers (unknown -> domain, exact contract shapes)
// ---------------------------------------------------------------------------

type Rec = Record<string, unknown>;

function asRecord(value: unknown): Rec {
  return value && typeof value === 'object' ? (value as Rec) : {};
}

/** Tolerate a `{ data: ... }` envelope if one is ever added upstream. */
function unwrap(value: unknown): unknown {
  const rec = asRecord(value);
  return 'data' in rec ? rec.data : value;
}

function asArray(value: unknown): Rec[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

function pickString(rec: Rec, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

function pickNumber(rec: Rec, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) {
      return Number(v);
    }
  }
  return fallback;
}

function pickNullableNumber(rec: Rec, key: string): number | null {
  const v = rec[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) {
    return Number(v);
  }
  return null;
}

function pickBool(rec: Rec, fallback: boolean, key: string): boolean {
  return typeof rec[key] === 'boolean' ? (rec[key] as boolean) : fallback;
}

// ---------------------------------------------------------------------------
// Curriculum
// ---------------------------------------------------------------------------

function normalizeCurriculumItem(raw: Rec): CurriculumItem | null {
  const subject = asRecord(raw.subject);
  const subjectId = pickString(raw, 'subjectId') ?? pickString(subject, 'id');
  if (!subjectId) return null;
  return {
    id: pickString(raw, 'id'),
    subjectId,
    subjectName: pickString(subject, 'name'),
    subjectNameAr: pickString(subject, 'nameAr') ?? null,
    subjectCode: pickString(subject, 'code') ?? null,
    weeklyPeriods: pickNumber(raw, 0, 'weeklyPeriods'),
    weight: pickNullableNumber(raw, 'weight'),
    maxScore: pickNullableNumber(raw, 'maxScore'),
    passMark: pickNullableNumber(raw, 'passMark'),
    countsInTotal: pickBool(raw, true, 'countsInTotal'),
    isElective: pickBool(raw, false, 'isElective'),
    displayOrder: pickNumber(raw, 0, 'displayOrder'),
  };
}

function normalizeCurriculum(
  payload: unknown,
  academicYearId: string,
  gradeLevelId: string,
): GradeCurriculum {
  const rec = asRecord(unwrap(payload));
  const gradeLevel = asRecord(rec.gradeLevel);
  const academicYear = asRecord(rec.academicYear);
  const items = asArray(rec.items)
    .map(normalizeCurriculumItem)
    .filter((item): item is CurriculumItem => item !== null);
  return {
    academicYearId: pickString(academicYear, 'id') ?? academicYearId,
    gradeLevelId: pickString(gradeLevel, 'id') ?? gradeLevelId,
    gradeLevelName: pickString(gradeLevel, 'name'),
    gradeLevelNameAr: pickString(gradeLevel, 'nameAr') ?? null,
    academicYearName: pickString(academicYear, 'name'),
    academicYearNameAr: pickString(academicYear, 'nameAr') ?? null,
    items,
    totalWeeklyPeriods: pickNumber(
      rec,
      items.reduce((sum, item) => sum + item.weeklyPeriods, 0),
      'totalWeeklyPeriods',
    ),
    countsInTotalWeeklyPeriods: pickNumber(
      rec,
      items
        .filter((item) => item.countsInTotal)
        .reduce((sum, item) => sum + item.weeklyPeriods, 0),
      'countsInTotalWeeklyPeriods',
    ),
    isNew: items.length === 0,
  };
}

export const curriculumApi = {
  async get(academicYearId: string, gradeLevelId: string): Promise<GradeCurriculum> {
    const res = await httpClient.get('/grade-level-curriculum', {
      params: { gradeLevelId, academicYearId },
    });
    return normalizeCurriculum(res.data, academicYearId, gradeLevelId);
  },

  /**
   * Save the whole grid in one bulk request (`removeMissing` so rows
   * deleted in the editor are deleted server-side). Clearing the
   * curriculum entirely cannot go through bulk (it requires >= 1
   * item), so an empty grid deletes the existing rows one by one;
   * a mid-way failure surfaces as an error and a retry deletes the rest.
   */
  async save(payload: SaveCurriculumPayload): Promise<SaveCurriculumResult> {
    const { academicYearId, gradeLevelId, items } = payload;
    if (items.length === 0) {
      const current = await curriculumApi.get(academicYearId, gradeLevelId);
      let removed = 0;
      for (const item of current.items) {
        if (!item.id) continue;
        await httpClient.delete(`/grade-level-curriculum/${item.id}`);
        removed += 1;
      }
      const cleared = await curriculumApi.get(academicYearId, gradeLevelId);
      return { ...cleared, created: 0, updated: 0, removed };
    }
    const res = await httpClient.post('/grade-level-curriculum/bulk', {
      gradeLevelId,
      academicYearId,
      items,
      removeMissing: true,
    });
    const rec = asRecord(unwrap(res.data));
    return {
      ...normalizeCurriculum(res.data, academicYearId, gradeLevelId),
      created: pickNumber(rec, 0, 'created'),
      updated: pickNumber(rec, 0, 'updated'),
      removed: pickNumber(rec, 0, 'removed'),
    };
  },

  /** Preview a copy: counts + conflicts, writes nothing. */
  async copyPreview(payload: CopyCurriculumPayload): Promise<CopyCurriculumPreview> {
    const res = await httpClient.post('/grade-level-curriculum/copy', {
      ...payload,
      mode: 'preview',
    });
    const rec = asRecord(unwrap(res.data));
    return {
      mode: 'preview',
      sourceCount: pickNumber(rec, 0, 'sourceCount'),
      wouldCreate: pickNumber(rec, 0, 'wouldCreate'),
      conflicts: normalizeCopyConflicts(rec.conflicts),
    };
  },

  /**
   * Apply a copy with `overwrite`: missing subjects are created and
   * existing target rows updated; target-only subjects are kept
   * (the backend never deletes on copy). The response carries no
   * curriculum rows, so the target is reloaded afterwards.
   */
  async copy(payload: CopyCurriculumPayload): Promise<CopyCurriculumResult> {
    const res = await httpClient.post('/grade-level-curriculum/copy', {
      ...payload,
      mode: 'overwrite',
    });
    const rec = asRecord(unwrap(res.data));
    const curriculum = await curriculumApi.get(
      payload.targetAcademicYearId,
      payload.targetGradeLevelId,
    );
    return {
      mode: 'overwrite',
      sourceCount: pickNumber(rec, 0, 'sourceCount'),
      created: asStringArray(rec.created),
      skipped: normalizeCopyConflicts(rec.skipped),
      overwritten: asStringArray(rec.overwritten),
      curriculum,
    };
  },
};

function normalizeCopyConflicts(value: unknown) {
  return asArray(value).flatMap((raw) => {
    const subjectId = pickString(raw, 'subjectId');
    if (!subjectId) return [];
    return [
      {
        subjectId,
        subjectName: pickString(raw, 'subjectName') ?? null,
        reason: pickString(raw, 'reason'),
      },
    ];
  });
}

// ---------------------------------------------------------------------------
// Assignment matrix
// ---------------------------------------------------------------------------

function normalizeMatrixSubject(raw: Rec): MatrixSubject | null {
  const subjectId = pickString(raw, 'subjectId');
  if (!subjectId) return null;
  return {
    curriculumId: pickString(raw, 'curriculumId'),
    subjectId,
    name: pickString(raw, 'name'),
    nameAr: pickString(raw, 'nameAr') ?? null,
    code: pickString(raw, 'code') ?? null,
    weeklyPeriods: pickNumber(raw, 0, 'weeklyPeriods'),
    countsInTotal: pickBool(raw, true, 'countsInTotal'),
    isElective: pickBool(raw, false, 'isElective'),
    displayOrder: pickNumber(raw, 0, 'displayOrder'),
  };
}

function normalizeMatrixTeacher(raw: Rec): MatrixTeacher | null {
  const teacherId = pickString(raw, 'id');
  if (!teacherId) return null;
  return {
    teacherId,
    name: pickString(raw, 'fullName') ?? '',
    nameAr: pickString(raw, 'nameAr') ?? null,
    qualifiedSubjectIds: asStringArray(raw.qualifiedSubjectIds),
    weeklyLoad: pickNumber(raw, 0, 'weeklyLoad'),
    assignmentCount: pickNumber(raw, 0, 'assignmentCount'),
    unknownPeriods: pickNumber(raw, 0, 'unknownPeriods'),
    overLimit: pickBool(raw, false, 'overLimit'),
  };
}

function normalizeWarning(raw: Rec): AssignmentWarning {
  return {
    code: pickString(raw, 'code') ?? 'warning',
    message: pickString(raw, 'message'),
    classId: pickString(raw, 'classId'),
    subjectId: pickString(raw, 'subjectId'),
    teacherId: pickString(raw, 'teacherId'),
    weeklyLoad:
      raw.weeklyLoad === undefined ? undefined : pickNumber(raw, 0, 'weeklyLoad'),
    maxWeeklyPeriods:
      raw.maxWeeklyPeriods === undefined
        ? undefined
        : pickNumber(raw, 0, 'maxWeeklyPeriods'),
  };
}

function normalizeMatrix(
  payload: unknown,
  academicYearId: string,
  gradeLevelId: string,
): AssignmentMatrix {
  const rec = asRecord(unwrap(payload));
  const gradeLevels = asArray(rec.gradeLevels);
  const grade =
    gradeLevels.find((raw) => pickString(raw, 'id') === gradeLevelId) ?? gradeLevels[0];
  const subjects = asArray(grade?.subjects)
    .map(normalizeMatrixSubject)
    .filter((s): s is MatrixSubject => s !== null);
  const classes = asArray(rec.classes).flatMap((raw) => {
    const id = pickString(raw, 'id');
    if (!id) return [];
    return [
      {
        id,
        name: pickString(raw, 'name') ?? '',
        nameAr: pickString(raw, 'nameAr') ?? null,
        gradeLevelId: pickString(raw, 'gradeLevelId') ?? gradeLevelId,
      },
    ];
  });
  const teachers = asArray(rec.teachers)
    .map(normalizeMatrixTeacher)
    .filter((t): t is MatrixTeacher => t !== null);
  const cells: MatrixAssignment[] = asArray(rec.cells).flatMap((raw) => {
    const classId = pickString(raw, 'classId');
    const subjectId = pickString(raw, 'subjectId');
    if (!classId || !subjectId) return [];
    return [
      {
        classId,
        subjectId,
        teacherId: pickString(raw, 'teacherId') ?? null,
        assignmentId: pickString(raw, 'assignmentId') ?? null,
        teacherName: pickString(raw, 'teacherName') ?? null,
        assistantTeacherIds: asStringArray(raw.assistantTeacherIds),
        weeklyPeriods: pickNullableNumber(raw, 'weeklyPeriods'),
        qualified: typeof raw.qualified === 'boolean' ? raw.qualified : null,
        inCurriculum: pickBool(raw, true, 'inCurriculum'),
        legacyUndated: pickBool(raw, false, 'legacyUndated'),
      },
    ];
  });
  return {
    academicYearId: pickString(rec, 'academicYearId') ?? academicYearId,
    termId: pickString(rec, 'termId') ?? null,
    gradeLevelId,
    maxWeeklyPeriods: pickNumber(rec, 0, 'maxWeeklyPeriods'),
    classes,
    subjects,
    teachers,
    assignments: cells.filter((cell) => cell.inCurriculum),
    extraAssignments: cells.filter((cell) => !cell.inCurriculum && cell.teacherId),
    warnings: asArray(rec.warnings).map(normalizeWarning),
  };
}

export const teachingAssignmentsApi = {
  /** Year-wide matrix for one grade (the screen has no term picker yet). */
  async getMatrix(academicYearId: string, gradeLevelId: string): Promise<AssignmentMatrix> {
    const res = await httpClient.get('/teaching-assignments/matrix', {
      params: { academicYearId, gradeLevelId },
    });
    return normalizeMatrix(res.data, academicYearId, gradeLevelId);
  },

  /**
   * Save the changed cells in one bulk request. Only class/subject/
   * teacher are sent, so per-cell weeklyPeriods and assistant teachers
   * already stored server-side are preserved. A null teacherId is
   * stripped by the http client and the backend treats the omitted
   * teacherId as "remove this assignment". Warnings never block.
   */
  async saveBulk(params: {
    academicYearId: string;
    cells: Array<{ classId: string; subjectId: string; teacherId: string | null }>;
  }): Promise<SaveAssignmentsResult> {
    const { academicYearId, cells } = params;
    const res = await httpClient.post('/teaching-assignments/bulk', {
      academicYearId,
      assignments: cells.map((cell) => ({
        classId: cell.classId,
        subjectId: cell.subjectId,
        teacherId: cell.teacherId,
      })),
    });
    const rec = asRecord(unwrap(res.data));
    return {
      saved: Array.isArray(rec.saved) ? rec.saved.length : 0,
      removed: Array.isArray(rec.removed) ? rec.removed.length : 0,
      warnings: asArray(rec.warnings).map(normalizeWarning),
      teacherLoads: asArray(rec.teacherLoads).flatMap((raw) => {
        const teacherId = pickString(raw, 'teacherId');
        if (!teacherId) return [];
        return [
          {
            teacherId,
            weeklyLoad: pickNumber(raw, 0, 'weeklyLoad'),
            assignmentCount: pickNumber(raw, 0, 'assignmentCount'),
            unknownPeriods: pickNumber(raw, 0, 'unknownPeriods'),
            overLimit: pickBool(raw, false, 'overLimit'),
          },
        ];
      }),
      maxWeeklyPeriods: pickNumber(rec, 0, 'maxWeeklyPeriods'),
    };
  },

  /**
   * Completeness for the grade's classes (one request per class, the
   * backend endpoint is per-class) plus the school-wide teacher
   * workload, which also carries the server's maxWeeklyPeriods.
   */
  async getCompleteness(
    academicYearId: string,
    classes: Array<{ id: string; name: string; nameAr?: string | null }>,
  ): Promise<CompletenessReport> {
    const [workloadRes, classRows] = await Promise.all([
      httpClient.get('/teaching-assignments/workload', {
        params: { academicYearId },
      }),
      Promise.all(
        classes.map(async (cls) => {
          const res = await httpClient.get(
            `/teaching-assignments/completeness/${cls.id}`,
            { params: { academicYearId } },
          );
          return normalizeCompletenessClass(res.data, cls);
        }),
      ),
    ]);
    const workload = asRecord(unwrap(workloadRes.data));
    const teacherLoads: TeacherLoadRow[] = asArray(workload.teachers).flatMap((raw) => {
      const teacherId = pickString(raw, 'teacherId');
      if (!teacherId) return [];
      return [
        {
          teacherId,
          name: pickString(raw, 'fullName'),
          nameAr: pickString(raw, 'nameAr') ?? null,
          assignedPeriods: pickNumber(raw, 0, 'weeklyLoad'),
          scheduledPeriods: pickNumber(raw, 0, 'scheduledPeriods'),
          assignmentCount: pickNumber(raw, 0, 'assignmentCount'),
          unknownPeriods: pickNumber(raw, 0, 'unknownPeriods'),
          overLimit: pickBool(raw, false, 'overLimit'),
        },
      ];
    });
    return {
      classes: classRows,
      teacherLoads,
      maxWeeklyPeriods: pickNumber(workload, 0, 'maxWeeklyPeriods'),
      overloadedTeacherIds: asStringArray(workload.overloadedTeacherIds),
    };
  },
};

function normalizeCompletenessClass(
  payload: unknown,
  fallbackClass: { id: string; name: string; nameAr?: string | null },
): CompletenessClassRow {
  const rec = asRecord(unwrap(payload));
  const cls = asRecord(rec.class);
  const totals = asRecord(rec.totals);
  const subjects = asArray(rec.subjects).flatMap((raw) => {
    const subjectId = pickString(raw, 'subjectId');
    if (!subjectId) return [];
    return [
      {
        subjectId,
        subjectName: pickString(raw, 'name'),
        subjectNameAr: pickString(raw, 'nameAr') ?? null,
        code: pickString(raw, 'code') ?? null,
        countsInTotal: pickBool(raw, true, 'countsInTotal'),
        isElective: pickBool(raw, false, 'isElective'),
        requiredPeriods: pickNumber(raw, 0, 'requiredPeriods'),
        assignedPeriods: pickNullableNumber(raw, 'assignedPeriods'),
        scheduledPeriods: pickNumber(raw, 0, 'scheduledPeriods'),
        missingPeriods: pickNumber(raw, 0, 'missingPeriods'),
        extraPeriods: pickNumber(raw, 0, 'extraPeriods'),
        teacherId: pickString(raw, 'teacherId') ?? null,
        teacherName: pickString(raw, 'teacherName') ?? null,
      },
    ];
  });
  return {
    classId: pickString(cls, 'id') ?? fallbackClass.id,
    className: pickString(cls, 'name') ?? fallbackClass.name,
    classNameAr: pickString(cls, 'nameAr') ?? fallbackClass.nameAr ?? null,
    gradeLevelId: pickString(cls, 'gradeLevelId'),
    hasCurriculum: pickBool(rec, subjects.length > 0, 'hasCurriculum'),
    isComplete: pickBool(rec, false, 'isComplete'),
    totals: {
      requiredPeriods: pickNumber(totals, 0, 'requiredPeriods'),
      scheduledPeriods: pickNumber(totals, 0, 'scheduledPeriods'),
      missingPeriods: pickNumber(totals, 0, 'missingPeriods'),
      extraPeriods: pickNumber(totals, 0, 'extraPeriods'),
    },
    subjects,
    extraSubjects: asArray(rec.extraSubjects).flatMap((raw) => {
      const subjectId = pickString(raw, 'subjectId');
      if (!subjectId) return [];
      return [
        {
          subjectId,
          subjectName: pickString(raw, 'name'),
          subjectNameAr: pickString(raw, 'nameAr') ?? null,
          code: pickString(raw, 'code') ?? null,
          scheduledPeriods: pickNumber(raw, 0, 'scheduledPeriods'),
        },
      ];
    }),
    unassignedSubjectIds: asStringArray(rec.unassignedSubjectIds),
  };
}
