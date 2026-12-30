/**
 * Grid timetable editor types (Phase 2 — محرر الجدول الشبكي).
 *
 * Backend contract (timetable-editor.controller.ts; the client in
 * `@/lib/api/timetable-editor` normalizes these shapes):
 *
 *   GET/POST/PATCH/DELETE /timetables/day-structures[/:id][/copy]
 *     fields: name, stageId? (GradeLevels.stage enum value, see
 *             STAGE_VALUES), workingDays[],
 *             periods[{order,startTime,endTime,label,isBreak}]
 *   GET/POST/PATCH/DELETE /timetables/rooms[/:id]
 *     fields: name, nameAr?, capacity?
 *   GET  /timetables/options?q=&academicYearId=
 *        -> combobox lists {sections,teachers,subjects,rooms,
 *           dayStructures,academicYears,terms} of {id,label,sublabel}
 *   GET  /timetables/editor/:sectionId?academicYearId=&termId=
 *        -> { options, teacherLoads, occupiedSlots, section,
 *             dayStructure, dayStructures, rooms, assignments,
 *             draft, approved, published, completeness{rows,totals} }
 *   POST /timetables/editor/:sectionId/draft
 *        { academicYearId, termId, dayStructureId, copyFromVersionId? }
 *   PUT  /timetables/versions/:id/entries   (draft versions only)
 *        { entries: [{ dayOfWeek, periodOrder, teachingAssignmentId, roomId? }] }
 *   POST /timetables/versions/:id/generate|approve|publish
 *   GET  /timetables/versions?sectionId=    (entries included)
 *   GET  /timetables/views/section|teacher|room/:id
 *        -> { entries, dayStructure|dayStructures, exportData{title,
 *             rows, csv, grid, print} }
 *
 * Lifecycle: draft (editable) -> approved (locked) -> published.
 * Editing an approved version copies it into a new draft
 * (copyFromVersionId), saves there and re-approves, so what is
 * published is always exactly what was approved. The backend keeps
 * at most one approved version per section/year/term scope.
 *
 * Adaptations to project patterns:
 * - "section" in the contract is the project's Class entity
 *   (`/classes`, شعبة); sectionId === classId.
 * - dayOfWeek values are the project's English day names
 *   ('Sunday'..'Saturday'), same as the legacy timetable module.
 * - Assignments carry subject/teacher display names and required
 *   weekly periods; a curriculum subject with no teaching assignment
 *   arrives with a null id (surfaced as unassigned, never placeable),
 *   and requiredPeriods is null when configured nowhere.
 */

export type DayOfWeekName =
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

