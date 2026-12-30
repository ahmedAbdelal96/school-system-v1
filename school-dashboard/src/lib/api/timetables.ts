/**
 * Timetables API Client
 *
 * Contracts verified against nestjs-school-api-v1
 * src/modules/academics/timetables/timetables.controller.ts (wave 0):
 * - Weekly views:  GET /timetables/class/:classId/week,
 *                  GET /timetables/teacher/:teacherId/week,
 *                  GET /timetables/room/:location,
 *                  GET /timetables/school/full   (school from auth context)
 * - Conflicts:     POST /timetables/check-conflicts
 * - Bulk:          POST /timetables/bulk (max 100 entries)
 * - Clone year:    POST /timetables/clone {schoolId, sourceAcademicYearId,
 *                  targetAcademicYearId} -> {cloned, ...}
 * - Free slots:    GET /timetables/free-slots/teacher/:teacherId?dayOfWeek=
 *                  GET /timetables/free-slots/room?location=&dayOfWeek=
 *
 * Dated substitution overlay (expected contract, matched at merge — see
 * src/types/timetable.ts): candidates / create / cancel / list. The weekly
 * lesson is never mutated by a substitute.
 */

import httpClient from './http-client';
import { teachersApi } from './teachers';
import { teacherSubjectsApi } from './teacher-subjects';
import { fetchAllPages } from './fetch-all-pages';
import type {
  TimetableEntity,
  CreateTimetableDto,
  UpdateTimetableDto,
  QueryTimetablesDto,
  PaginatedTimetablesResponse,
  ConflictCheckDto,
  ConflictCheckResponse,
  BulkCreateTimetableDto,
  BulkCreateResponse,
  FreeSlotResponse,
  SubstituteCandidate,
  DatedSubstitution,
  CreateSubstitutionDto,
  CloneTimetableDto,
  CloneTimetableResponse,
  MyLessonContext,
} from '@/types/timetable';

const BASE_URL = '/timetables';

function asArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const data = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}

