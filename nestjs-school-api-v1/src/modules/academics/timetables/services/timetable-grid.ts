/**
 * Pure grid logic for the timetable editor (محرر الجدول الشبكي):
 * conflict detection, completeness counting and assisted generation.
 * No database access here — the service resolves rows into these
 * shapes, which keeps the rules unit-testable and deterministic.
 *
 * Conflict model (فحص تعارض شامل):
 * - hard errors block saving a draft grid: the same teacher, the same
 *   section, or the same room in two places at overlapping times —
 *   inside the grid itself, against other sections' PUBLISHED
 *   versions, and against live legacy timetable rows (manual entries
 *   that were never published through the editor);
 * - dated substitutions (بدائل مؤرخة) are WARNINGS, not hard errors:
 *   a one-day cover must not permanently block a weekly slot, but the
 *   admin sees exactly which date collides before saving.
 */

export const DAY_NAMES_AR: Record<string, string> = {
  Monday: 'الاثنين',
  Tuesday: 'الثلاثاء',
  Wednesday: 'الأربعاء',
  Thursday: 'الخميس',
  Friday: 'الجمعة',
  Saturday: 'السبت',
  Sunday: 'الأحد',
};

export interface GridPeriod {
  order: number;
  label?: string | null;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  isBreak: boolean;
}

export interface ResolvedGridEntry {
  dayOfWeek: string;
  periodOrder: number;
  teachingAssignmentId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomId?: string | null;
  roomName?: string | null;
  startTime: string;
  endTime: string;
}

/** A slot that is already taken outside the grid being saved. */
export interface BusySlot {
  source: 'published' | 'legacy' | 'substitution';
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classId?: string | null;
  className?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  roomId?: string | null;
  /** Room identity for legacy rows is the free-text location. */
  location?: string | null;
  subjectName?: string | null;
  /** Substitution date (YYYY-MM-DD) for dated covers. */
  date?: string | null;
}

export type GridConflictType = 'teacher' | 'section' | 'room' | 'substitution' | 'duplicate-cell';

export interface GridConflict {
  type: GridConflictType;
  severity: 'error' | 'warning';
  dayOfWeek: string;
  periodOrder: number;
  message: string;
  teacherId?: string;
  roomId?: string | null;
  conflictingClassName?: string | null;
  conflictingSubjectName?: string | null;
  date?: string | null;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return timeToMinutes(aStart) < timeToMinutes(bEnd) && timeToMinutes(aEnd) > timeToMinutes(bStart);
}

function sameRoom(entry: ResolvedGridEntry, busy: BusySlot): boolean {
  if (entry.roomId && busy.roomId && entry.roomId === busy.roomId) return true;
  const entryRoom = (entry.roomName ?? '').trim().toLowerCase();
  const busyRoom = (busy.location ?? '').trim().toLowerCase();
  return entryRoom.length > 0 && busyRoom.length > 0 && entryRoom === busyRoom;
}

function dayAr(dayOfWeek: string): string {
  return DAY_NAMES_AR[dayOfWeek] ?? dayOfWeek;
}

/**
 * Full conflict check for one section grid against itself and every
 * busy slot of the school in an overlapping year/term scope. The
 * caller is responsible for scope filtering (year/term overlap) and
 * for excluding the section's own superseded live rows.
 */
