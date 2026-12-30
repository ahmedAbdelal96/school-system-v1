/**
 * Grade curriculum + teaching-assignment matrix types (Phase 1).
 *
 * Actual backend contract (nestjs-school-api-v1, module
 * `academics/curriculum`; verified against the controllers/services):
 *
 *   GET  /grade-level-curriculum?gradeLevelId&academicYearId
 *        -> { gradeLevel: {id,name,nameAr,code,displayOrder},
 *             academicYear: {id,name,nameAr,status},
 *             items: [{ id, subjectId,
 *                       subject: {id,name,nameAr,code},
 *                       weeklyPeriods, weight|null, maxScore|null,
 *                       passMark|null, countsInTotal, isElective,
 *                       displayOrder }],
 *             totalWeeklyPeriods, countsInTotalWeeklyPeriods }
 *           An empty curriculum is `items: []`, never 404. A 404 means
 *           the grade/year is not in this school.
 *   POST /grade-level-curriculum/bulk
 *        { gradeLevelId, academicYearId,
 *          items: [{ subjectId, weeklyPeriods, weight?, maxScore?,
 *                    passMark?, countsInTotal?, isElective?,
 *                    displayOrder? }] (1..200 rows),
 *          removeMissing? }
 *        -> { created, updated, removed, ...GET response }
 *           Omitted/null weight|maxScore|passMark are stored as null.
 *   POST /grade-level-curriculum/copy
 *        { sourceGradeLevelId, sourceAcademicYearId,
 *          targetGradeLevelId, targetAcademicYearId,
 *          mode: 'preview' | 'skip' | 'overwrite' }
 *        -> { mode, sourceCount, wouldCreate,
 *             conflicts: [{subjectId, subjectName, reason}],
 *             created: subjectId[], skipped: conflicts,
 *             overwritten: subjectId[] }
 *           Copy never deletes target-only subjects.
 *   DELETE /grade-level-curriculum/:id -> { id, deleted: true }
 *           (used by the client to clear a curriculum entirely,
 *           because bulk requires at least one item)
 *
 *   GET  /teaching-assignments/matrix?academicYearId&termId?&gradeLevelId?
 *        -> { academicYearId, termId|null, maxWeeklyPeriods,
 *             gradeLevels: [{ id, name, nameAr, displayOrder,
 *               subjects: [{ curriculumId, subjectId, name, nameAr, code,
 *                            weeklyPeriods, countsInTotal, isElective,
 *                            displayOrder }] }],
 *             classes: [{ id, name, nameAr, gradeLevelId }],
 *             cells: [{ classId, subjectId, assignmentId|null,
 *                       teacherId|null, teacherName|null,
 *                       assistantTeacherIds, weeklyPeriods|null,
 *                       qualified|null, inCurriculum, legacyUndated }],
 *             teachers: [{ id, fullName, nameAr, qualifiedSubjectIds,
 *                          weeklyLoad, assignmentCount, unknownPeriods,
 *                          overLimit }],
 *             warnings: AssignmentWarning[] }
 *           Cells include assignments whose subject is NOT in the class
 *           grade curriculum (`inCurriculum: false`); those have no
 *           column in the grade grid. Effective assignment priority:
 *           term row > year-wide row > legacy undated row.
 *   POST /teaching-assignments/bulk
 *        { academicYearId, termId?,
 *          assignments: [{ classId, subjectId, teacherId|null,
 *                          weeklyPeriods?, assistantTeacherIds? }] }
 *        -> { academicYearId, termId, maxWeeklyPeriods,
 *             saved: [{assignmentId,classId,subjectId,teacherId,
 *                      weeklyPeriods}],
 *             removed: [{classId,subjectId}],
 *             warnings: AssignmentWarning[],
 *             teacherLoads: [{teacherId,weeklyLoad,assignmentCount,
 *                             unknownPeriods,overLimit}] }
 *           teacherId null/omitted removes the assignment in this
 *           year/term scope. Omitted weeklyPeriods keeps the existing
 *           value (or defaults from the curriculum); omitted
 *           assistantTeacherIds keeps existing assistants. Warnings
 *           never block the save.
 *   GET  /teaching-assignments/workload?academicYearId&termId?
 *        -> { academicYearId, termId, maxWeeklyPeriods,
 *             teachers: [{ teacherId, fullName, nameAr, weeklyLoad,
 *                          assignmentCount, unknownPeriods,
 *                          scheduledPeriods, overLimit }],
 *             overloadedTeacherIds }
 *   GET  /teaching-assignments/completeness/:classId?academicYearId&termId?
 *        -> { class: {id,name,nameAr,gradeLevelId}, academicYearId,
 *             termId,
 *             subjects: [{ subjectId, name, nameAr, code, countsInTotal,
 *                          isElective, requiredPeriods,
 *                          assignedPeriods|null, scheduledPeriods,
 *                          missingPeriods, extraPeriods,
 *                          teacherId|null, teacherName|null }],
 *             extraSubjects: [{subjectId,name,nameAr,code,
 *                              scheduledPeriods}],
 *             unassignedSubjectIds,
 *             totals: {requiredPeriods,scheduledPeriods,missingPeriods,
 *                      extraPeriods},
 *             isComplete, hasCurriculum }
 *           Totals cover curriculum subjects only; extraSubjects are
 *           scheduled subjects outside the curriculum.
 *
 * `maxWeeklyPeriods` is the school setting
 * (`schoolSettings.maxTeacherWeeklyPeriods`, backend default 24) and
 * always comes from the server responses — the client keeps no cap
 * constant of its own.
 *
 * teacherId is Users.id everywhere (same as class-subjects / timetables).
 * The screens work year-wide (no termId): term-scoped rows are not
 * editable from this UI yet.
 */