function timeToMinutes(value: string): number {
  const hhmm = value.includes('T') ? value.slice(11, 16) : value.slice(0, 5);
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Normalize one substitution row. Accepts the dated-overlay shape and, until
 * the backend overlay lands, the legacy shape where GET /substitutions
 * returned mutated weekly lessons (id = lesson id, substitutionDate set,
 * teacherName = the substitute). Legacy rows are display/cancel only; new
 * covers are never created through the legacy mutating endpoint.
 */
function normalizeSubstitution(row: any): DatedSubstitution | null {
  if (!row) return null;
  if (row.timetableId) {
    return {
      id: row.id,
      timetableId: row.timetableId,
      substituteTeacherId: row.substituteTeacherId ?? row.teacherId ?? '',
      substituteTeacherName: row.substituteTeacherName ?? row.teacherName,
      originalTeacherId: row.originalTeacherId ?? null,
      originalTeacherName: row.originalTeacherName,
      date: String(row.startDate ?? row.date ?? row.substitutionDate ?? '').slice(0, 10),
      reason: row.reason ?? row.substitutionReason ?? null,
      status: row.status,
      className: row.className,
      subjectName: row.subjectName,
    };
  }
  if (row.substitutionDate) {
    return {
      id: row.id,
      timetableId: row.id,
      substituteTeacherId: row.teacherId ?? '',
      substituteTeacherName: row.teacherName,
      originalTeacherId: row.originalTeacherId ?? null,
      date: String(row.substitutionDate).slice(0, 10),
      reason: row.substitutionReason ?? null,
      status: row.status,
      className: row.className,
      subjectName: row.subjectName,
    };
  }
  return null;
}

export const timetablesApi = {
  // CRUD
  getAll: (params?: QueryTimetablesDto) =>
    httpClient.get<PaginatedTimetablesResponse>(BASE_URL, { params }),

  getById: (id: string) =>
    httpClient.get<TimetableEntity>(`${BASE_URL}/${id}`),

  create: (data: CreateTimetableDto) =>
    httpClient.post<TimetableEntity>(BASE_URL, data),

  update: (id: string, data: UpdateTimetableDto) =>
    httpClient.patch<TimetableEntity>(`${BASE_URL}/${id}`, data),

  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // Weekly Views
  getClassWeekly: (classId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/class/${classId}/week`, {
      params: { academicYearId, termId },
    }),

  getTeacherWeekly: (teacherId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/teacher/${teacherId}/week`, {
      params: { academicYearId, termId },
    }),

  getRoomWeekly: (location: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/room/${encodeURIComponent(location)}`, {
      params: { academicYearId, termId },
    }),

  getFullSchool: (academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/school/full`, {
      params: { academicYearId, termId },
    }),

  // Conflict Check
  checkConflicts: (data: ConflictCheckDto) =>
    httpClient.post<ConflictCheckResponse>(`${BASE_URL}/check-conflicts`, data),

  // Bulk
  bulkCreate: (data: BulkCreateTimetableDto) =>
    httpClient.post<BulkCreateResponse>(`${BASE_URL}/bulk`, data),

  // Clone a whole year's timetable into another year
  clone: (data: CloneTimetableDto) =>
    httpClient.post<CloneTimetableResponse>(`${BASE_URL}/clone`, data),

  // Free Slots
  getTeacherFreeSlots: (teacherId: string, dayOfWeek: string, academicYearId?: string) =>
    httpClient.get<FreeSlotResponse[]>(`${BASE_URL}/free-slots/teacher/${teacherId}`, {
      params: { dayOfWeek, academicYearId },
    }),

  getRoomFreeSlots: (location: string, dayOfWeek: string, academicYearId?: string) =>
    httpClient.get<FreeSlotResponse[]>(`${BASE_URL}/free-slots/room`, {
      params: { location, dayOfWeek, academicYearId },
    }),

  // ------------------------------------------------------------------------
  // Dated substitution overlay
  // ------------------------------------------------------------------------

  /**
   * Ranked teachers free to cover this lesson on `date`.
   * Primary: GET /timetables/:id/substitute-candidates?date= (backend overlay).
   * Until that endpoint is merged (404), compose the same ranking from real
   * existing endpoints: teacher list + full-school timetable (who is busy /
   * load that day) + teacher-subjects (same-subject match). No invented data.
   * The fallback cannot see other dated covers; the backend endpoint can.
   */
  getSubstituteCandidates: async (
    lesson: TimetableEntity,
    date: string,
  ): Promise<SubstituteCandidate[]> => {
    try {
      const res = await httpClient.get(
        `${BASE_URL}/${lesson.id}/substitution-candidates`,
        { params: { date } },
      );
      const rows = asArray<any>(res.data?.candidates ?? res.data);
      return rows.map((row) => ({
        teacherId: row.teacherId,
        teacherName: row.nameAr || row.fullName || row.teacherName || '',
        subjectMatch: row.qualifiedForSubject ?? row.subjectMatch,
        weeklyLoad: row.weeklyPeriods ?? row.weeklyLoad,
        periodsThatDay: row.periodsThatDay,
        reasons: row.reasons,
      }));
    } catch (error: any) {
      if (error?.response?.status !== 404) throw error;
    }

    const [allTeachers, schoolRes, allSubjectTeachers] = await Promise.all([
      fetchAllPages((page, limit) => teachersApi.getAll({ page, limit } as any)),
      timetablesApi.getFullSchool(
        lesson.academicYearId ?? undefined,
        lesson.termId ?? undefined,
      ),
      fetchAllPages((page, limit) =>
        teacherSubjectsApi.getAll({
          subjectId: lesson.subjectId,
          isActive: true,
          page,
          limit,
        } as any),
      ).catch(() => [] as any[]),
    ]);

    const start = timeToMinutes(lesson.startTime);
    const end = timeToMinutes(lesson.endTime);
    const busy = new Set<string>();
    const loadThatDay = new Map<string, number>();
    for (const entry of asArray<TimetableEntity>(schoolRes.data)) {
      if (!entry.teacherId || entry.dayOfWeek !== lesson.dayOfWeek) continue;
      loadThatDay.set(entry.teacherId, (loadThatDay.get(entry.teacherId) ?? 0) + 1);
      const overlaps =
        timeToMinutes(entry.startTime) < end && start < timeToMinutes(entry.endTime);
      if (overlaps) busy.add(entry.teacherId);
    }

    const subjectTeachers = new Set<string>();
    for (const row of asArray<any>(allSubjectTeachers)) {
      if (row.teacherId) subjectTeachers.add(row.teacherId);
      if (row.users?.id) subjectTeachers.add(row.users.id);
    }

    const candidates: SubstituteCandidate[] = [];
    for (const teacher of asArray<any>(allTeachers)) {
      const teacherId = teacher.userId ?? teacher.users?.id;
      if (!teacherId || teacherId === lesson.teacherId || busy.has(teacherId)) continue;
      candidates.push({
        teacherId,
        teacherName:
          teacher.users?.nameAr || teacher.users?.fullName || teacher.fullName || '',
        subjectMatch: subjectTeachers.has(teacherId),
        periodsThatDay: loadThatDay.get(teacherId) ?? 0,
      });
    }
    candidates.sort(
      (a, b) =>
        Number(b.subjectMatch ?? false) - Number(a.subjectMatch ?? false) ||
        (a.periodsThatDay ?? 0) - (b.periodsThatDay ?? 0) ||
        a.teacherName.localeCompare(b.teacherName),
    );
    return candidates;
  },

  /** Create a dated cover on top of the weekly lesson (lesson untouched). */
  createSubstitution: async (
    lessonId: string,
    data: CreateSubstitutionDto,
  ): Promise<DatedSubstitution> => {
    const res = await httpClient.post(`${BASE_URL}/${lessonId}/substitutions`, {
      substituteTeacherId: data.substituteTeacherId,
      startDate: data.date,
      reason: data.reason,
    });
    const normalized = normalizeSubstitution(res.data?.data ?? res.data);
    return (
      normalized ?? {
        id: '',
        timetableId: lessonId,
        substituteTeacherId: data.substituteTeacherId,
        date: data.date,
        reason: data.reason ?? null,
      }
    );
  },

  /**
   * Cancel a dated cover. Legacy rows (id === lesson id, from the old
   * mutating substitution) cancel through revert-substitution so a cover
   * created before the overlay can still be undone from the screen.
   */
  cancelSubstitution: (substitution: DatedSubstitution) =>
    substitution.id === substitution.timetableId
      ? httpClient.post(`${BASE_URL}/${substitution.timetableId}/revert-substitution`, {
          date: substitution.date,
        })
      : httpClient.post(`${BASE_URL}/substitutions/${substitution.id}/cancel`, {}),

  /** «حصتي الآن»: my lesson now/next/previous today, incl. dated covers. */
  getMyCurrentLesson: async (date: string, time: string): Promise<MyLessonContext> => {
    const res = await httpClient.get<MyLessonContext>(`${BASE_URL}/me/current-lesson`, {
      params: { date, time },
    });
    return res.data;
  },

  /** Dated covers for the school in a date range (for cell badges). */
  getSubstitutions: async (from: string, to: string): Promise<DatedSubstitution[]> => {
    const res = await httpClient.get(`${BASE_URL}/substitutions`, {
      params: { from, to, status: 'active' },
    });
    return asArray<any>(res.data?.substitutions ?? res.data)
      .map(normalizeSubstitution)
      .filter((row): row is DatedSubstitution => row !== null && !!row.date);
  },

  // Management
  clearClassTimetable: (classId: string) =>
    httpClient.delete(`${BASE_URL}/class/${classId}/clear`),
};