export function checkGridConflicts(
  sectionId: string,
  sectionName: string,
  entries: ResolvedGridEntry[],
  busySlots: BusySlot[],
): GridConflict[] {
  const conflicts: GridConflict[] = [];
  const seen = new Set<string>();
  const push = (conflict: GridConflict, dedupeKey: string) => {
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    conflicts.push(conflict);
  };

  // Inside the grid: duplicate cells and a teacher twice in one slot
  // (different period orders can still overlap in time).
  const cellOwner = new Map<string, ResolvedGridEntry>();
  for (const entry of entries) {
    const cellKey = `${entry.dayOfWeek}:${entry.periodOrder}`;
    const owner = cellOwner.get(cellKey);
    if (owner) {
      push(
        {
          type: 'duplicate-cell',
          severity: 'error',
          dayOfWeek: entry.dayOfWeek,
          periodOrder: entry.periodOrder,
          message: `خليتان في نفس الموضع: يوم ${dayAr(entry.dayOfWeek)} الحصة ${entry.periodOrder} فيها «${owner.subjectName}» و«${entry.subjectName}» — اترك حصة واحدة في الخلية`,
        },
        `dup:${cellKey}`,
      );
    } else {
      cellOwner.set(cellKey, entry);
    }
  }
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;
      if (a.teacherId === b.teacherId) {
        push(
          {
            type: 'teacher',
            severity: 'error',
            dayOfWeek: b.dayOfWeek,
            periodOrder: b.periodOrder,
            teacherId: b.teacherId,
            message: `المعلم «${b.teacherName}» مسند لحصتين متداخلتين يوم ${dayAr(b.dayOfWeek)}: «${a.subjectName}» (${a.startTime}–${a.endTime}) و«${b.subjectName}» (${b.startTime}–${b.endTime})`,
          },
          `self-teacher:${b.teacherId}:${b.dayOfWeek}:${a.periodOrder}:${b.periodOrder}`,
        );
      }
      if (a.roomId && b.roomId && a.roomId === b.roomId) {
        push(
          {
            type: 'room',
            severity: 'error',
            dayOfWeek: b.dayOfWeek,
            periodOrder: b.periodOrder,
            roomId: b.roomId,
            message: `القاعة «${b.roomName ?? ''}» محجوزة لحصتين متداخلتين يوم ${dayAr(b.dayOfWeek)}: «${a.subjectName}» و«${b.subjectName}»`,
          },
          `self-room:${b.roomId}:${b.dayOfWeek}:${a.periodOrder}:${b.periodOrder}`,
        );
      }
    }
  }

  // Against busy slots (published versions, live legacy rows, covers).
  for (const entry of entries) {
    for (const busy of busySlots) {
      if (busy.dayOfWeek !== entry.dayOfWeek) continue;
      if (!timesOverlap(entry.startTime, entry.endTime, busy.startTime, busy.endTime)) continue;

      if (busy.source === 'substitution') {
        if (busy.teacherId && busy.teacherId === entry.teacherId) {
          push(
            {
              type: 'substitution',
              severity: 'warning',
              dayOfWeek: entry.dayOfWeek,
              periodOrder: entry.periodOrder,
              teacherId: entry.teacherId,
              date: busy.date ?? null,
              message: `تنبيه بديل مؤرخ: المعلم «${entry.teacherName}» مغطٍّ كبديل يوم ${busy.date ?? ''} (${dayAr(entry.dayOfWeek)} ${busy.startTime}–${busy.endTime}) في شعبة «${busy.className ?? ''}» — الحصة الأسبوعية «${entry.subjectName}» ستتعارض مع التغطية في ذلك التاريخ`,
            },
            `sub:${entry.teacherId}:${entry.dayOfWeek}:${entry.periodOrder}:${busy.date ?? ''}`,
          );
        }
        continue;
      }

      if (busy.classId && busy.classId === sectionId) {
        push(
          {
            type: 'section',
            severity: 'error',
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            conflictingClassName: busy.className ?? sectionName,
            conflictingSubjectName: busy.subjectName ?? null,
            message: `الشعبة «${sectionName}» عندها حصة منشورة أصلًا يوم ${dayAr(entry.dayOfWeek)} ${busy.startTime}–${busy.endTime} («${busy.subjectName ?? ''}») تتداخل مع «${entry.subjectName}» — انشر في نفس النطاق (السنة/الترم) أو غيّر الموضع`,
          },
          `section:${entry.dayOfWeek}:${entry.periodOrder}:${busy.startTime}:${busy.subjectName ?? ''}`,
        );
      }
      if (busy.teacherId && busy.teacherId === entry.teacherId) {
        push(
          {
            type: 'teacher',
            severity: 'error',
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            teacherId: entry.teacherId,
            conflictingClassName: busy.className ?? null,
            conflictingSubjectName: busy.subjectName ?? null,
            message: `المعلم «${entry.teacherName}» يدرّس «${busy.subjectName ?? ''}» لشعبة «${busy.className ?? ''}» يوم ${dayAr(entry.dayOfWeek)} ${busy.startTime}–${busy.endTime}، فيتعارض مع «${entry.subjectName}» لشعبة «${sectionName}»`,
          },
          `teacher:${entry.teacherId}:${entry.dayOfWeek}:${entry.periodOrder}:${busy.classId ?? ''}:${busy.startTime}`,
        );
      }
      if (sameRoom(entry, busy)) {
        push(
          {
            type: 'room',
            severity: 'error',
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            roomId: entry.roomId ?? null,
            conflictingClassName: busy.className ?? null,
            conflictingSubjectName: busy.subjectName ?? null,
            message: `القاعة «${entry.roomName ?? busy.location ?? ''}» محجوزة لشعبة «${busy.className ?? ''}» («${busy.subjectName ?? ''}») يوم ${dayAr(entry.dayOfWeek)} ${busy.startTime}–${busy.endTime}، فتتعارض مع «${entry.subjectName}»`,
          },
          `room:${entry.roomId ?? entry.roomName ?? ''}:${entry.dayOfWeek}:${entry.periodOrder}:${busy.classId ?? ''}:${busy.startTime}`,
        );
      }
    }
  }

  return conflicts;
}

