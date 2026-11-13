import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TimetableRepository } from '../repositories/timetable.repository';
import { TimetableValidationService } from './timetable-validation.service';
import { TimetableConflictService } from './timetable-conflict.service';
import { TimetableQueryService } from './timetable-query.service';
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
  ) {}

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(dto: CreateTimetableDto) {
    // Run all validations and resolve academic year
    const { resolvedAcademicYearId, resolvedTermId } = await this.validation.validateCreate(dto);

    // Check conflicts
    const conflictCheck = await this.conflictService.checkConflicts({
      schoolId: dto.schoolId,
      classId: dto.classId,
      teacherId: dto.teacherId,
      location: dto.location,
      dayOfWeek: dto.dayOfWeek,
      startTime: dto.startTime,
      endTime: dto.endTime,
      academicYearId: resolvedAcademicYearId,
      termId: resolvedTermId,
    });

    if (conflictCheck.hasConflict) {
      throw new ConflictException({
        message: 'Timetable conflicts detected',
        conflicts: conflictCheck.conflicts,
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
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

    // Validate each entry's entities and check for conflicts
    const errors: Array<{ index: number; message: string }> = [];
    const validEntries: any[] = [];

    for (let i = 0; i < dto.entries.length; i++) {
      const entry = dto.entries[i];
      try {
        // Validate each entry's entities and check for conflicts
        const { resolvedAcademicYearId, resolvedTermId } = await this.validation.validateCreate({
          ...entry,
          schoolId: dto.schoolId,
          academicYearId: entry.academicYearId || dto.academicYearId || academicYearId,
        });

        // Check conflicts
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

        validEntries.push({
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
        });
      } catch (error: any) {
        errors.push({ index: i, message: error.message });
      }
    }

    if (validEntries.length === 0) {
      throw new BadRequestException({
        message: 'No valid entries to create',
        errors,
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.createMany(validEntries, tx);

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
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async update(id: string, dto: UpdateTimetableDto) {
    const existing = await this.validation.validateTimetableExistsRaw(id);

    // Validate time range if changed
    const startTime = dto.startTime || this.validation.dateToTimeString(existing.startTime);
    const endTime = dto.endTime || this.validation.dateToTimeString(existing.endTime);

    if (dto.startTime || dto.endTime) {
      this.validation.validateTimeRange(startTime, endTime);
      this.validation.validateSchoolHours(startTime, endTime);
    }

    // Validate changed entities
    if (dto.teacherId) {
      await this.validation.validateTeacherExists(dto.teacherId);
    }
    if (dto.subjectId) {
      await this.validation.validateSubjectExists(dto.subjectId);
    }
    if (dto.classId) {
      await this.validation.validateClassExists(dto.classId);
    }

    // Check conflicts if any schedule-related field changed
    const scheduleChanged =
      dto.dayOfWeek || dto.startTime || dto.endTime || dto.classId || dto.teacherId || dto.location;

    if (scheduleChanged) {
      const conflictCheck = await this.conflictService.checkConflicts({
        schoolId: dto.schoolId || existing.schoolId || '',
        excludeId: id,
        classId: dto.classId || existing.classId || undefined,
        teacherId: dto.teacherId !== undefined ? dto.teacherId : existing.teacherId || undefined,
        location: dto.location !== undefined ? dto.location : existing.location || undefined,
        dayOfWeek: dto.dayOfWeek || existing.dayOfWeek || '',
        startTime,
        endTime,
        academicYearId: existing.academicYearId || undefined,
        termId: dto.termId !== undefined ? dto.termId : existing.termId || undefined,
      });

      if (conflictCheck.hasConflict) {
        throw new ConflictException({
          message: 'Timetable conflicts detected',
          conflicts: conflictCheck.conflicts,
        });
      }
    }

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
  // SUBSTITUTION
  // =========================================================================

  /**
   * Assign a substitute teacher for a specific date.
   * Creates a new 'substituted' entry and marks the original.
   */
  async substituteTeacher(id: string, dto: SubstituteTeacherDto) {
    const { timetable } = await this.validation.validateSubstitution(
      id,
      dto.substituteTeacherId,
      new Date(dto.date),
    );

    // Check substitute teacher has no conflict on that day/time
    const dayOfWeek = timetable.dayOfWeek || '';
    const startTime = this.validation.dateToTimeString(timetable.startTime);
    const endTime = this.validation.dateToTimeString(timetable.endTime);

    const conflictCheck = await this.conflictService.checkConflicts({
      schoolId: timetable.schoolId || '',
      teacherId: dto.substituteTeacherId,
      dayOfWeek,
      startTime,
      endTime,
      excludeId: id,
    });

    if (conflictCheck.hasConflict) {
      throw new ConflictException({
        message: 'Substitute teacher has a conflict at this time',
        conflicts: conflictCheck.conflicts,
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(
        id,
        {
          status: 'substituted',
          originalTeacherId: timetable.teacherId,
          teacherId: dto.substituteTeacherId,
          substitutionDate: new Date(dto.date),
          substitutionReason: dto.reason,
          updatedAt: new Date(),
        },
        tx,
      );

      if (timetable.schoolId) {
        await this.countersService.transitionStatus(
          timetable.schoolId,
          'timetables',
          String(timetable.status || 'active'),
          'substituted',
          'list',
          tx as any,
        );
      }

      return updated;
    });

    await this.queryService.clearCache(timetable.schoolId || '');
    return this.queryService.mapToEntity(result);
  }

  /**
   * Revert a substitution back to the original teacher
   */
  async revertSubstitution(id: string) {
    const timetable = await this.validation.validateTimetableExistsRaw(id);

    if (timetable.status !== 'substituted') {
      throw new BadRequestException('This timetable entry is not substituted');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(
        id,
        {
          status: 'active',
          teacherId: timetable.originalTeacherId,
          originalTeacherId: null,
          substitutionDate: null,
          substitutionReason: null,
          updatedAt: new Date(),
        },
        tx,
      );

      if (timetable.schoolId) {
        await this.countersService.transitionStatus(
          timetable.schoolId,
          'timetables',
          'substituted',
          'active',
          'list',
          tx as any,
        );
      }

      return updated;
    });

    await this.queryService.clearCache(timetable.schoolId || '');
    return this.queryService.mapToEntity(result);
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

    // Clone entries
    const clonedData = sourceEntries.map((entry) => ({
      schoolId: entry.schoolId!,
      academicYearId: targetAcademicYearId,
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

    const result = await this.prisma.$transaction(async (tx) => {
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
    return {
      message: `Cloned ${result.count} timetable entries to new academic year`,
      cloned: result.count,
      sourceAcademicYearId,
      targetAcademicYearId,
    };
  }
}