// ============================================================================
// CURRICULUM
// ============================================================================

export interface CurriculumItem {
  /** Server row id when the item already exists. */
  id?: string;
  subjectId: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  subjectCode?: string | null;
  /** حصص أسبوعية (0..60) */
  weeklyPeriods: number;
  /** وزن/معامل المادة، أو null إذا لم يُضبط */
  weight: number | null;
  /** الدرجة العظمى، أو null إذا لم تُضبط */
  maxScore: number | null;
  /** حد النجاح، أو null إذا لم يُضبط */
  passMark: number | null;
  /** داخل المجموع (true) أم خارجه (false) */
  countsInTotal: boolean;
  /** مادة اختيارية */
  isElective: boolean;
  displayOrder: number;
}

export interface GradeCurriculum {
  academicYearId: string;
  gradeLevelId: string;
  gradeLevelName?: string;
  gradeLevelNameAr?: string | null;
  academicYearName?: string;
  academicYearNameAr?: string | null;
  items: CurriculumItem[];
  totalWeeklyPeriods: number;
  countsInTotalWeeklyPeriods: number;
  /** True when the server has no curriculum rows yet for this grade/year. */
  isNew: boolean;
}

export interface SaveCurriculumPayload {
  academicYearId: string;
  gradeLevelId: string;
  items: Array<{
    subjectId: string;
    weeklyPeriods: number;
    weight: number | null;
    maxScore: number | null;
    passMark: number | null;
    countsInTotal: boolean;
    isElective: boolean;
    displayOrder: number;
  }>;
}

export interface SaveCurriculumResult extends GradeCurriculum {
  created: number;
  updated: number;
  removed: number;
}

export interface CopyCurriculumPayload {
  sourceGradeLevelId: string;
  sourceAcademicYearId: string;
  targetGradeLevelId: string;
  targetAcademicYearId: string;
}

export interface CopyCurriculumConflict {
  subjectId: string;
  subjectName?: string | null;
  reason?: string;
}

export interface CopyCurriculumPreview {
  mode: 'preview';
  sourceCount: number;
  wouldCreate: number;
  conflicts: CopyCurriculumConflict[];
}

export interface CopyCurriculumResult {
  mode: 'skip' | 'overwrite';
  sourceCount: number;
  created: string[];
  skipped: CopyCurriculumConflict[];
  overwritten: string[];
  /** Target curriculum reloaded after the copy. */
  curriculum: GradeCurriculum;
}

// ============================================================================
// ASSIGNMENT MATRIX
// ============================================================================

export interface MatrixClass {
  id: string;
  name: string;
  nameAr?: string | null;
  gradeLevelId: string;
}