// ---------------------------------------------------------------------------
// Completeness (كاشف اكتمال)
// ---------------------------------------------------------------------------

export interface CompletenessAssignment {
  teachingAssignmentId: string | null;
  subjectId: string;
  subjectName: string;
  subjectNameAr?: string | null;
  teacherId: string | null;
  teacherName: string | null;
  teacherNameAr?: string | null;
  /** Required weekly periods; null = not configured anywhere. */
  requiredPeriods: number | null;
  requiredSource: 'assignment' | 'curriculum' | null;
  inCurriculum: boolean;
}

export interface CompletenessRow extends CompletenessAssignment {
  scheduledPeriods: number;
  missingPeriods: number | null;
  extraPeriods: number | null;
  status: 'complete' | 'missing' | 'extra' | 'unknown-required' | 'unassigned';
}

export function computeCompleteness(
  assignments: CompletenessAssignment[],
  scheduledByAssignmentId: Map<string, number>,
  scheduledBySubjectId: Map<string, number>,
) {
  const rows: CompletenessRow[] = assignments.map((assignment) => {
    const scheduledPeriods = assignment.teachingAssignmentId
      ? (scheduledByAssignmentId.get(assignment.teachingAssignmentId) ?? 0)
      : (scheduledBySubjectId.get(assignment.subjectId) ?? 0);
    if (!assignment.teachingAssignmentId) {
      return {
        ...assignment,
        scheduledPeriods,
        missingPeriods: assignment.requiredPeriods,
        extraPeriods: 0,
        status: 'unassigned' as const,
      };
    }
    if (assignment.requiredPeriods === null) {
      return {
        ...assignment,
        scheduledPeriods,
        missingPeriods: null,
        extraPeriods: null,
        status: 'unknown-required' as const,
      };
    }
    const missingPeriods = Math.max(0, assignment.requiredPeriods - scheduledPeriods);
    const extraPeriods = Math.max(0, scheduledPeriods - assignment.requiredPeriods);
    return {
      ...assignment,
      scheduledPeriods,
      missingPeriods,
      extraPeriods,
      status: missingPeriods > 0 ? 'missing' : extraPeriods > 0 ? 'extra' : 'complete',
    };
  });

  const totals = {
    requiredPeriods: rows.reduce((sum, r) => sum + (r.requiredPeriods ?? 0), 0),
    scheduledPeriods: rows.reduce((sum, r) => sum + r.scheduledPeriods, 0),
    missingPeriods: rows.reduce((sum, r) => sum + (r.missingPeriods ?? 0), 0),
    extraPeriods: rows.reduce((sum, r) => sum + (r.extraPeriods ?? 0), 0),
    unknownRequiredCount: rows.filter((r) => r.status === 'unknown-required').length,
    unassignedCount: rows.filter((r) => r.status === 'unassigned').length,
  };

  return {
    rows,
    totals,
    isComplete:
      rows.length > 0 &&
      totals.missingPeriods === 0 &&
      totals.unknownRequiredCount === 0 &&
      totals.unassignedCount === 0,
  };
}

// ---------------------------------------------------------------------------
// Assisted generation (توليد مساعد — greedy, no optimality claim)
// ---------------------------------------------------------------------------

export interface GenerateAssignment {
  teachingAssignmentId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  requiredPeriods: number | null;
  alreadyScheduled: number;
}

export interface GenerateFixedEntry {
  dayOfWeek: string;
  periodOrder: number;
  teachingAssignmentId: string;
  teacherId: string;
  startTime: string;
  endTime: string;
}

export interface GenerateInput {
  workingDays: string[];
  periods: GridPeriod[]; // teaching periods only (breaks excluded by caller)
  assignments: GenerateAssignment[];
  fixedEntries: GenerateFixedEntry[];
  busySlots: BusySlot[];
  /** Times the section itself is already published in an overlapping scope. */
  sectionBusy?: Array<{ dayOfWeek: string; startTime: string; endTime: string }>;
  /** teacherId -> periods already committed outside this grid + ceiling */
  teacherLoad: Map<string, { committedElsewhere: number; maxWeeklyPeriods: number | null }>;
}

