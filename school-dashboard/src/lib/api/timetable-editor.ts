/**
 * Client for the grid timetable editor (Phase 2).
 * Contract documented in `@/types/timetable-editor`.
 *
 * Responses are normalized defensively (optional `{data}` envelope),
 * but field names follow the real backend payload: editor carries
 * options + teacherLoads + occupiedSlots + rooms + approved version,
 * completeness is `{rows, totals}`, views carry `exportData.print`
 * (the print-ready matrix) and a computed title. Missing pieces
 * become honest empty states in the UI — this client never invents
 * rows.
 */

import httpClient from './http-client';
import {
  WEEK_DAYS,
  type CompletenessRow,
  type CompletenessTotals,
  type DayOfWeekName,
  type DayStructure,
  type DayStructurePayload,
  type DayStructurePeriod,
  type EditorAssignment,
  type EditorEntry,
  type EditorRoom,
  type GridConflictNotice,
  type OccupiedSlot,
  type PickerOption,
  type SkippedEntryNotice,
  type TeacherLoad,
  type TimetableEditorData,
  type TimetableOptions,
  type TimetableVersion,
  type TimetableViewData,
  type UnassignedSubject,
  type UnscheduledNotice,
} from '@/types/timetable-editor';

type Rec = Record<string, unknown>;

const asRecord = (v: unknown): Rec =>
  v && typeof v === 'object' ? (v as Rec) : {};
const unwrap = (v: unknown): unknown => {
  const rec = asRecord(v);
  return 'data' in rec && rec.data && typeof rec.data === 'object'
    ? rec.data
    : v;
};
const asArray = (v: unknown): Rec[] =>
  Array.isArray(v) ? v.map(asRecord) : [];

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
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
      return Number(v);
  }
  return fallback;
}
/** Nullable number: backend null (e.g. requiredPeriods) stays null. */
function pickNullableNumber(rec: Rec, ...keys: string[]): number | null {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
      return Number(v);
  }
  return null;
}
const pickBool = (rec: Rec, fallback: boolean, key: string): boolean =>
  typeof rec[key] === 'boolean' ? (rec[key] as boolean) : fallback;

function normalizeDay(value: unknown): DayOfWeekName | null {
  if (typeof value === 'number') {
    return value >= 0 && value <= 6 ? WEEK_DAYS[value] : null;
  }
  if (typeof value !== 'string') return null;
  const found = WEEK_DAYS.find(
    (d) => d.toLowerCase() === value.trim().toLowerCase(),
  );
  return found ?? null;
}

const hhmm = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  return value.includes('T') ? value.slice(11, 16) : value.slice(0, 5);
};

function normalizePeriod(raw: Rec, index: number): DayStructurePeriod {
  return {
    order: pickNumber(raw, index + 1, 'order', 'periodOrder', 'periodNumber'),
    startTime: hhmm(raw.startTime),
    endTime: hhmm(raw.endTime),
    label: pickString(raw, 'label', 'name', 'nameAr') ?? null,
    isBreak: pickBool(raw, false, 'isBreak'),
  };
}

export function normalizeDayStructure(rawValue: unknown): DayStructure | null {
  const raw = asRecord(unwrap(rawValue));
  const id = pickString(raw, 'id');
  if (!id) return null;
  const workingDays = (Array.isArray(raw.workingDays) ? raw.workingDays : [])
    .map(normalizeDay)
    .filter((d): d is DayOfWeekName => d !== null);
  return {
    id,
    name: pickString(raw, 'name') ?? '',
    nameAr: pickString(raw, 'nameAr') ?? null,
    stageId: pickString(raw, 'stageId', 'stage') ?? null,
    workingDays: [...new Set(workingDays)],
    periods: asArray(raw.periods)
      .map(normalizePeriod)
      .sort((a, b) => a.order - b.order),
    isDefault: pickBool(raw, false, 'isDefault'),
    draftEntriesOutsideStructure:
      raw.draftEntriesOutsideStructure === undefined
        ? undefined
        : pickNumber(raw, 0, 'draftEntriesOutsideStructure'),
  };
}

