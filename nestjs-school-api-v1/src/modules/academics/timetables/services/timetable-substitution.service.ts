import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TimetableRepository } from '../repositories/timetable.repository';
import { TimetableSubstitutionRepository } from '../repositories/timetable-substitution.repository';
import { TimetableValidationService } from './timetable-validation.service';
import { TimetableConflictService } from './timetable-conflict.service';
import {
  CancelSubstitutionDto,
  CreateSubstitutionDto,
  QuerySubstitutionsDto,
  RevertSubstitutionDto,
} from '../dto';

export interface SubstitutionCandidate {
  teacherId: string;
  fullName: string;
  nameAr: string | null;
  qualifiedForSubject: boolean;
  qualificationLevel: string | null;
  yearsOfExperience: number | null;
  weeklyPeriods: number;
  substitutionsOnDate: number;
}

/**
 * Rank available substitutes: qualified for the subject first, then
 * lightest weekly load, then fewest covers that day, then name.
 */
export function rankCandidates(candidates: SubstitutionCandidate[]): SubstitutionCandidate[] {
  return [...candidates].sort((a, b) => {
    if (a.qualifiedForSubject !== b.qualifiedForSubject) {
      return a.qualifiedForSubject ? -1 : 1;
    }
    if (a.weeklyPeriods !== b.weeklyPeriods) return a.weeklyPeriods - b.weeklyPeriods;
    if (a.substitutionsOnDate !== b.substitutionsOnDate) {
      return a.substitutionsOnDate - b.substitutionsOnDate;
    }
    return a.fullName.localeCompare(b.fullName);
  });
}


