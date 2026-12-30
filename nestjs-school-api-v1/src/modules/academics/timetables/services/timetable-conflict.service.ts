import { Injectable } from '@nestjs/common';
import {
  TimetableRepository,
  PrismaTransaction,
} from '../repositories/timetable.repository';
import { TimetableValidationService } from './timetable-validation.service';
import { CheckConflictsDto } from '../dto';
import { ConflictCheckResponse } from '../entities/timetable.entity';

/** One candidate slot for intra-batch conflict checking. */
export interface BulkSlotCandidate {
  index: number;
  classId?: string | null;
  teacherId?: string | null;
  location?: string | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  academicYearId?: string | null;
  termId?: string | null;
}

/**
 * Two year/term scopes overlap unless both are set and different:
 * a null term (whole-year entry) overlaps every term, and vice versa.
 */
export function scopesOverlap(
  a?: string | null,
  b?: string | null,
): boolean {
  return !a || !b || a === b;
}

export function slotsConflict(
  a: BulkSlotCandidate,
  b: BulkSlotCandidate,
  timeRangesOverlap: (s1: string, e1: string, s2: string, e2: string) => boolean,
): Array<'class' | 'teacher' | 'room'> {
  if (a.dayOfWeek !== b.dayOfWeek) return [];
  if (!scopesOverlap(a.academicYearId, b.academicYearId)) return [];
  if (!scopesOverlap(a.termId, b.termId)) return [];
  if (!timeRangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) return [];

  const types: Array<'class' | 'teacher' | 'room'> = [];
  if (a.classId && a.classId === b.classId) types.push('class');
  if (a.teacherId && a.teacherId === b.teacherId) types.push('teacher');
  if (
    a.location &&
    b.location &&
    a.location.trim().toLowerCase() === b.location.trim().toLowerCase()
  ) {
    types.push('room');
  }
  return types;
}

/**
 * Dedicated conflict detection service for timetables.
 * Handles all 3 conflict types: class, teacher, room.
 * Uses a single optimized query instead of 3 separate queries.
 */
@Injectable()
export class TimetableConflictService {
  constructor(
    private readonly repository: TimetableRepository,
    private readonly validation: TimetableValidationService,
  ) {}

  /**
   * Check for timetable conflicts (class, teacher, room) in a single query.
   * Returns detailed conflict information for each type.
   */
  async checkConflicts(
    dto: CheckConflictsDto,
    tx?: PrismaTransaction,
  ): Promise<ConflictCheckResponse> {
    const conflicts: ConflictCheckResponse['conflicts'] = [];

    // Single query to fetch all potential conflicts. Term/year matching is
    // wildcard-based in the repository: no-term entries conflict with
    // term entries and vice versa.
    const potentialConflicts = await this.repository.findPotentialConflicts(
      dto.schoolId,
      dto.dayOfWeek,
      {
        classId: dto.classId,
        teacherId: dto.teacherId,
        location: dto.location,
        excludeId: dto.excludeId,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
      },
      tx,
    );

    // Check each potential conflict for actual time overlap
    for (const entry of potentialConflicts) {
      const existingStart = this.validation.dateToTimeString(entry.startTime);
      const existingEnd = this.validation.dateToTimeString(entry.endTime);

      if (
        !this.validation.timeRangesOverlap(dto.startTime, dto.endTime, existingStart, existingEnd)
      ) {
        continue; // No time overlap, skip
      }

      // Determine conflict type(s) for this entry
      if (dto.classId && entry.classId === dto.classId) {
        conflicts.push({
          type: 'class',
          message: `Class already has a session at ${existingStart}-${existingEnd}`,
          conflictingTimetable: {
            id: entry.id,
            subjectName: entry.subjects?.name,
            teacherName: entry.users?.fullName,
            startTime: existingStart,
            endTime: existingEnd,
          },
        });
      }

      if (dto.teacherId && entry.teacherId === dto.teacherId) {
        conflicts.push({
          type: 'teacher',
          message: `Teacher is teaching another class at ${existingStart}-${existingEnd}`,
          conflictingTimetable: {
            id: entry.id,
            className: entry.classes?.name,
            subjectName: entry.subjects?.name,
            startTime: existingStart,
            endTime: existingEnd,
          },
        });
      }

      if (
        dto.location &&
        entry.location &&
        entry.location.toLowerCase() === dto.location.toLowerCase()
      ) {
        conflicts.push({
          type: 'room',
          message: `Room "${dto.location}" is booked at ${existingStart}-${existingEnd}`,
          conflictingTimetable: {
            id: entry.id,
            className: entry.classes?.name,
            subjectName: entry.subjects?.name,
            location: entry.location,
            startTime: existingStart,
            endTime: existingEnd,
          },
        });
      }
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
    };
  }