function normalizeRoom(raw: Rec): EditorRoom | null {
  const id = pickString(raw, 'id');
  if (!id) return null;
  return {
    id,
    name: pickString(raw, 'name') ?? '',
    nameAr: pickString(raw, 'nameAr') ?? null,
    capacity: pickNullableNumber(raw, 'capacity'),
  };
}

/**
 * Assignments split in two: placeable ones (real teachingAssignmentId)
 * and curriculum subjects nobody teaches yet (backend id: null) —
 * the latter must stay visible so completeness never looks done.
 */
function normalizeAssignments(rows: Rec[]): {
  assignments: EditorAssignment[];
  unassignedSubjects: UnassignedSubject[];
} {
  const assignments: EditorAssignment[] = [];
  const unassignedSubjects: UnassignedSubject[] = [];
  for (const raw of rows) {
    const subject = asRecord(raw.subject);
    const teacher = asRecord(raw.teacher);
    const id = pickString(raw, 'id', 'teachingAssignmentId', 'assignmentId');
    const subjectName =
      pickString(raw, 'subjectName') ?? pickString(subject, 'name');
    const subjectNameAr =
      pickString(raw, 'subjectNameAr') ?? pickString(subject, 'nameAr') ?? null;
    const requiredPeriods = pickNullableNumber(
      raw,
      'requiredPeriods',
      'weeklyPeriods',
      'periodsPerWeek',
    );
    if (!id) {
      unassignedSubjects.push({
        subjectId: pickString(raw, 'subjectId') ?? pickString(subject, 'id'),
        subjectName,
        subjectNameAr,
        requiredPeriods,
      });
      continue;
    }
    assignments.push({
      id,
      subjectId: pickString(raw, 'subjectId') ?? pickString(subject, 'id'),
      subjectName,
      subjectNameAr,
      subjectCode: pickString(raw, 'subjectCode', 'code') ?? null,
      teacherId:
        pickString(raw, 'teacherId') ?? pickString(teacher, 'id') ?? null,
      teacherName:
        pickString(raw, 'teacherName') ??
        pickString(teacher, 'nameAr', 'fullName', 'name') ??
        null,
      teacherNameAr: pickString(raw, 'teacherNameAr') ?? null,
      requiredPeriods,
    });
  }
  return { assignments, unassignedSubjects };
}

function normalizeEntry(raw: Rec): EditorEntry | null {
  const dayOfWeek = normalizeDay(raw.dayOfWeek ?? raw.day);
  const teachingAssignmentId = pickString(
    raw,
    'teachingAssignmentId',
    'assignmentId',
  );
  if (!dayOfWeek) return null;
  const subject = asRecord(raw.subject);
  const teacher = asRecord(raw.teacher);
  const room = asRecord(raw.room);
  const section = asRecord(raw.section ?? raw.class);
  return {
    dayOfWeek,
    periodOrder: pickNumber(raw, 0, 'periodOrder', 'order', 'periodNumber'),
    teachingAssignmentId: teachingAssignmentId ?? '',
    roomId: pickString(raw, 'roomId') ?? pickString(room, 'id') ?? null,
    roomName:
      pickString(raw, 'roomName', 'location') ??
      pickString(room, 'nameAr', 'name') ??
      null,
    subjectName:
      pickString(raw, 'subjectName') ?? pickString(subject, 'name'),
    subjectNameAr:
      pickString(raw, 'subjectNameAr') ?? pickString(subject, 'nameAr') ?? null,
    teacherName:
      pickString(raw, 'teacherName') ??
      pickString(teacher, 'nameAr', 'fullName', 'name') ??
      null,
    teacherNameAr: pickString(raw, 'teacherNameAr') ?? null,
    sectionName:
      pickString(raw, 'sectionName', 'className') ??
      pickString(section, 'nameAr', 'name') ??
      null,
  };
}