export interface MyLessonCandidate {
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

export type MyLessonRelation = 'current' | 'next' | 'previous';

/**
 * Pick the lesson a teacher most likely means right now: the one in
 * progress, else the next one today, else the last one that finished
 * today. Pure so attendance/grades context selection is unit-testable.
 */
export function pickMyLesson(
  lessons: MyLessonCandidate[],
  timeValue: string,
): { lesson: MyLessonCandidate; relation: MyLessonRelation } | null {
  const sorted = [...lessons].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const current = sorted.find((l) => l.startTime <= timeValue && timeValue < l.endTime);
  if (current) return { lesson: current, relation: 'current' };
  const next = sorted.find((l) => l.startTime > timeValue);
  if (next) return { lesson: next, relation: 'next' };
  const previous = sorted[sorted.length - 1];
  return previous ? { lesson: previous, relation: 'previous' } : null;
}

/**
 * Dated substitution layer over the weekly timetable.
 *
 * Covering an absence never mutates the weekly Timetables row: the
 * original session keeps its teacher/status, stays visible to conflict
 * checks, and the cover lives in TimetableSubstitutions with its own
 * date range, audit fields, and cancel (revert) path. A second cover
 * for a non-overlapping range coexists with the first; an overlapping
 * active cover for the same session is rejected, so the original
 * teacher snapshot is never erased.
 */
@Injectable()
export class TimetableSubstitutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TimetableRepository,
    private readonly substitutionRepository: TimetableSubstitutionRepository,
    private readonly validation: TimetableValidationService,
    private readonly conflictService: TimetableConflictService,
  ) {}

  // =========================================================================
  // CANDIDATES
  // =========================================================================

  async getCandidates(schoolId: string, timetableId: string, dateValue: string) {
    const timetable = await this.loadTimetableInSchool(schoolId, timetableId);
    const date = this.validation.parseDateOnly(dateValue);
    if (!timetable.dayOfWeek) {
      throw new BadRequestException('Timetable entry has no day of week');
    }
    // Rejects a date whose weekday is not the session weekday.
    this.validation.substitutionOccurrences(timetable.dayOfWeek, date, date);

    const startTime = this.validation.dateToTimeString(timetable.startTime);
    const endTime = this.validation.dateToTimeString(timetable.endTime);

    const [pool, weeklyLoad, existing, dayCovers, busyEntries] = await Promise.all([
      this.substitutionRepository.findTeacherPool(schoolId, timetable.subjectId),
      this.substitutionRepository.countWeeklyPeriodsByTeacher(
        schoolId,
        timetable.academicYearId,
      ),
      this.substitutionRepository.findActiveOverlappingForTimetable(
        schoolId,
        timetableId,
        date,
        date,
      ),
      this.substitutionRepository.listInRange(schoolId, date, date, {
        status: 'active',
      }),
      this.findBusyTeacherIds(schoolId, timetable, startTime, endTime),
    ]);
    const coverCountByTeacher = new Map<string, number>();
    const doubleBooked = new Set<string>();
    for (const cover of dayCovers) {
      coverCountByTeacher.set(
        cover.substituteTeacherId,
        (coverCountByTeacher.get(cover.substituteTeacherId) ?? 0) + 1,
      );
      const slot = cover.timetables;
      if (
        slot.dayOfWeek === timetable.dayOfWeek &&
        cover.timetableId !== timetableId &&
        this.validation.timeRangesOverlap(
          startTime,
          endTime,
          this.validation.dateToTimeString(slot.startTime),
          this.validation.dateToTimeString(slot.endTime),
        )
      ) {
        doubleBooked.add(cover.substituteTeacherId);
      }
    }

    const candidates = rankCandidates(
      pool
        .filter(
          (teacher) =>
            teacher.id !== timetable.teacherId &&
            !busyEntries.has(teacher.id) &&
            !doubleBooked.has(teacher.id),
        )
        .map((teacher) => ({
          teacherId: teacher.id,
          fullName: teacher.fullName,
          nameAr: teacher.nameAr,
          qualifiedForSubject: teacher.qualification !== null,
          qualificationLevel: teacher.qualification?.qualificationLevel ?? null,
          yearsOfExperience: teacher.qualification?.yearsOfExperience ?? null,
          weeklyPeriods: weeklyLoad.get(teacher.id) ?? 0,
          substitutionsOnDate: coverCountByTeacher.get(teacher.id) ?? 0,
        })),
    );

    return {
      timetableId,
      date: this.validation.formatDateOnly(date),
      dayOfWeek: timetable.dayOfWeek,
      startTime,
      endTime,
      classId: timetable.classId,
      subjectId: timetable.subjectId,
      originalTeacherId: timetable.teacherId,
      existingSubstitution: existing[0] ? this.mapToEntity(existing[0]) : null,
      candidates,
    };
  }

  /** Teachers with a live weekly session overlapping this slot. */
  private async findBusyTeacherIds(
    schoolId: string,
    timetable: { id: string; dayOfWeek: string | null; academicYearId: string | null; termId: string | null },
    startTime: string,
    endTime: string,
  ): Promise<Set<string>> {
    const scope: Array<Record<string, unknown>> = [
      { OR: [{ status: 'active' }, { status: null }] },
    ];
    if (timetable.academicYearId) {
      scope.push({
        OR: [{ academicYearId: timetable.academicYearId }, { academicYearId: null }],
      });
    }
    if (timetable.termId) {
      scope.push({ OR: [{ termId: timetable.termId }, { termId: null }] });
    }

    const entries = await this.prisma.timetables.findMany({
      where: {
        schoolId,
        dayOfWeek: timetable.dayOfWeek ?? undefined,
        teacherId: { not: null },
        NOT: { id: timetable.id },
        AND: scope as never,
      },
      select: { teacherId: true, startTime: true, endTime: true },
    });

    const busy = new Set<string>();
    for (const entry of entries) {
      if (
        entry.teacherId &&
        this.validation.timeRangesOverlap(
          startTime,
          endTime,
          this.validation.dateToTimeString(entry.startTime),
          this.validation.dateToTimeString(entry.endTime),
        )
      ) {
        busy.add(entry.teacherId);
      }
    }
    return busy;
  }

  // =========================================================================
  // CREATE / CANCEL / LIST
  // =========================================================================

  async createSubstitution(
    schoolId: string,
    timetableId: string,
    dto: CreateSubstitutionDto,
    actorId?: string | null,
  ) {
    const startDate = this.validation.parseDateOnly(dto.startDate, 'startDate');
    const endDate = dto.endDate
      ? this.validation.parseDateOnly(dto.endDate, 'endDate')
      : startDate;

    const { timetable, occurrences } = await this.validation.validateSubstitution(
      schoolId,
      timetableId,
      dto.substituteTeacherId,
      startDate,
      endDate,
    );

    const startTime = this.validation.dateToTimeString(timetable.startTime);
    const endTime = this.validation.dateToTimeString(timetable.endTime);

    const created = await this.prisma.$transaction(async (tx) => {
      await this.repository.lockSchoolSchedule(schoolId, tx);

      const overlapping =
        await this.substitutionRepository.findActiveOverlappingForTimetable(
          schoolId,
          timetableId,
          startDate,
          endDate,
          tx,
        );
      if (overlapping.length > 0) {
        throw new ConflictException({
          message:
            'This session already has an active substitution covering part of the requested range',
          conflicts: overlapping.map((row) => ({
            substitutionId: row.id,
            substituteTeacherId: row.substituteTeacherId,
            startDate: this.validation.formatDateOnly(row.startDate),
            endDate: this.validation.formatDateOnly(row.endDate),
          })),
        });
      }

      // Substitute must be free in the base weekly timetable at this slot.
      const baseConflict = await this.conflictService.checkConflicts(
        {
          schoolId,
          teacherId: dto.substituteTeacherId,
          dayOfWeek: timetable.dayOfWeek ?? '',
          startTime,
          endTime,
          academicYearId: timetable.academicYearId ?? undefined,
          termId: timetable.termId ?? undefined,
          excludeId: timetableId,
        },
        tx,
      );
      if (baseConflict.hasConflict) {
        throw new ConflictException({
          message: 'Substitute teacher has a conflict at this time',
          conflicts: baseConflict.conflicts,
        });
      }

      // ...and not already covering another session at an overlapping
      // slot on any occurrence date through the substitution layer.
      const otherCovers = await this.substitutionRepository.findActiveForSubstitutes(
        schoolId,
        [dto.substituteTeacherId],
        startDate,
        endDate,
        tx,
      );
      for (const cover of otherCovers) {
        const slot = cover.timetables;
        const coversAnOccurrence = occurrences.some(
          (occurrence) => occurrence >= cover.startDate && occurrence <= cover.endDate,
        );
        if (
          coversAnOccurrence &&
          slot.dayOfWeek === timetable.dayOfWeek &&
          this.validation.timeRangesOverlap(
            startTime,
            endTime,
            this.validation.dateToTimeString(slot.startTime),
            this.validation.dateToTimeString(slot.endTime),
          )
        ) {
          throw new ConflictException({
            message: 'Substitute teacher is already covering another session at this time',
            conflicts: [
              {
                substitutionId: cover.id,
                timetableId: cover.timetableId,
                startDate: this.validation.formatDateOnly(cover.startDate),
                endDate: this.validation.formatDateOnly(cover.endDate),
              },
            ],
          });
        }
      }

      return this.substitutionRepository.create(
        {
          schoolId,
          timetableId,
          originalTeacherId: timetable.teacherId,
          substituteTeacherId: dto.substituteTeacherId,
          startDate,
          endDate,
          status: 'active',
          reason: dto.reason ?? null,
          createdBy: actorId ?? null,
        },
        tx,
      );
    });

    return this.mapToEntity(created);
  }

  async cancelSubstitution(
    schoolId: string,
    substitutionId: string,
    dto: CancelSubstitutionDto,
    actorId?: string | null,
  ) {
    const existing = await this.substitutionRepository.findByIdInSchool(
      substitutionId,
      schoolId,
    );
    if (!existing) {
      throw new NotFoundException(`Substitution with ID ${substitutionId} not found`);
    }
    if (existing.status === 'cancelled') {
      return this.mapToEntity(existing);
    }

    await this.substitutionRepository.cancel(substitutionId, schoolId, {
      cancelledBy: actorId ?? null,
      cancelReason: dto.reason ?? null,
    });

    const updated = await this.substitutionRepository.findByIdInSchool(
      substitutionId,
      schoolId,
    );
    return this.mapToEntity(updated ?? existing);
  }

  /**
   * Legacy revert for one weekly entry: cancels its active covers
   * (only those including `date` when given). The weekly row itself was
   * never changed, so cancelling fully restores the original teacher.
   */
  async revertSubstitutionsForTimetable(
    schoolId: string,
    timetableId: string,
    dto: RevertSubstitutionDto,
    actorId?: string | null,
  ) {
    await this.loadTimetableInSchool(schoolId, timetableId);

    const active = dto.date
      ? await this.substitutionRepository.findActiveOverlappingForTimetable(
          schoolId,
          timetableId,
          this.validation.parseDateOnly(dto.date),
          this.validation.parseDateOnly(dto.date),
        )
      : await this.substitutionRepository.listInRange(
          schoolId,
          new Date('1970-01-01T00:00:00.000Z'),
          new Date('2100-01-01T00:00:00.000Z'),
          { status: 'active', timetableId },
        );

    if (active.length === 0) {
      throw new BadRequestException('This timetable entry has no active substitution');
    }

    const cancelled: ReturnType<TimetableSubstitutionService['mapToEntity']>[] = [];
    for (const row of active) {
      cancelled.push(
        await this.cancelSubstitution(schoolId, row.id, { reason: dto.reason }, actorId),
      );
    }
    return { cancelled: cancelled.length, substitutions: cancelled };
  }

  async listSubstitutions(schoolId: string, query: QuerySubstitutionsDto) {
    const today = this.validation.formatDateOnly(new Date());
    const from = this.validation.parseDateOnly(query.from ?? today, 'from');
    const to = this.validation.parseDateOnly(query.to ?? query.from ?? today, 'to');
    if (to < from) {
      throw new BadRequestException('to must be on or after from');
    }

    const rows = await this.substitutionRepository.listInRange(schoolId, from, to, {
      status: query.status,
      timetableId: query.timetableId,
      substituteTeacherId: query.substituteTeacherId,
    });

    return {
      from: this.validation.formatDateOnly(from),
      to: this.validation.formatDateOnly(to),
      substitutions: rows.map((row) => this.mapToEntity(row)),
    };
  }

  /** Teacher actually covering the session on a date (substitute or original). */
  async getEffectiveTeacherId(
    schoolId: string,
    timetableId: string,
    dateValue: string,
  ): Promise<string | null> {
    const timetable = await this.loadTimetableInSchool(schoolId, timetableId);
    const date = this.validation.parseDateOnly(dateValue);
    const active = await this.substitutionRepository.findActiveOverlappingForTimetable(
      schoolId,
      timetableId,
      date,
      date,
    );
    return active[0]?.substituteTeacherId ?? timetable.teacherId;
  }


  /**
   * «حصتي الآن» for the signed-in teacher on a date: their weekly
   * lessons that day plus dated covers where they are the substitute,
   * minus lessons covered by someone else that day. School-scoped;
   * the teacher is the authenticated user (Timetables.teacherId and
   * substituteTeacherId both reference Users). Used to prefill the
   * attendance and grade-entry context instead of making the teacher
   * re-pick class/session every time.
   */
  async getMyLessonContext(
    schoolId: string,
    userId: string,
    dateValue?: string,
    timeValue?: string,
  ) {
    const date = this.validation.parseDateOnly(
      dateValue ?? this.validation.formatDateOnly(new Date()),
    );
    const time = /^\d{2}:\d{2}$/.test(timeValue ?? '')
      ? (timeValue as string)
      : new Date().toISOString().slice(11, 16);
    const dayOfWeek = this.validation.dayOfWeekForDate(date);

    const rows = await this.prisma.timetables.findMany({
      where: {
        schoolId,
        dayOfWeek,
        OR: [{ status: 'active' }, { status: null }],
        AND: [
          {
            OR: [
              { teacherId: userId },
              {
                substitutions: {
                  some: {
                    schoolId,
                    substituteTeacherId: userId,
                    status: 'active',
                    startDate: { lte: date },
                    endDate: { gte: date },
                  },
                },
              },
            ],
          },
        ],
      },
      include: {
        classes: { select: { id: true, name: true, nameAr: true } },
        subjects: { select: { id: true, name: true, nameAr: true } },
        substitutions: {
          where: {
            schoolId,
            status: 'active',
            startDate: { lte: date },
            endDate: { gte: date },
          },
          select: { substituteTeacherId: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const clock = (value: Date | string): string =>
      value instanceof Date ? value.toISOString().slice(11, 16) : String(value).slice(11, 16) || String(value).slice(0, 5);

    const candidates: MyLessonCandidate[] = [];
    for (const row of rows as any[]) {
      const cover = row.substitutions?.[0];
      const iAmSubstitute = cover?.substituteTeacherId === userId;
      // My own lesson covered by a colleague today is not mine to take.
      if (cover && !iAmSubstitute) continue;
      candidates.push({
        id: row.id,
        classId: row.classId ?? null,
        subjectId: row.subjectId ?? null,
        className: row.classes?.name ?? null,
        classNameAr: row.classes?.nameAr ?? null,
        subjectName: row.subjects?.name ?? null,
        subjectNameAr: row.subjects?.nameAr ?? null,
        periodNumber: row.periodNumber ?? null,
        startTime: clock(row.startTime),
        endTime: clock(row.endTime),
        isSubstitution: iAmSubstitute && row.teacherId !== userId,
      });
    }

    const picked = pickMyLesson(candidates, time);
    return {
      date: this.validation.formatDateOnly(date),
      dayOfWeek,
      lesson: picked?.lesson ?? null,
      relation: picked?.relation ?? null,
      lessonsToday: candidates,
    };
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  private async loadTimetableInSchool(schoolId: string, timetableId: string) {
    const timetable = await this.repository.findByIdRaw(timetableId);
    if (!timetable || !timetable.schoolId || timetable.schoolId !== schoolId) {
      throw new NotFoundException(`Timetable entry with ID ${timetableId} not found`);
    }
    return timetable;
  }

  mapToEntity(row: any) {
    const today = this.validation.formatDateOnly(new Date());
    const endDate = this.validation.formatDateOnly(row.endDate);
    return {
      id: row.id,
      schoolId: row.schoolId,
      timetableId: row.timetableId,
      originalTeacherId: row.originalTeacherId,
      originalTeacherName: row.originalTeacher?.fullName ?? null,
      substituteTeacherId: row.substituteTeacherId,
      substituteTeacherName: row.substituteTeacher?.fullName ?? null,
      startDate: this.validation.formatDateOnly(row.startDate),
      endDate,
      status: row.status,
      isExpired: row.status === 'active' && endDate < today,
      reason: row.reason,
      createdBy: row.createdBy,
      cancelledBy: row.cancelledBy,
      cancelledAt: row.cancelledAt,
      cancelReason: row.cancelReason,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      timetable: row.timetables
        ? {
            id: row.timetables.id,
            classId: row.timetables.classId,
            className: row.timetables.classes?.name ?? null,
            subjectId: row.timetables.subjectId,
            subjectName: row.timetables.subjects?.name ?? null,
            dayOfWeek: row.timetables.dayOfWeek,
            startTime: this.validation.dateToTimeString(row.timetables.startTime),
            endTime: this.validation.dateToTimeString(row.timetables.endTime),
            periodNumber: row.timetables.periodNumber,
            location: row.timetables.location,
            termId: row.timetables.termId,
            academicYearId: row.timetables.academicYearId,
          }
        : null,
    };
  }
}