export interface GenerateResult {
  placements: Array<{
    dayOfWeek: string;
    periodOrder: number;
    teachingAssignmentId: string;
  }>;
  unscheduled: Array<{
    teachingAssignmentId: string;
    subjectId: string;
    subjectName: string;
    teacherId: string;
    teacherName: string;
    missingPeriods: number;
    reason: string;
  }>;
}

/**
 * Greedy distribution of the required weekly periods over the grid.
 * Existing draft entries are fixed and generation only fills what is
 * missing. Hard constraints: section cell free, teacher not busy
 * (published/legacy/fixed/placed), teacher weekly ceiling. Soft
 * preferences: spread a subject across days, balance the teacher's
 * day, avoid dated-substitution collisions when an alternative slot
 * exists. Whatever cannot be placed is reported with its reason —
 * generation never silently drops a required period and never claims
 * the result is optimal.
 */
export function generateGrid(input: GenerateInput): GenerateResult {
  const placements: GenerateResult['placements'] = [];
  const unscheduled: GenerateResult['unscheduled'] = [];

  const occupiedCells = new Set(input.fixedEntries.map((e) => `${e.dayOfWeek}:${e.periodOrder}`));
  const teacherBusy: Array<{
    teacherId: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  }> = [
    ...input.fixedEntries.map((e) => ({
      teacherId: e.teacherId,
      dayOfWeek: e.dayOfWeek,
      startTime: e.startTime,
      endTime: e.endTime,
    })),
    ...input.busySlots
      .filter((b) => b.source !== 'substitution' && b.teacherId)
      .map((b) => ({
        teacherId: b.teacherId as string,
        dayOfWeek: b.dayOfWeek,
        startTime: b.startTime,
        endTime: b.endTime,
      })),
  ];
  const substitutionBusy = input.busySlots.filter(
    (b) => b.source === 'substitution' && b.teacherId,
  );

  const subjectDayCount = new Map<string, number>(); // subjectId:day -> n (fixed + placed)
  const teacherDayCount = new Map<string, number>();
  const sectionDayCount = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
  const assignmentById = new Map(input.assignments.map((a) => [a.teachingAssignmentId, a]));
  for (const fixed of input.fixedEntries) {
    const assignment = assignmentById.get(fixed.teachingAssignmentId);
    if (assignment) bump(subjectDayCount, `${assignment.subjectId}:${fixed.dayOfWeek}`);
    bump(teacherDayCount, `${fixed.teacherId}:${fixed.dayOfWeek}`);
    bump(sectionDayCount, fixed.dayOfWeek);
  }

  const teacherPlacedHere = new Map<string, number>();
  for (const fixed of input.fixedEntries) bump(teacherPlacedHere, fixed.teacherId);

  const remaining = new Map<string, number>();
  for (const assignment of input.assignments) {
    if (assignment.requiredPeriods === null) {
      unscheduled.push({
        teachingAssignmentId: assignment.teachingAssignmentId,
        subjectId: assignment.subjectId,
        subjectName: assignment.subjectName,
        teacherId: assignment.teacherId,
        teacherName: assignment.teacherName,
        missingPeriods: 0,
        reason: `لا عدد حصص مطلوب مضبوط لمادة «${assignment.subjectName}» (لا في الإسناد ولا في منهج الصف) — اضبطه أولًا ثم ولّد`,
      });
      continue;
    }
    remaining.set(
      assignment.teachingAssignmentId,
      Math.max(0, assignment.requiredPeriods - assignment.alreadyScheduled),
    );
  }

  const slots: Array<{ dayOfWeek: string; period: GridPeriod }> = [];
  for (const dayOfWeek of input.workingDays) {
    for (const period of input.periods) {
      if (!occupiedCells.has(`${dayOfWeek}:${period.order}`)) {
        slots.push({ dayOfWeek, period });
      }
    }
  }

  const teacherAtCeiling = (teacherId: string): boolean => {
    const load = input.teacherLoad.get(teacherId);
    if (!load || load.maxWeeklyPeriods === null) return false;
    return (
      load.committedElsewhere + (teacherPlacedHere.get(teacherId) ?? 0) >= load.maxWeeklyPeriods
    );
  };

  // Round-robin by largest remaining need keeps subjects interleaved
  // instead of filling the week subject by subject.
  for (;;) {
    const candidates = input.assignments
      .filter((a) => (remaining.get(a.teachingAssignmentId) ?? 0) > 0)
      .sort((a, b) => {
        const byRemaining =
          (remaining.get(b.teachingAssignmentId) ?? 0) -
          (remaining.get(a.teachingAssignmentId) ?? 0);
        if (byRemaining !== 0) return byRemaining;
        return a.subjectName.localeCompare(b.subjectName, 'ar');
      });
    if (candidates.length === 0) break;

    let placedThisRound = false;
    for (const assignment of candidates) {
      if (teacherAtCeiling(assignment.teacherId)) continue;

      let best: { dayOfWeek: string; period: GridPeriod; score: number } | null = null;
      for (const slot of slots) {
        if (occupiedCells.has(`${slot.dayOfWeek}:${slot.period.order}`)) continue;
        const teacherConflict = teacherBusy.some(
          (busy) =>
            busy.teacherId === assignment.teacherId &&
            busy.dayOfWeek === slot.dayOfWeek &&
            timesOverlap(slot.period.startTime, slot.period.endTime, busy.startTime, busy.endTime),
        );
        if (teacherConflict) continue;
        const sectionConflict = (input.sectionBusy ?? []).some(
          (busy) =>
            busy.dayOfWeek === slot.dayOfWeek &&
            timesOverlap(slot.period.startTime, slot.period.endTime, busy.startTime, busy.endTime),
        );
        if (sectionConflict) continue;

        let score = 0;
        // Spread the subject across days first.
        score += (subjectDayCount.get(`${assignment.subjectId}:${slot.dayOfWeek}`) ?? 0) * 100;
        // Then balance the section's and the teacher's day.
        score += (sectionDayCount.get(slot.dayOfWeek) ?? 0) * 10;
        score += (teacherDayCount.get(`${assignment.teacherId}:${slot.dayOfWeek}`) ?? 0) * 5;
        // Avoid a dated-substitution collision when alternatives exist.
        const substitutionCollision = substitutionBusy.some(
          (busy) =>
            busy.teacherId === assignment.teacherId &&
            busy.dayOfWeek === slot.dayOfWeek &&
            timesOverlap(slot.period.startTime, slot.period.endTime, busy.startTime, busy.endTime),
        );
        if (substitutionCollision) score += 1000;
        // Slight preference for earlier periods keeps mornings fuller.
        score += slot.period.order * 0.01;

        if (!best || score < best.score) {
          best = { dayOfWeek: slot.dayOfWeek, period: slot.period, score };
        }
      }
      if (!best) continue;

      placements.push({
        dayOfWeek: best.dayOfWeek,
        periodOrder: best.period.order,
        teachingAssignmentId: assignment.teachingAssignmentId,
      });
      occupiedCells.add(`${best.dayOfWeek}:${best.period.order}`);
      teacherBusy.push({
        teacherId: assignment.teacherId,
        dayOfWeek: best.dayOfWeek,
        startTime: best.period.startTime,
        endTime: best.period.endTime,
      });
      bump(subjectDayCount, `${assignment.subjectId}:${best.dayOfWeek}`);
      bump(teacherDayCount, `${assignment.teacherId}:${best.dayOfWeek}`);
      bump(sectionDayCount, best.dayOfWeek);
      bump(teacherPlacedHere, assignment.teacherId);
      remaining.set(
        assignment.teachingAssignmentId,
        (remaining.get(assignment.teachingAssignmentId) ?? 0) - 1,
      );
      placedThisRound = true;
      break; // re-rank after each placement
    }
    if (!placedThisRound) break;
  }

  for (const assignment of input.assignments) {
    const missing = remaining.get(assignment.teachingAssignmentId) ?? 0;
    if (missing <= 0) continue;
    const load = input.teacherLoad.get(assignment.teacherId);
    const reason = teacherAtCeiling(assignment.teacherId)
      ? `المعلم «${assignment.teacherName}» وصل حد العبء الأسبوعي (${load?.maxWeeklyPeriods} حصة) فلم تُجدول ${missing} حصة من «${assignment.subjectName}»`
      : `لا مواضع خالية بلا تعارض للمعلم «${assignment.teacherName}» في شبكة الشعبة، فبقيت ${missing} حصة من «${assignment.subjectName}» غير مجدولة`;
    unscheduled.push({
      teachingAssignmentId: assignment.teachingAssignmentId,
      subjectId: assignment.subjectId,
      subjectName: assignment.subjectName,
      teacherId: assignment.teacherId,
      teacherName: assignment.teacherName,
      missingPeriods: missing,
      reason,
    });
  }

  return { placements, unscheduled };
}