function normalizeNotices(raw: unknown): GridConflictNotice[] {
  return asArray(raw).flatMap((row) => {
    const message = pickString(row, 'message');
    if (!message) return [];
    return [
      {
        type: pickString(row, 'type') ?? 'notice',
        severity: pickString(row, 'severity') ?? 'warning',
        message,
      },
    ];
  });
}

export function normalizeVersion(rawValue: unknown): TimetableVersion | null {
  if (!rawValue || typeof rawValue !== 'object') return null;
  const raw = asRecord(unwrap(rawValue));
  const id = pickString(raw, 'id', 'versionId');
  if (!id) return null;
  const skippedEntries: SkippedEntryNotice[] = asArray(raw.skippedEntries)
    .flatMap((row) => {
      const reason = pickString(row, 'reason');
      if (!reason) return [];
      return [
        {
          dayOfWeek: pickString(row, 'dayOfWeek'),
          periodOrder: pickNullableNumber(row, 'periodOrder') ?? undefined,
          subjectName: pickString(row, 'subjectName'),
          reason,
        },
      ];
    });
  const unscheduled: UnscheduledNotice[] = asArray(raw.unscheduled).flatMap(
    (row) => {
      const reason = pickString(row, 'reason');
      if (!reason) return [];
      return [
        {
          subjectName: pickString(row, 'subjectName'),
          missingPeriods:
            pickNullableNumber(row, 'missingPeriods') ?? undefined,
          reason,
        },
      ];
    },
  );
  return {
    id,
    sectionId: pickString(raw, 'sectionId', 'classId'),
    academicYearId: pickString(raw, 'academicYearId'),
    termId: pickString(raw, 'termId') ?? null,
    dayStructureId: pickString(raw, 'dayStructureId'),
    versionNumber:
      raw.versionNumber === undefined && raw.version === undefined
        ? undefined
        : pickNumber(raw, 0, 'versionNumber', 'version'),
    status: pickString(raw, 'status') ?? 'draft',
    entries: asArray(raw.entries)
      .map(normalizeEntry)
      .filter((e): e is EditorEntry => e !== null),
    entryCount:
      raw.entryCount === undefined
        ? undefined
        : pickNumber(raw, 0, 'entryCount'),
    createdAt: pickString(raw, 'createdAt'),
    updatedAt: pickString(raw, 'updatedAt'),
    publishedAt: pickString(raw, 'publishedAt') ?? null,
    warnings: normalizeNotices(raw.warnings),
    conflicts: normalizeNotices(raw.conflicts),
    skippedEntries,
    unscheduled,
    generatedEntries:
      raw.generatedEntries === undefined
        ? undefined
        : pickNumber(raw, 0, 'generatedEntries'),
    copiedEntries:
      raw.copiedEntries === undefined
        ? undefined
        : pickNumber(raw, 0, 'copiedEntries'),
  };
}

function normalizeCompleteness(raw: Rec): CompletenessRow {
  const subject = asRecord(raw.subject);
  return {
    teachingAssignmentId:
      pickString(raw, 'teachingAssignmentId', 'assignmentId') ?? null,
    subjectId: pickString(raw, 'subjectId') ?? pickString(subject, 'id'),
    subjectName:
      pickString(raw, 'subjectName', 'name') ?? pickString(subject, 'name'),
    subjectNameAr:
      pickString(raw, 'subjectNameAr', 'nameAr') ??
      pickString(subject, 'nameAr') ??
      null,
    teacherName: pickString(raw, 'teacherName') ?? null,
    requiredPeriods: pickNullableNumber(raw, 'requiredPeriods', 'weeklyPeriods'),
    scheduledPeriods: pickNumber(raw, 0, 'scheduledPeriods', 'placedPeriods'),
    missingPeriods: pickNullableNumber(raw, 'missingPeriods'),
    extraPeriods: pickNullableNumber(raw, 'extraPeriods'),
    status: pickString(raw, 'status'),
  };
}