export interface MatrixSubject {
  curriculumId?: string;
  subjectId: string;
  name?: string;
  nameAr?: string | null;
  code?: string | null;
  weeklyPeriods: number;
  countsInTotal?: boolean;
  isElective?: boolean;
  displayOrder?: number;
}

export interface MatrixTeacher {
  /** Users.id */
  teacherId: string;
  name: string;
  nameAr?: string | null;
  qualifiedSubjectIds: string[];
  /** Total weekly assigned periods, all grades, this year (server). */
  weeklyLoad: number;
  assignmentCount: number;
  /** Assignments whose periods could not be determined server-side. */
  unknownPeriods: number;
  overLimit: boolean;
}

export interface MatrixAssignment {
  classId: string;
  subjectId: string;
  teacherId: string | null;
  assignmentId: string | null;
  teacherName?: string | null;
  assistantTeacherIds: string[];
  /** Cell periods: assignment value, else curriculum value, else null. */
  weeklyPeriods: number | null;
  /** null when unassigned. */
  qualified: boolean | null;
  inCurriculum: boolean;
  /** Effective row is a legacy undated assignment (pre year-scoping). */
  legacyUndated: boolean;
}

export type AssignmentWarningCode =
  | 'UNQUALIFIED_TEACHER'
  | 'TEACHER_OVERLOAD'
  | 'SUBJECT_NOT_IN_CURRICULUM'
  | 'MISSING_ASSIGNMENT';

export interface AssignmentWarning {
  code: AssignmentWarningCode | string;
  /** Human-readable Arabic message authored by the backend. */
  message?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  weeklyLoad?: number;
  maxWeeklyPeriods?: number;
}

export interface AssignmentMatrix {
  academicYearId: string;
  termId: string | null;
  gradeLevelId: string;
  /** School weekly-load warning threshold, from the server. */
  maxWeeklyPeriods: number;
  classes: MatrixClass[];
  subjects: MatrixSubject[];
  teachers: MatrixTeacher[];
  /** Cells for curriculum subjects (the editable grid). */
  assignments: MatrixAssignment[];
  /** Assigned cells whose subject is outside the grade curriculum. */
  extraAssignments: MatrixAssignment[];
  warnings: AssignmentWarning[];
}

export interface TeacherLoad {
  teacherId: string;
  weeklyLoad: number;
  assignmentCount: number;
  unknownPeriods: number;
  overLimit: boolean;
}

export interface SaveAssignmentsResult {
  saved: number;
  removed: number;
  warnings: AssignmentWarning[];
  teacherLoads: TeacherLoad[];
  maxWeeklyPeriods: number;
}

// ============================================================================
// COMPLETENESS + TEACHER LOAD
// ============================================================================

export interface CompletenessSubjectRow {
  subjectId: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  code?: string | null;
  countsInTotal?: boolean;
  isElective?: boolean;
  requiredPeriods: number;
  /** Periods on the teaching assignment, null when unassigned. */
  assignedPeriods: number | null;
  scheduledPeriods: number;
  missingPeriods: number;
  extraPeriods: number;
  teacherId: string | null;
  teacherName?: string | null;
}

export interface CompletenessExtraSubject {
  subjectId: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  code?: string | null;
  scheduledPeriods: number;
}

export interface CompletenessClassRow {
  classId: string;
  className?: string;
  classNameAr?: string | null;
  gradeLevelId?: string;
  hasCurriculum: boolean;
  isComplete: boolean;
  totals: {
    requiredPeriods: number;
    scheduledPeriods: number;
    missingPeriods: number;
    extraPeriods: number;
  };
  subjects: CompletenessSubjectRow[];
  extraSubjects: CompletenessExtraSubject[];
  unassignedSubjectIds: string[];
}

export interface TeacherLoadRow {
  teacherId: string;
  name?: string;
  nameAr?: string | null;
  /** Periods assigned through teaching assignments (server workload). */
  assignedPeriods: number;
  /** Periods actually placed on the weekly timetable. */
  scheduledPeriods: number;
  assignmentCount: number;
  unknownPeriods: number;
  overLimit: boolean;
}

export interface CompletenessReport {
  classes: CompletenessClassRow[];
  teacherLoads: TeacherLoadRow[];
  /** School weekly-load warning threshold, from the workload response. */
  maxWeeklyPeriods: number;
  overloadedTeacherIds: string[];
}
