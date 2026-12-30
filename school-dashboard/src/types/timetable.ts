/**
 * Timetable Module Types
 * Based on backend DTOs and Entities
 */

import { School, AcademicYear, Class, Subject, User } from './school';

export type DayOfWeek = 
  | 'Monday' 
  | 'Tuesday' 
  | 'Wednesday' 
  | 'Thursday' 
  | 'Friday' 
  | 'Saturday' 
  | 'Sunday';

export type TimetableStatus = 'active' | 'cancelled' | 'substituted' | 'rescheduled';

export interface TimetableEntity {
  id: string;
  schoolId: string;
  academicYearId?: string | null;
  classId: string;
  subjectId: string;
  teacherId?: string | null;
  termId?: string | null;
  dayOfWeek: string;
  startTime: string; // ISO String or HH:mm from backend
  endTime: string;   // ISO String or HH:mm from backend
  periodNumber?: number | null;
  location?: string | null;
  status?: TimetableStatus | null;
  originalTeacherId?: string | null;
  substitutionDate?: string | null;
  substitutionReason?: string | null;
  createdAt: string;
  updatedAt: string;

  // Flattened relation names for API response
  schoolName?: string;
  className?: string;
  subjectName?: string;
  teacherName?: string;
  academicYearName?: string;
  termName?: string;

  // Full relations (if included)
  school?: School;
  academicYear?: AcademicYear;
  class?: Class;
  subject?: Subject;
  teacher?: User;
}

export interface CreateTimetableDto {
  schoolId: string;
  academicYearId?: string;
  classId: string;
  subjectId: string;
  teacherId?: string;
  termId?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  periodNumber?: number;
  location?: string;
}

export interface UpdateTimetableDto extends Partial<CreateTimetableDto> {
  status?: TimetableStatus;
}

export interface QueryTimetablesDto {
  page?: number;
  limit?: number;
  schoolId?: string;
  academicYearId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  termId?: string;
  dayOfWeek?: string;
  status?: string;
  location?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedTimetablesResponse {
  data: TimetableEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface ConflictCheckDto {
  schoolId: string;
  academicYearId?: string;
  termId?: string;
  teacherId?: string;
  classId?: string;
  location?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  excludeId?: string;
}

export interface TimetableConflict {
  type: 'teacher' | 'class' | 'room';
  message: string;
  conflictingTimetable: {
    id: string;
    className?: string;
    subjectName?: string;
    teacherName?: string;
    location?: string;
    startTime?: string;
    endTime?: string;
  };
}

export interface ConflictCheckResponse {
  hasConflict: boolean;
  conflicts: TimetableConflict[];
}

export interface BulkCreateTimetableDto {
  schoolId: string;
  academicYearId?: string;
  entries: CreateTimetableDto[];
}

export interface BulkCreateResponse {
  created: number;
  failed: number;
  total: number;
  errors?: Array<{ index: number; message: string }>;
}

export interface FreeSlotResponse {
  startTime: string;
  endTime: string;
}

// ============================================================================
// DATED SUBSTITUTION OVERLAY (wave 0)
// A substitute covers ONE dated occurrence of a weekly lesson. The weekly
// lesson itself is never modified: it stays visible in every timetable and
// conflict check, with the substitute shown as a badge on top of it.
//
// Backend contract (verified in timetables.controller.ts / substitution DTOs):
//   GET  /timetables/:id/substitution-candidates?date=YYYY-MM-DD
//        -> { candidates: [{teacherId, fullName, nameAr, qualifiedForSubject,
//           weeklyPeriods, substitutionsOnDate}] } ranked, free teachers only.
//   POST /timetables/:id/substitutions
//        { substituteTeacherId, startDate, endDate?, reason? } -> 201 cover;
//        409 when the substitute is busy or a cover already overlaps.
//   POST /timetables/substitutions/:substitutionId/cancel { reason? }
//   GET  /timetables/substitutions?from&to&status=active
//        -> { from, to, substitutions: [{id, timetableId, substituteTeacherId,
//           substituteTeacherName, originalTeacherName, startDate, endDate,
//           status, reason}] }
// teacherId everywhere below is Users.id (same as TimetableEntity.teacherId).
// ============================================================================

export interface SubstituteCandidate {
  teacherId: string;
  teacherName: string;
  /** Teaches the lesson's subject (teacher-subjects / assignment). */
  subjectMatch?: boolean;
  /** Lessons the candidate already teaches on the absence date. */
  periodsThatDay?: number;
  /** Total weekly lessons, when the backend provides it. */
  weeklyLoad?: number;
  /** Optional human-readable ranking reasons from the backend. */
  reasons?: string[];
}

export interface DatedSubstitution {
  id: string;
  /** The weekly lesson this cover sits on top of. */
  timetableId: string;
  substituteTeacherId: string;
  substituteTeacherName?: string;
  originalTeacherId?: string | null;
  originalTeacherName?: string;
  /** YYYY-MM-DD of the covered occurrence. */
  date: string;
  reason?: string | null;
  status?: string;
  className?: string;
  subjectName?: string;
}

export interface CreateSubstitutionDto {
  substituteTeacherId: string;
  date: string;
  reason?: string;
}

export interface CloneTimetableDto {
  schoolId: string;
  sourceAcademicYearId: string;
  targetAcademicYearId: string;
}

export interface CloneTimetableResponse {
  message: string;
  cloned: number;
  sourceAcademicYearId: string;
  targetAcademicYearId: string;
}

/** «حصتي الآن» — the signed-in teacher's lesson context for a date. */
export interface MyLesson {
  id: string;
  classId: string | null;
  subjectId: string | null;
  className: string | null;
  classNameAr: string | null;
  subjectName: string | null;
  subjectNameAr: string | null;
  periodNumber: number | null;
  /** HH:mm */
  startTime: string;
  /** HH:mm */
  endTime: string;
  isSubstitution: boolean;
}

export interface MyLessonContext {
  date: string;
  dayOfWeek: string;
  lesson: MyLesson | null;
  relation: 'current' | 'next' | 'previous' | null;
  lessonsToday: MyLesson[];
}