function normalizeCompletenessTotals(raw: unknown): CompletenessTotals | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = asRecord(raw);
  return {
    requiredPeriods: pickNumber(rec, 0, 'requiredPeriods'),
    scheduledPeriods: pickNumber(rec, 0, 'scheduledPeriods'),
    missingPeriods: pickNumber(rec, 0, 'missingPeriods'),
    extraPeriods: pickNumber(rec, 0, 'extraPeriods'),
    unknownRequiredCount: pickNumber(rec, 0, 'unknownRequiredCount'),
    unassignedCount: pickNumber(rec, 0, 'unassignedCount'),
  };
}

function normalizeOccupied(raw: Rec): OccupiedSlot | null {
  const dayOfWeek = normalizeDay(raw.dayOfWeek ?? raw.day);
  if (!dayOfWeek) return null;
  return {
    dayOfWeek,
    periodOrder:
      raw.periodOrder === undefined && raw.periodNumber === undefined
        ? undefined
        : pickNumber(raw, 0, 'periodOrder', 'periodNumber'),
    startTime: hhmm(raw.startTime) || undefined,
    endTime: hhmm(raw.endTime) || undefined,
    teacherId: pickString(raw, 'teacherId') ?? null,
    teacherName: pickString(raw, 'teacherName') ?? null,
    roomId: pickString(raw, 'roomId') ?? null,
    roomName: pickString(raw, 'roomName', 'location') ?? null,
    sectionId: pickString(raw, 'sectionId', 'classId'),
    sectionName: pickString(raw, 'sectionName', 'className') ?? null,
    subjectName: pickString(raw, 'subjectName') ?? null,
    source: pickString(raw, 'source'),
    date: pickString(raw, 'date') ?? null,
  };
}

function normalizeTeacherLoad(raw: Rec): TeacherLoad | null {
  const teacherId = pickString(raw, 'teacherId');
  if (!teacherId) return null;
  const weeklyLoad = pickNumber(raw, 0, 'weeklyLoad');
  const maxWeeklyPeriods = pickNumber(raw, 0, 'maxWeeklyPeriods');
  return {
    teacherId,
    teacherName: pickString(raw, 'teacherName') ?? null,
    scheduledInThisSection: pickNumber(raw, 0, 'scheduledInThisSection'),
    scheduledElsewhere: pickNumber(raw, 0, 'scheduledElsewhere'),
    weeklyLoad,
    maxWeeklyPeriods,
    overLimit: pickBool(raw, weeklyLoad > maxWeeklyPeriods, 'overLimit'),
  };
}

function normalizePickerOptions(raw: unknown): PickerOption[] {
  return asArray(raw).flatMap((row) => {
    const id = pickString(row, 'id');
    if (!id) return [];
    return [
      {
        id,
        label: pickString(row, 'label', 'nameAr', 'name') ?? '',
        sublabel: pickString(row, 'sublabel') ?? null,
        stageId: pickString(row, 'stageId') ?? null,
      },
    ];
  });
}

export function normalizeOptions(rawValue: unknown): TimetableOptions | null {
  if (!rawValue || typeof rawValue !== 'object') return null;
  const raw = asRecord(unwrap(rawValue));
  return {
    sections: normalizePickerOptions(raw.sections),
    teachers: normalizePickerOptions(raw.teachers),
    subjects: normalizePickerOptions(raw.subjects),
    rooms: normalizePickerOptions(raw.rooms),
    dayStructures: normalizePickerOptions(raw.dayStructures),
    academicYears: normalizePickerOptions(raw.academicYears),
    terms: normalizePickerOptions(raw.terms),
  };
}

const BASE = '/timetables';

