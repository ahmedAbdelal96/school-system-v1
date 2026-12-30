import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TimetableRepository } from '../repositories/timetable.repository';
import { TimetableValidationService } from './timetable-validation.service';
import { TimetableConflictService } from './timetable-conflict.service';
import { TimetableQueryService } from './timetable-query.service';
import { TimetableSubstitutionService } from './timetable-substitution.service';
import {
  CreateTimetableDto,
  UpdateTimetableDto,
  BulkCreateTimetableDto,
  SubstituteTeacherDto,
} from '../dto';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Write operations for the Timetable module (CQRS - Command side).
 * Handles create, update, delete, bulk create, and substitution.
 */
@Injectable()
export class TimetableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TimetableRepository,
    private readonly validation: TimetableValidationService,
    private readonly conflictService: TimetableConflictService,
    private readonly queryService: TimetableQueryService,
    private readonly countersService: CountersService,
    private readonly substitutionService: TimetableSubstitutionService,
  ) {}

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(dto: CreateTimetableDto) {
    // Run all validations and resolve academic year
    const { resolvedAcademicYearId, resolvedTermId } = await this.validation.validateCreate(dto);

    const result = await this.prisma.$transaction(async (tx) => {
      // Serialize schedule writes per school, then check conflicts
      // inside the transaction: a double-booked class/teacher/room is
      // impossible even under concurrent creates. Term/year matching is
      // wildcard-based (no-term conflicts with term entries).
      await this.repository.lockSchoolSchedule(dto.schoolId, tx);

      const conflictCheck = await this.conflictService.checkConflicts(
        {
          schoolId: dto.schoolId,
          classId: dto.classId,
          teacherId: dto.teacherId,
          location: dto.location,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime,
          endTime: dto.endTime,
          academicYearId: resolvedAcademicYearId,
          termId: resolvedTermId,
        },
        tx,
      );

      if (conflictCheck.hasConflict) {
        throw new ConflictException({
          message: 'Timetable conflicts detected',
          conflicts: conflictCheck.conflicts,
        });
      }
      const created = await this.repository.create(
        {
          schoolId: dto.schoolId,
          academicYearId: resolvedAcademicYearId,
          termId: resolvedTermId,
          classId: dto.classId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
          dayOfWeek: dto.dayOfWeek,
          startTime: this.validation.timeStringToDate(dto.startTime),
          endTime: this.validation.timeStringToDate(dto.endTime),
          periodNumber: dto.periodNumber,
          location: dto.location,
          status: 'active',
        },
        tx,
      );

      await this.countersService.incrementCounters(
        dto.schoolId,
        'timetables',
        { total: 1, active: 1 },
        'list',
        tx as any,
      );

      return created;
    });

    await this.queryService.clearCache(dto.schoolId);
    return this.queryService.mapToEntity(result);
  }

  // =========================================================================
  // BULK CREATE
  // =========================================================================

  async bulkCreate(dto: BulkCreateTimetableDto) {
    this.validation.validateBulkSize(dto.entries);

    // Validate school exists once
    await this.validation.validateSchoolExists(dto.schoolId);

    // Resolve academic year once
    const academicYearId = await this.validation.resolveAcademicYear(
      dto.schoolId,
      dto.academicYearId,
    );

    // Validate each entry and check it against the stored timetable.
    const errors: Array<{ index: number; message: string; code?: string }> = [];
    const candidates: Array<{ index: number; data: any; slot: any }> = [];

    for (let i = 0; i < dto.entries.length; i++) {
      const entry = dto.entries[i];
      try {
        const { resolvedAcademicYearId, resolvedTermId } = await this.validation.validateCreate({
          ...entry,
          schoolId: dto.schoolId,
          academicYearId: entry.academicYearId || dto.academicYearId || academicYearId,
          termId: entry.termId || dto.termId,
        });

        const conflictCheck = await this.conflictService.checkConflicts({
          schoolId: dto.schoolId,
          classId: entry.classId,
          teacherId: entry.teacherId,
          location: entry.location,
          dayOfWeek: entry.dayOfWeek,
          startTime: entry.startTime,
          endTime: entry.endTime,
          academicYearId: resolvedAcademicYearId,
          termId: resolvedTermId,
        });

        if (conflictCheck.hasConflict) {
          errors.push({
            index: i,
            message: conflictCheck.conflicts.map((c) => c.message).join('; '),
          });
          continue;
        }

        candidates.push({
          index: i,
          slot: {
            index: i,
            classId: entry.classId,
            teacherId: entry.teacherId,
            location: entry.location,
            dayOfWeek: entry.dayOfWeek,
            startTime: entry.startTime,
            endTime: entry.endTime,
            academicYearId: resolvedAcademicYearId,
            termId: resolvedTermId,
          },
          data: {
            schoolId: dto.schoolId,
            academicYearId: resolvedAcademicYearId,
            termId: resolvedTermId,
            classId: entry.classId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            dayOfWeek: entry.dayOfWeek,
            startTime: this.validation.timeStringToDate(entry.startTime),
            endTime: this.validation.timeStringToDate(entry.endTime),
            periodNumber: entry.periodNumber,
            location: entry.location,
            status: 'active',
          },
        });
      } catch (error: any) {
        errors.push({
          index: i,
          message: error?.response?.message ?? error.message,
          ...(error?.response?.code ? { code: error.response.code } : {}),
        });
      }
    }

    // Check the batch against itself: two entries in one request must
    // not double-book a class, teacher, or room (term/year wildcard).
    const internalConflicts = this.conflictService.checkInternalBulkConflicts(
      candidates.map((candidate) => candidate.slot),
    );
    const validEntries: any[] = [];
    for (const candidate of candidates) {
      const message = internalConflicts.get(candidate.index);
      if (message) {
        errors.push({ index: candidate.index, message });
      } else {
        validEntries.push(candidate);
      }
    }

    if (validEntries.length === 0) {
      throw new BadRequestException({
        message: 'No valid entries to create',
        errors: errors.sort((a, b) => a.index - b.index),
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Re-check under the per-school schedule lock so a concurrent
      // create cannot slip a double-booking between check and insert.
      await this.repository.lockSchoolSchedule(dto.schoolId, tx);

      const insertable: any[] = [];
      for (const candidate of validEntries) {
        const conflictCheck = await this.conflictService.checkConflicts(
          {
            schoolId: dto.schoolId,
            classId: candidate.slot.classId,
            teacherId: candidate.slot.teacherId,
            location: candidate.slot.location,
            dayOfWeek: candidate.slot.dayOfWeek,
            startTime: candidate.slot.startTime,
            endTime: candidate.slot.endTime,
            academicYearId: candidate.slot.academicYearId,
            termId: candidate.slot.termId,
          },
          tx,
        );
        if (conflictCheck.hasConflict) {
          errors.push({
            index: candidate.index,
            message: conflictCheck.conflicts.map((c) => c.message).join('; '),
          });
        } else {
          insertable.push(candidate.data);
        }
      }

      if (insertable.length === 0) {
        throw new BadRequestException({
          message: 'No valid entries to create',
          errors: errors.sort((a, b) => a.index - b.index),
        });
      }

      const created = await this.repository.createMany(insertable, tx);

      if (created.count > 0) {
        await this.countersService.incrementCounters(
          dto.schoolId,
          'timetables',
          {
            total: created.count,
            active: created.count,
          },
          'list',
          tx as any,
        );
      }

      return created;
    });

    await this.queryService.clearCache(dto.schoolId);

    return {
      created: result.count,
      failed: errors.length,
      total: dto.entries.length,
      errors: errors.length > 0 ? errors.sort((a, b) => a.index - b.index) : undefined,
    };
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async update(id: string, dto: UpdateTimetableDto) {
    const existing = await this.validation.validateTimetableExistsRaw(id);
    if (existing.versionEntryId) {
      throw new ConflictException(
        'هذه الحصة جزء من نسخة جدول منشورة فلا تُعدَّل منفردة — عدّل الجدول من محرر الجدول الشبكي (مسودة جديدة ثم اعتماد ونشر)',
      );
    }
    const schoolId = dto.schoolId || existing.schoolId || '';

    // Validate time range if changed
    const startTime = dto.startTime || this.validation.dateToTimeString(existing.startTime);
    const endTime = dto.endTime || this.validation.dateToTimeString(existing.endTime);

    if (dto.startTime || dto.endTime) {
      this.validation.validateTimeRange(startTime, endTime);
      this.validation.validateSchoolHours(startTime, endTime);
    }

    // Validate changed entities inside the entry's school
    if (dto.teacherId) {
      await this.validation.validateTeacherExists(dto.teacherId, schoolId || undefined);
    }
    if (dto.subjectId) {
      await this.validation.validateSubjectExists(dto.subjectId, schoolId || undefined);
    }
    if (dto.classId) {
      await this.validation.validateClassBelongsToSchool(dto.classId, schoolId);
    }
    if (dto.termId) {
      const term = await this.validation.validateTermExists(dto.termId);
      if (existing.academicYearId && term.academicYearId !== existing.academicYearId) {
        throw new BadRequestException(
          `Term "${term.name}" does not belong to the entry's academic year`,
        );
      }
    }

    // Teaching-assignment gate on identity change: moving the session
    // to another class/subject/term requires that subject to be
    // assigned to the resulting class in the entry's year/term.
    if (dto.classId || dto.subjectId || dto.termId !== undefined) {
      const resultClassId = dto.classId || existing.classId;
      const resultSubjectId = dto.subjectId || existing.subjectId;
      if (schoolId && resultClassId && resultSubjectId) {
        await this.validation.assertSubjectAssignedToClass({
          schoolId,
          classId: resultClassId,
          subjectId: resultSubjectId,
          academicYearId: existing.academicYearId,
          termId: dto.termId !== undefined ? dto.termId : existing.termId,
        });
      }
    }

    // A term change alone can create a conflict (term entry vs no-term
    // entry), so it counts as a schedule change.
    const scheduleChanged =
      dto.dayOfWeek ||
      dto.startTime ||
      dto.endTime ||
      dto.classId ||
      dto.teacherId !== undefined ||
      dto.location !== undefined ||
      dto.termId !== undefined;

    // Build update data - only include changed fields
    const updateData: any = { updatedAt: new Date() };
    if (dto.classId) updateData.classId = dto.classId;
    if (dto.subjectId) updateData.subjectId = dto.subjectId;
    if (dto.teacherId !== undefined) updateData.teacherId = dto.teacherId;
    if (dto.termId !== undefined) updateData.termId = dto.termId;
    if (dto.dayOfWeek) updateData.dayOfWeek = dto.dayOfWeek;
    if (dto.startTime) updateData.startTime = this.validation.timeStringToDate(dto.startTime);
    if (dto.endTime) updateData.endTime = this.validation.timeStringToDate(dto.endTime);
    if (dto.periodNumber !== undefined) updateData.periodNumber = dto.periodNumber;
    if (dto.location !== undefined) updateData.location = dto.location;

    const result = await this.prisma.$transaction(async (tx) => {
      if (scheduleChanged && schoolId) {
        await this.repository.lockSchoolSchedule(schoolId, tx);
        const conflictCheck = await this.conflictService.checkConflicts(
          {
            schoolId,
            excludeId: id,
            classId: dto.classId || existing.classId || undefined,
            teacherId:
              dto.teacherId !== undefined ? dto.teacherId : existing.teacherId || undefined,
            location: dto.location !== undefined ? dto.location : existing.location || undefined,
            dayOfWeek: dto.dayOfWeek || existing.dayOfWeek || '',
            startTime,
            endTime,
            academicYearId: existing.academicYearId || undefined,
            termId: dto.termId !== undefined ? dto.termId : existing.termId || undefined,
          },
          tx,
        );

        if (conflictCheck.hasConflict) {
          throw new ConflictException({
            message: 'Timetable conflicts detected',
            conflicts: conflictCheck.conflicts,
          });
        }
      }

      return this.repository.update(id, updateData, tx);
    });

    await this.queryService.clearCache(existing.schoolId || '');
    return this.queryService.mapToEntity(result);
  }

  // =========================================================================
  // DELETE
  // =========================================================================

  async remove(id: string) {
    await this.validation.validateCanDelete(id);
    const existing = await this.validation.validateTimetableExistsRaw(id);

    await this.prisma.$transaction(async (tx) => {
      await this.repository.delete(id, tx);

      if (existing.schoolId) {
        await this.countersService.incrementCounters(
          existing.schoolId,
          'timetables',
          {
            total: -1,
            ...(existing.status ? { [String(existing.status).toLowerCase()]: -1 } : {}),
          },
          'list',
          tx as any,
        );
      }
    });

    await this.queryService.clearCache(existing.schoolId || '');
    return { message: 'Timetable entry deleted successfully' };
  }

  /**
   * Clear all timetable entries for a class (useful when rebuilding schedule)
   */
  async clearClassTimetable(classId: string, schoolId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const deleted = await this.repository.deleteMany({ classId, schoolId, status: 'active' }, tx);

      if (deleted.count > 0) {
        await this.countersService.incrementCounters(
          schoolId,
          'timetables',
          {
            total: -deleted.count,
            active: -deleted.count,
          },
          'list',
          tx as any,
        );
      }

      return deleted;
    });

    await this.queryService.clearCache(schoolId);
    return {
      message: `Cleared ${result.count} timetable entries for class`,
      deleted: result.count,
    };
  }

  // =========================================================================
  // SUBSTITUTION (dated layer over the weekly timetable)
  // =========================================================================

  /**
   * Legacy entry point: creates a dated substitution record. The weekly
   * entry itself is never mutated, so it stays visible to conflict
   * checks and the original teacher is preserved.
   */
  async substituteTeacher(
    schoolId: string,
    id: string,
    dto: SubstituteTeacherDto,
    actorId?: string | null,
  ) {
    const startDate = dto.startDate ?? dto.date;
    if (!startDate) {
      throw new BadRequestException('date or startDate is required');
    }
    const result = await this.substitutionService.createSubstitution(
      schoolId,
      id,
      {
        substituteTeacherId: dto.substituteTeacherId,
        startDate,
        endDate: dto.endDate,
        reason: dto.reason,
      },
      actorId,
    );
    await this.queryService.clearCache(schoolId);
    return result;
  }

  /**
   * Legacy revert: cancels the entry's active dated covers. The weekly
   * row was never changed, so this fully restores the original teacher.
   */
  async revertSubstitution(
    schoolId: string,
    id: string,
    dto: { date?: string; reason?: string } = {},
    actorId?: string | null,
  ) {
    const result = await this.substitutionService.revertSubstitutionsForTimetable(
      schoolId,
      id,
      dto,
      actorId,
    );
    await this.queryService.clearCache(schoolId);
    return result;
  }

  // =========================================================================
  // CLONE
  // =========================================================================

  /**
   * Clone timetable from one academic year to another.
   * Copies all active entries, resets substitution fields.
   */
  async cloneTimetable(
    schoolId: string,
    sourceAcademicYearId: string,
    targetAcademicYearId: string,
  ) {
    await this.validation.validateSchoolExists(schoolId);
    await this.validation.validateAcademicYearExists(sourceAcademicYearId);
    await this.validation.validateAcademicYearExists(targetAcademicYearId);

    // Check target doesn't already have entries
    const existingCount = await this.repository.count({
      schoolId,
      academicYearId: targetAcademicYearId,
    });

    if (existingCount > 0) {
      throw new ConflictException(
        `Target academic year already has ${existingCount} timetable entries. ` +
          `Clear them first or choose a different target.`,
      );
    }

    // Fetch source entries
    const sourceEntries = await this.repository.findMany({
      schoolId,
      academicYearId: sourceAcademicYearId,
      status: 'active',
    });

    if (sourceEntries.length === 0) {
      throw new BadRequestException(
        'No active timetable entries found in the source academic year',
      );
    }

    // Clone entries. Terms belong to the source year, so cloned entries
    // carry no term; with wildcard term matching they then conflict with
    // any term-scoped entry, which the checks below enforce instead of
    // silently double-booking.
    const clonedData = sourceEntries.map((entry) => ({
      schoolId: entry.schoolId!,
      academicYearId: targetAcademicYearId,
      termId: null,
      classId: entry.classId,
      subjectId: entry.subjectId,
      teacherId: entry.teacherId,
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
      periodNumber: entry.periodNumber,
      location: entry.location,
      status: 'active',
    }));

    // Dropping terms can make the clone conflict with itself (e.g. the
    // same slot scheduled in term 1 and term 2 of the source year).
    const internalConflicts = this.conflictService.checkInternalBulkConflicts(
      clonedData.map((entry, index) => ({
        index,
        classId: entry.classId,
        teacherId: entry.teacherId,
        location: entry.location,
        dayOfWeek: entry.dayOfWeek ?? '',
        startTime: this.validation.dateToTimeString(entry.startTime),
        endTime: this.validation.dateToTimeString(entry.endTime),
        academicYearId: targetAcademicYearId,
        termId: null,
      })),
    );
    if (internalConflicts.size > 0) {
      throw new ConflictException({
        message:
          'Cloning would double-book sessions that were separated by term in the source year',
        conflicts: [...internalConflicts.entries()].map(([index, message]) => ({
          index,
          message,
        })),
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await this.repository.lockSchoolSchedule(schoolId, tx);

      for (const entry of clonedData) {
        const conflictCheck = await this.conflictService.checkConflicts(
          {
            schoolId,
            classId: entry.classId ?? undefined,
            teacherId: entry.teacherId ?? undefined,
            location: entry.location ?? undefined,
            dayOfWeek: entry.dayOfWeek ?? '',
            startTime: this.validation.dateToTimeString(entry.startTime),
            endTime: this.validation.dateToTimeString(entry.endTime),
            academicYearId: targetAcademicYearId,
          },
          tx,
        );
        if (conflictCheck.hasConflict) {
          throw new ConflictException({
            message: 'Cloned timetable conflicts with existing entries',
            conflicts: conflictCheck.conflicts,
          });
        }
      }

      const created = await this.repository.createMany(clonedData as any[], tx);

      if (created.count > 0) {
        await this.countersService.incrementCounters(
          schoolId,
          'timetables',
          {
            total: created.count,
            active: created.count,
          },
          'list',
          tx as any,
        );
      }

      return created;
    });

    await this.queryService.clearCache(schoolId);
    const unassigned = await this.validation.findUnassignedClassSubjects(
      schoolId,
      targetAcademicYearId,
      clonedData,
    );
    return {
      message: `Cloned ${result.count} timetable entries to new academic year`,
      cloned: result.count,
      sourceAcademicYearId,
      targetAcademicYearId,
      warnings: unassigned.map((pair) => ({
        code: 'SUBJECT_NOT_ASSIGNED_TO_CLASS',
        message:
          'مادة في الجدول المنسوخ غير مسندة لشعبتها في السنة الجديدة — انسخ إسناد التدريس أو أسندها من شاشة «إسناد التدريس»',
        classId: pair.classId,
        subjectId: pair.subjectId,
      })),
    };
  }
}