/** Week order used across Egypt/Gulf schools (Sunday first). */
export const WEEK_DAYS: DayOfWeekName[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * Stage values the backend accepts for `stageId` — the Prisma
 * StageType enum (GradeLevels.stage). There is no stage entity;
 * labels live in messages `timetables.stages.*`.
 */
export const STAGE_VALUES = [
  'Primary',
  'Secondary',
  'Tertiary',
  'PrePrimary',
  'Kindergarten',
  'MiddleSchool',
  'HighSchool',
  'Other',
] as const;
export type StageValue = (typeof STAGE_VALUES)[number];

export interface DayStructurePeriod {
  order: number;
  /** HH:mm */
  startTime: string;
  /** HH:mm */
  endTime: string;
  label?: string | null;
  isBreak: boolean;
}

export interface DayStructure {
  id: string;
  name: string;
  nameAr?: string | null;
  /** StageType enum value, or null for a whole-school structure. */
  stageId?: string | null;
  workingDays: DayOfWeekName[];
  periods: DayStructurePeriod[];
  isDefault?: boolean;
  /** Present on update responses: draft cells outside the new shape. */
  draftEntriesOutsideStructure?: number;
}

export interface DayStructurePayload {
  name: string;
  /** StageType enum value; null clears it back to whole-school. */
  stageId?: string | null;
  workingDays: DayOfWeekName[];
  periods: DayStructurePeriod[];
}

/** One teaching assignment the admin can place on the grid. */
export interface EditorAssignment {
  /** teachingAssignmentId sent back in entries. */
  id: string;
  subjectId?: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  subjectCode?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  teacherNameAr?: string | null;
  /** Required weekly periods; null = configured nowhere. */
  requiredPeriods: number | null;
}

/** Curriculum subject with no teaching assignment yet (not placeable). */
export interface UnassignedSubject {
  subjectId?: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  requiredPeriods: number | null;
}

export interface EditorEntry {
  dayOfWeek: DayOfWeekName;
  periodOrder: number;
  teachingAssignmentId: string;
  roomId?: string | null;
  roomName?: string | null;
  // Display names denormalized by the backend.
  subjectName?: string;
  subjectNameAr?: string | null;
  teacherName?: string | null;
  teacherNameAr?: string | null;
  sectionName?: string | null;
}

export type TimetableVersionStatus =
  | 'draft'
  | 'approved'
  | 'published'
  | 'archived'
  | string;

/** One backend conflict/warning line (Arabic message, ready to show). */
export interface GridConflictNotice {
  type: string;
  severity: 'error' | 'warning' | string;
  message: string;
}

export interface SkippedEntryNotice {
  dayOfWeek?: string;
  periodOrder?: number;
  subjectName?: string;
  reason: string;
}

export interface UnscheduledNotice {
  subjectName?: string;
  missingPeriods?: number;
  reason: string;
}

export interface TimetableVersion {
  id: string;
  sectionId?: string;
  academicYearId?: string;
  termId?: string | null;
  dayStructureId?: string;
  versionNumber?: number;
  status: TimetableVersionStatus;
  entries: EditorEntry[];
  entryCount?: number;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string | null;
  // Action-result extras the backend attaches to version responses.
  warnings?: GridConflictNotice[];
  conflicts?: GridConflictNotice[];
  skippedEntries?: SkippedEntryNotice[];
  unscheduled?: UnscheduledNotice[];
  generatedEntries?: number;
  copiedEntries?: number;
}

export type CompletenessStatus =
  | 'complete'
  | 'missing'
  | 'extra'
  | 'unknown-required'
  | 'unassigned'
  | string;

export interface CompletenessRow {
  teachingAssignmentId?: string | null;
  subjectId?: string;
  subjectName?: string;
  subjectNameAr?: string | null;
  teacherName?: string | null;
  /** null = required periods configured nowhere. */
  requiredPeriods: number | null;
  scheduledPeriods: number;
  missingPeriods: number | null;
  extraPeriods: number | null;
  status?: CompletenessStatus;
}

export interface CompletenessTotals {
  requiredPeriods: number;
  scheduledPeriods: number;
  missingPeriods: number;
  extraPeriods: number;
  unknownRequiredCount: number;
  unassignedCount: number;
}

export interface EditorRoom {
  id: string;
  name: string;
  nameAr?: string | null;
  capacity?: number | null;
}

/**
 * A slot where a teacher (or room) is already busy in ANOTHER
 * section, for the instant pre-save conflict check. `source`
 * 'substitution' is a dated cover: the backend treats it as a
 * warning on save, never a hard block, and so does the editor.
 */
export interface OccupiedSlot {
  dayOfWeek: DayOfWeekName;
  periodOrder?: number;
  startTime?: string;
  endTime?: string;
  teacherId?: string | null;
  teacherName?: string | null;
  roomId?: string | null;
  roomName?: string | null;
  sectionId?: string;
  sectionName?: string | null;
  subjectName?: string | null;
  source?: 'published' | 'legacy' | 'substitution' | string;
  date?: string | null;
}

/** Server-computed weekly load of one teacher in this editor scope. */
export interface TeacherLoad {
  teacherId: string;
  teacherName?: string | null;
  scheduledInThisSection: number;
  scheduledElsewhere: number;
  weeklyLoad: number;
  maxWeeklyPeriods: number;
  overLimit: boolean;
}

/** One combobox option from GET /timetables/options. */
export interface PickerOption {
  id: string;
  label: string;
  sublabel?: string | null;
  stageId?: string | null;
}

export interface TimetableOptions {
  sections: PickerOption[];
  teachers: PickerOption[];
  subjects: PickerOption[];
  rooms: PickerOption[];
  dayStructures: PickerOption[];
  academicYears: PickerOption[];
  terms: PickerOption[];
}

export interface TimetableEditorData {
  sectionId: string;
  dayStructure: DayStructure | null;
  assignments: EditorAssignment[];
  unassignedSubjects: UnassignedSubject[];
  draft: TimetableVersion | null;
  approved: TimetableVersion | null;
  published: TimetableVersion | null;
  completeness: CompletenessRow[];
  completenessTotals: CompletenessTotals | null;
  rooms: EditorRoom[];
  occupiedSlots: OccupiedSlot[];
  teacherLoads: TeacherLoad[];
  options: TimetableOptions | null;
}

/** Read-only weekly view (section / teacher / room). */
export interface TimetableViewData {
  title?: string;
  dayStructure: DayStructure | null;
  entries: EditorEntry[];
  version?: TimetableVersion | null;
  weeklyPeriods?: number;
}