export const dayStructuresApi = {
  async list(): Promise<DayStructure[]> {
    const res = await httpClient.get(`${BASE}/day-structures`);
    const payload = unwrap(res.data);
    const rows = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).items ?? asRecord(payload).dayStructures);
    return rows
      .map((row) => normalizeDayStructure(row))
      .filter((s): s is DayStructure => s !== null);
  },
  async create(payload: DayStructurePayload): Promise<DayStructure | null> {
    const res = await httpClient.post(`${BASE}/day-structures`, payload);
    return normalizeDayStructure(res.data);
  },
  async update(
    id: string,
    payload: DayStructurePayload,
  ): Promise<DayStructure | null> {
    const res = await httpClient.patch(`${BASE}/day-structures/${id}`, payload);
    return normalizeDayStructure(res.data);
  },
  async copy(id: string): Promise<DayStructure | null> {
    const res = await httpClient.post(`${BASE}/day-structures/${id}/copy`, {});
    return normalizeDayStructure(res.data);
  },
};

export const roomsApi = {
  async list(): Promise<EditorRoom[]> {
    const res = await httpClient.get(`${BASE}/rooms`);
    const payload = unwrap(res.data);
    const rows = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).items ?? asRecord(payload).rooms);
    return rows
      .map(normalizeRoom)
      .filter((r): r is EditorRoom => r !== null);
  },
  async create(payload: {
    name: string;
    capacity?: number;
  }): Promise<EditorRoom | null> {
    const res = await httpClient.post(`${BASE}/rooms`, payload);
    return normalizeRoom(asRecord(unwrap(res.data)));
  },
  async remove(id: string): Promise<void> {
    await httpClient.delete(`${BASE}/rooms/${id}`);
  },
};

export interface EditorQuery {
  sectionId: string;
  academicYearId: string;
  termId?: string;
}