  /**
   * Check a bulk batch against itself: entries are accepted greedily in
   * order, and any later entry conflicting with an already-accepted one
   * (class/teacher/room, same day, overlapping time, overlapping
   * year/term scope) is rejected. Returns index -> message for rejected
   * entries; accepted entries are those not in the map.
   */
  checkInternalBulkConflicts(candidates: BulkSlotCandidate[]): Map<number, string> {
    const rejected = new Map<number, string>();
    const accepted: BulkSlotCandidate[] = [];

    for (const candidate of candidates) {
      const messages: string[] = [];
      for (const other of accepted) {
        const types = slotsConflict(candidate, other, (s1, e1, s2, e2) =>
          this.validation.timeRangesOverlap(s1, e1, s2, e2),
        );
        for (const type of types) {
          messages.push(
            `${type} conflict within batch: entry ${candidate.index} overlaps entry ${other.index} on ${candidate.dayOfWeek} ${candidate.startTime}-${candidate.endTime}`,
          );
        }
      }
      if (messages.length > 0) {
        rejected.set(candidate.index, messages.join('; '));
      } else {
        accepted.push(candidate);
      }
    }

    return rejected;
  }

  /**
   * Find free time slots for a teacher on a given day.
   * Returns available windows between existing sessions.
   */
  async findTeacherFreeSlots(
    teacherId: string,
    dayOfWeek: string,
    schoolId: string,
    academicYearId?: string,
  ): Promise<Array<{ startTime: string; endTime: string }>> {
    const entries = await this.repository.findPotentialConflicts(schoolId, dayOfWeek, {
      teacherId,
      academicYearId,
    });

    return this.calculateFreeSlots(entries);
  }

  /**
   * Find free time slots for a room on a given day.
   */
  async findRoomFreeSlots(
    location: string,
    dayOfWeek: string,
    schoolId: string,
    academicYearId?: string,
  ): Promise<Array<{ startTime: string; endTime: string }>> {
    const entries = await this.repository.findPotentialConflicts(schoolId, dayOfWeek, {
      location,
      academicYearId,
    });

    return this.calculateFreeSlots(entries);
  }

  /**
   * Calculate free time slots from a list of booked entries.
   * Uses school hours (06:00-22:00) as boundaries.
   */
  private calculateFreeSlots(entries: any[]): Array<{ startTime: string; endTime: string }> {
    if (entries.length === 0) {
      return [
        {
          startTime: TimetableValidationService.SCHOOL_START,
          endTime: TimetableValidationService.SCHOOL_END,
        },
      ];
    }

    // Sort by start time
    const sorted = entries
      .map((e) => ({
        start: this.validation.timeToMinutes(this.validation.dateToTimeString(e.startTime)),
        end: this.validation.timeToMinutes(this.validation.dateToTimeString(e.endTime)),
      }))
      .sort((a, b) => a.start - b.start);

    const freeSlots: Array<{ startTime: string; endTime: string }> = [];
    const schoolStart = this.validation.timeToMinutes(TimetableValidationService.SCHOOL_START);
    const schoolEnd = this.validation.timeToMinutes(TimetableValidationService.SCHOOL_END);

    let cursor = schoolStart;

    for (const slot of sorted) {
      if (slot.start > cursor) {
        freeSlots.push({
          startTime: this.minutesToTimeString(cursor),
          endTime: this.minutesToTimeString(slot.start),
        });
      }
      cursor = Math.max(cursor, slot.end);
    }

    // After last session until school end
    if (cursor < schoolEnd) {
      freeSlots.push({
        startTime: this.minutesToTimeString(cursor),
        endTime: this.minutesToTimeString(schoolEnd),
      });
    }

    return freeSlots;
  }

  private minutesToTimeString(minutes: number): string {
    const h = Math.floor(minutes / 60)
      .toString()
      .padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  }
}