export const timetableEditorApi = {
  /** Combobox-ready picker lists (real ids, searchable server-side). */
  async getOptions(
    academicYearId?: string,
    q?: string,
  ): Promise<TimetableOptions | null> {
    const res = await httpClient.get(`${BASE}/options`, {
      params: {
        academicYearId: academicYearId || undefined,
        q: q || undefined,
      },
    });
    return normalizeOptions(res.data);
  },

  async getEditor(query: EditorQuery): Promise<TimetableEditorData> {
    const res = await httpClient.get(`${BASE}/editor/${query.sectionId}`, {
      params: {
        academicYearId: query.academicYearId,
        termId: query.termId || undefined,
      },
    });
    const rec = asRecord(unwrap(res.data));
    const { assignments, unassignedSubjects } = normalizeAssignments(
      asArray(rec.assignments),
    );
    const completenessRec =
      rec.completeness && typeof rec.completeness === 'object'
        ? asRecord(rec.completeness)
        : {};
    const completenessRaw = Array.isArray(rec.completeness)
      ? asArray(rec.completeness)
      : asArray(
          completenessRec.rows ?? completenessRec.subjects ?? completenessRec.items,
        );

    return {
      sectionId: query.sectionId,
      dayStructure: normalizeDayStructure(rec.dayStructure),
      assignments,
      unassignedSubjects,
      draft: normalizeVersion(rec.draft),
      approved: normalizeVersion(rec.approved),
      published: normalizeVersion(rec.published),
      completeness: completenessRaw.map(normalizeCompleteness),
      completenessTotals: normalizeCompletenessTotals(completenessRec.totals),
      rooms: asArray(rec.rooms)
        .map(normalizeRoom)
        .filter((r): r is EditorRoom => r !== null),
      // Busy slots outside this grid, computed by the backend
      // (published versions + legacy rows + dated substitutions).
      occupiedSlots: asArray(rec.occupiedSlots ?? rec.occupied)
        .map(normalizeOccupied)
        .filter((s): s is OccupiedSlot => s !== null),
      teacherLoads: asArray(rec.teacherLoads)
        .map(normalizeTeacherLoad)
        .filter((load): load is TeacherLoad => load !== null),
      options: normalizeOptions(rec.options),
    };
  },

  async createDraft(
    query: EditorQuery & { dayStructureId: string; copyFromVersionId?: string },
  ): Promise<TimetableVersion | null> {
    const res = await httpClient.post(`${BASE}/editor/${query.sectionId}/draft`, {
      academicYearId: query.academicYearId,
      termId: query.termId || undefined,
      dayStructureId: query.dayStructureId,
      copyFromVersionId: query.copyFromVersionId || undefined,
    });
    const rec = asRecord(unwrap(res.data));
    return normalizeVersion(rec.draft ?? res.data);
  },

  async saveEntries(
    versionId: string,
    entries: Array<{
      dayOfWeek: DayOfWeekName;
      periodOrder: number;
      teachingAssignmentId: string;
      roomId?: string;
    }>,
  ): Promise<TimetableVersion | null> {
    const res = await httpClient.put(`${BASE}/versions/${versionId}/entries`, {
      entries,
    });
    return normalizeVersion(res.data);
  },

  async generate(versionId: string): Promise<TimetableVersion | null> {
    const res = await httpClient.post(`${BASE}/versions/${versionId}/generate`, {});
    const rec = asRecord(unwrap(res.data));
    return normalizeVersion(rec.draft ?? rec.version ?? res.data);
  },
  async approve(versionId: string): Promise<TimetableVersion | null> {
    const res = await httpClient.post(`${BASE}/versions/${versionId}/approve`, {});
    return normalizeVersion(res.data);
  },
  async publish(versionId: string): Promise<TimetableVersion | null> {
    const res = await httpClient.post(`${BASE}/versions/${versionId}/publish`, {});
    return normalizeVersion(res.data);
  },

  async listVersions(query: EditorQuery): Promise<TimetableVersion[]> {
    const res = await httpClient.get(`${BASE}/versions`, {
      params: {
        sectionId: query.sectionId,
        academicYearId: query.academicYearId,
        termId: query.termId || undefined,
      },
    });
    const payload = unwrap(res.data);
    const rows = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).versions ?? asRecord(payload).items);
    return rows
      .map((row) => normalizeVersion(row))
      .filter((v): v is TimetableVersion => v !== null);
  },

  async getView(
    kind: 'section' | 'teacher' | 'room',
    id: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<TimetableViewData> {
    const res = await httpClient.get(`${BASE}/views/${kind}/${id}`, {
      params: {
        academicYearId: academicYearId || undefined,
        termId: termId || undefined,
      },
    });
    const rec = asRecord(unwrap(res.data));
    const exportData = asRecord(rec.exportData);
    const entries = asArray(rec.entries)
      .map(normalizeEntry)
      .filter((e): e is EditorEntry => e !== null);

    // Teacher/room views span sections and carry no single day
    // structure; the backend's exportData.print matrix already
    // computed the days/periods/times, so the grid + print + Excel
    // all render from that instead of guessing from entries.
    let dayStructure = normalizeDayStructure(rec.dayStructure);
    if (!dayStructure) {
      const print = asRecord(exportData.print);
      const days = asArray(print.headers)
        .map((header) => normalizeDay(header.dayOfWeek))
        .filter((d): d is DayOfWeekName => d !== null);
      const periods = asArray(print.rows).map((row, index) =>
        normalizePeriod(
          { ...row, order: row.periodOrder ?? row.order },
          index,
        ),
      );
      if (days.length > 0 && periods.length > 0) {
        dayStructure = {
          id: 'export-print',
          name: '',
          workingDays: [...new Set(days)],
          periods,
        };
      }
    }

    const publishedVersion = asRecord(rec.publishedVersion);
    return {
      title:
        pickString(exportData, 'title') ??
        pickString(rec, 'title', 'name', 'nameAr'),
      dayStructure,
      entries,
      version: pickString(publishedVersion, 'id')
        ? {
            id: pickString(publishedVersion, 'id') as string,
            status: 'published',
            versionNumber: pickNullableNumber(publishedVersion, 'versionNumber') ?? undefined,
            publishedAt: pickString(publishedVersion, 'publishedAt') ?? null,
            entries,
          }
        : null,
      weeklyPeriods:
        rec.weeklyPeriods === undefined
          ? entries.length
          : pickNumber(rec, entries.length, 'weeklyPeriods'),
    };
  },
};
