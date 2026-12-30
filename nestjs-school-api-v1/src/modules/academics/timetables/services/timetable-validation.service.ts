import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { AttendanceContextType } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TimetableRepository } from '../repositories/timetable.repository';
import { AcademicContextService } from '../../academic-years/services/academic-context.service';

/**
 * Centralized business rules for the Timetable module.
 * All validation logic lives here - throws NestJS exceptions on failure.
 */
@Injectable()
export class TimetableValidationService {
  // School working days (configurable per school in future)
  static readonly VALID_DAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  // Limits
  static readonly MAX_BULK_SIZE = 100;
  static readonly MAX_PERIODS_PER_DAY = 12;
  static readonly SCHOOL_START = '06:00';
  static readonly SCHOOL_END = '22:00';

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TimetableRepository,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  // =========================================================================
  // EXISTENCE VALIDATIONS
  // =========================================================================

  async validateTimetableExists(id: string) {
    const timetable = await this.repository.findById(id);
    if (!timetable) {
      throw new NotFoundException(`Timetable entry with ID ${id} not found`);
    }
    return timetable;
  }

  async validateTimetableExistsRaw(id: string) {
    const timetable = await this.repository.findByIdRaw(id);
    if (!timetable) {
      throw new NotFoundException(`Timetable entry with ID ${id} not found`);
    }
    return timetable;
  }

  async validateSchoolExists(schoolId: string) {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, name: true },
    });
    if (!school) {
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
    return school;
  }

  async validateClassExists(classId: string) {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { id: true, name: true, schoolId: true, gradeLevelId: true },
    });
    if (!classEntity) {
      throw new NotFoundException(`Class with ID ${classId} not found`);
    }
    return classEntity;
  }

  async validateSubjectExists(subjectId: string, schoolId?: string) {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { id: true, name: true, schoolId: true },
    });
    if (!subject || (schoolId && subject.schoolId !== schoolId)) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found`);
    }
    return subject;
  }

  async validateTeacherExists(teacherId: string, schoolId?: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        fullName: true,
        status: true,
        schoolId: true,
        isDeleted: true,
        roles: { select: { name: true } },
      },
    });
    if (!user || user.isDeleted || (schoolId && user.schoolId !== schoolId)) {
      throw new NotFoundException(`Teacher with ID ${teacherId} not found`);
    }
    if (user.roles?.name !== 'Teacher') {
      throw new BadRequestException(`User "${user.fullName}" does not have the Teacher role`);
    }
    if (user.status !== 'Active') {
      throw new BadRequestException(`Teacher "${user.fullName}" account is ${user.status}`);
    }
    return user;
  }

  async validateAcademicYearExists(academicYearId: string) {
    const year = await this.prisma.academicYears.findUnique({
      where: { id: academicYearId },
      select: { id: true, name: true, status: true },
    });
    if (!year) {
      throw new NotFoundException(`Academic Year with ID ${academicYearId} not found`);
    }
    return year;
  }

  async validateTermExists(termId: string) {
    const term = await this.prisma.academicTerms.findUnique({
      where: { id: termId },
      select: { id: true, name: true, status: true, academicYearId: true },
    });
    if (!term) {
      throw new NotFoundException(`Academic Term with ID ${termId} not found`);
    }
    return term;
  }

  // =========================================================================
  // TIME VALIDATIONS
  // =========================================================================

  validateTimeRange(startTime: string, endTime: string): void {
    const start = this.timeToMinutes(startTime);
    const end = this.timeToMinutes(endTime);

    if (start >= end) {
      throw new BadRequestException(
        `Start time (${startTime}) must be before end time (${endTime})`,
      );
    }

    // Minimum 15 minutes session
    if (end - start < 15) {
      throw new BadRequestException('Session duration must be at least 15 minutes');
    }

    // Maximum 3 hours session
    if (end - start > 180) {
      throw new BadRequestException('Session duration cannot exceed 3 hours');
    }
  }

  validateSchoolHours(startTime: string, endTime: string): void {
    const schoolStart = this.timeToMinutes(TimetableValidationService.SCHOOL_START);
    const schoolEnd = this.timeToMinutes(TimetableValidationService.SCHOOL_END);
    const start = this.timeToMinutes(startTime);
    const end = this.timeToMinutes(endTime);

    if (start < schoolStart || end > schoolEnd) {
      throw new BadRequestException(
        `Session must be within school hours (${TimetableValidationService.SCHOOL_START} - ${TimetableValidationService.SCHOOL_END})`,
      );
    }
  }

  // =========================================================================
  // BUSINESS RULE VALIDATIONS
  // =========================================================================

  /**
   * Validates class belongs to the specified school
   */
  async validateClassBelongsToSchool(classId: string, schoolId: string): Promise<void> {
    const cls = await this.validateClassExists(classId);
    if (cls.schoolId !== schoolId) {
      throw new BadRequestException(`Class "${cls.name}" does not belong to the specified school`);
    }
  }

  /**
   * Get or resolve the academic year ID.
   * If provided, validates it. Otherwise, finds the current active one.
   */
  async resolveAcademicYear(
    schoolId: string,
    academicYearId?: string,
  ): Promise<string | undefined> {
    if (academicYearId) {
      await this.validateAcademicYearExists(academicYearId);
      return academicYearId;
    }

    // Auto-assign current active academic year
    const current = this.academicContext
      ? await this.academicContext.getCurrentYear(schoolId)
      : await this.prisma.academicYears.findFirst({
          where: { schoolId, status: 'active' },
          orderBy: { startDate: 'desc' },
          select: { id: true },
        });

    return current?.id;
  }

  /**
   * Resolve educational term based on provided ID or active status
   */
  async resolveAcademicTerm(
    schoolId: string,
    academicYearId: string,
    termId?: string,
  ): Promise<string | undefined> {
    if (termId) {
      const term = await this.validateTermExists(termId);
      if (term.academicYearId !== academicYearId) {
        throw new BadRequestException(
          `Term "${term.name}" does not belong to the specified academic year`,
        );
      }
      return termId;
    }

    // Auto-assign current active term for that year
    const current = this.academicContext
      ? await this.academicContext.getCurrentTerm(schoolId, academicYearId)
      : await this.prisma.academicTerms.findFirst({
          where: { schoolId, academicYearId, status: 'active' },
          orderBy: { startDate: 'desc' },
          select: { id: true },
        });

    return current?.id;
  }

  /**
   * Validate a timetable can be deleted (no future attendance linked)
   */
  async validateCanDelete(id: string): Promise<void> {
    const existing = await this.validateTimetableExistsRaw(id);
    if (existing.versionEntryId) {
      throw new ConflictException(
        'هذه الحصة جزء من نسخة جدول منشورة فلا تُحذف منفردة — عدّل الجدول من محرر الجدول الشبكي (مسودة جديدة ثم اعتماد ونشر)',
      );
    }

    // Check if there's attendance linked to this timetable
    const attendanceCount = await this.prisma.attendance.count({
      where: {
        timetableId: id,
        contextType: AttendanceContextType.CLASS_SESSION,
        isDeleted: false,
      },
    });

    if (attendanceCount > 0) {
      throw new ConflictException(
        `Cannot delete timetable entry - it has ${attendanceCount} attendance record(s) linked. ` +
          `Consider cancelling instead of deleting.`,
      );
    }

    return;
  }

  // =========================================================================
  // DATE HELPERS (substitution layer)
  // =========================================================================

  /** Parse a strict YYYY-MM-DD calendar date as UTC midnight. */
  parseDateOnly(value: string, field = 'date'): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${field} must be in YYYY-MM-DD format`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || this.formatDateOnly(date) !== value) {
      throw new BadRequestException(`${field} is not a valid calendar date`);
    }
    return date;
  }

  formatDateOnly(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  /** English weekday name (matching Timetables.dayOfWeek) for a date. */
  dayOfWeekForDate(date: Date): string {
    return TimetableValidationService.VALID_DAYS[(date.getUTCDay() + 6) % 7];
  }

  /**
   * Every date in [startDate, endDate] on which the weekly session
   * actually occurs. Rejects inverted/oversized ranges and ranges that
   * contain no occurrence of the session's weekday.
   */
  substitutionOccurrences(dayOfWeek: string, startDate: Date, endDate: Date): Date[] {
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }
    const rangeDays = Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    if (rangeDays > 366) {
      throw new BadRequestException('Substitution range cannot exceed 366 days');
    }
    const occurrences: Date[] = [];
    for (let offset = 0; offset < rangeDays; offset++) {
      const date = new Date(startDate.getTime() + offset * 86_400_000);
      if (this.dayOfWeekForDate(date) === dayOfWeek) {
        occurrences.push(date);
      }
    }
    if (occurrences.length === 0) {
      throw new BadRequestException(
        `No ${dayOfWeek} session occurs between ${this.formatDateOnly(startDate)} and ${this.formatDateOnly(endDate)}`,
      );
    }
    return occurrences;
  }

  /**
   * Validate substitution request against the dated layer: the weekly
   * entry must belong to the school and be live, the substitute must be
   * an active teacher of the same school, and the range must contain at
   * least one real occurrence of the session.
   */
  async validateSubstitution(
    schoolId: string,
    timetableId: string,
    substituteTeacherId: string,
    startDate: Date,
    endDate: Date,
  ) {
    const timetable = await this.validateTimetableExistsRaw(timetableId);
    if (!timetable.schoolId || timetable.schoolId !== schoolId) {
      throw new NotFoundException(`Timetable entry with ID ${timetableId} not found`);
    }
    if (timetable.status === 'cancelled') {
      throw new BadRequestException('Cannot substitute a cancelled timetable entry');
    }
    if (timetable.status === 'archived') {
      throw new BadRequestException(
        'هذه الحصة من نسخة جدول سابقة مؤرشفة — البديل يكون على حصة الجدول المنشور الحالي',
      );
    }
    if (!timetable.dayOfWeek) {
      throw new BadRequestException('Timetable entry has no day of week');
    }

    const teacher = await this.validateTeacherExists(substituteTeacherId, schoolId);

    if (timetable.teacherId === substituteTeacherId) {
      throw new BadRequestException(
        'Substitute teacher must be different from the original teacher',
      );
    }

    const occurrences = this.substitutionOccurrences(timetable.dayOfWeek, startDate, endDate);

    return { timetable, teacher, occurrences };
  }

  // =========================================================================
  // BULK VALIDATIONS
  // =========================================================================

  validateBulkSize(items: any[]): void {
    if (!items || items.length === 0) {
      throw new BadRequestException('At least one timetable entry is required');
    }
    if (items.length > TimetableValidationService.MAX_BULK_SIZE) {
      throw new BadRequestException(
        `Bulk operation limited to ${TimetableValidationService.MAX_BULK_SIZE} entries. Received: ${items.length}`,
      );
    }
  }

  // =========================================================================
  // TEACHING-ASSIGNMENT GATE (phase 1 decision: reject, with the fix)
  // =========================================================================

  /**
   * A timetable session may only carry a subject that is assigned to the
   * class (teaching assignment) for the session's year/term. Decision:
   * REJECT with an Arabic message naming the fix, instead of silently
   * scheduling an unassigned subject. Covering assignment = same
   * school/class/subject and (year matches or legacy undated row) and
   * (year-wide row, or term matches the session term). A term-specific
   * assignment does not cover a year-wide (no-term) session. When the
   * session has no resolved academic year (school without an active
   * year), any assignment for the class subject covers it, because the
   * session itself is undated.
   */
  async assertSubjectAssignedToClass(params: {
    schoolId: string;
    classId: string;
    subjectId: string;
    academicYearId?: string | null;
    termId?: string | null;
  }): Promise<void> {
    const covering = await this.prisma.classSubjects.findFirst({
      where: {
        schoolId: params.schoolId,
        classId: params.classId,
        subjectId: params.subjectId,
        ...(params.academicYearId
          ? {
              OR: [{ academicYearId: params.academicYearId }, { academicYearId: null }],
            }
          : {}),
        AND: [
          {
            OR: params.termId ? [{ termId: null }, { termId: params.termId }] : [{ termId: null }],
          },
        ],
      },
      select: { id: true },
    });
    if (!covering) {
      throw new BadRequestException({
        code: 'SUBJECT_NOT_ASSIGNED_TO_CLASS',
        message:
          'المادة غير مسندة لهذه الشعبة في السنة/الترم المحدد — أسند المادة للشعبة أولًا من شاشة «إسناد التدريس» ثم أضف الحصة للجدول',
      });
    }
  }

  /**
   * Class/subject pairs with no year-wide (or legacy undated) assignment
   * in the given year. Used by timetable clone, which intentionally
   * does not hard-reject (the source year was valid; the admin copies
   * assignments next) but must report the gap explicitly.
   */
  async findUnassignedClassSubjects(
    schoolId: string,
    academicYearId: string,
    pairs: Array<{ classId: string | null; subjectId: string | null }>,
  ): Promise<Array<{ classId: string; subjectId: string }>> {
    const unique = new Map<string, { classId: string; subjectId: string }>();
    for (const pair of pairs) {
      if (pair.classId && pair.subjectId) {
        unique.set(`${pair.classId}:${pair.subjectId}`, {
          classId: pair.classId,
          subjectId: pair.subjectId,
        });
      }
    }
    if (unique.size === 0) return [];
    const assignments = await this.prisma.classSubjects.findMany({
      where: {
        schoolId,
        termId: null,
        OR: [{ academicYearId }, { academicYearId: null }],
        classId: { in: [...new Set([...unique.values()].map((p) => p.classId))] },
      },
      select: { classId: true, subjectId: true },
    });
    const covered = new Set(assignments.map((a) => `${a.classId}:${a.subjectId}`));
    return [...unique.entries()].filter(([key]) => !covered.has(key)).map(([, pair]) => pair);
  }

  // =========================================================================
  // COMPOSITE VALIDATIONS (for create/update)
  // =========================================================================

  /**
   * Run all validations needed for creating a timetable entry
   */
  async validateCreate(dto: {
    schoolId: string;
    classId: string;
    subjectId: string;
    teacherId?: string;
    academicYearId?: string;
    termId?: string;
    startTime: string;
    endTime: string;
  }): Promise<{ resolvedAcademicYearId?: string; resolvedTermId?: string }> {
    // Time validations
    this.validateTimeRange(dto.startTime, dto.endTime);
    this.validateSchoolHours(dto.startTime, dto.endTime);

    // Entity existence - parallel for performance
    const validations: Promise<any>[] = [
      this.validateSchoolExists(dto.schoolId),
      this.validateClassExists(dto.classId),
      this.validateSubjectExists(dto.subjectId, dto.schoolId),
    ];

    if (dto.teacherId) {
      validations.push(this.validateTeacherExists(dto.teacherId, dto.schoolId));
    }

    await Promise.all(validations);

    // Class belongs to school
    await this.validateClassBelongsToSchool(dto.classId, dto.schoolId);

    // Resolve academic year
    const resolvedAcademicYearId = await this.resolveAcademicYear(dto.schoolId, dto.academicYearId);

    // Resolve academic term
    let resolvedTermId: string | undefined;
    if (resolvedAcademicYearId) {
      resolvedTermId = await this.resolveAcademicTerm(
        dto.schoolId,
        resolvedAcademicYearId,
        dto.termId,
      );
    }

    // The subject must be assigned to this class for the year/term.
    await this.assertSubjectAssignedToClass({
      schoolId: dto.schoolId,
      classId: dto.classId,
      subjectId: dto.subjectId,
      academicYearId: resolvedAcademicYearId,
      termId: resolvedTermId,
    });

    return { resolvedAcademicYearId, resolvedTermId };
  }

  // =========================================================================
  // UTILITY METHODS
  // =========================================================================

  /**
   * Convert HH:MM string to minutes since midnight
   */
  timeToMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  }

  /**
   * Convert HH:MM to Date (1970-01-01 base) for DB storage
   */
  timeStringToDate(timeStr: string): Date {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const date = new Date('1970-01-01T00:00:00.000Z');
    date.setUTCHours(hours, minutes, 0, 0);
    return date;
  }

  /**
   * Convert Date (Time field) to HH:MM string
   */
  dateToTimeString(date: Date): string {
    const hours = date.getUTCHours().toString().padStart(2, '0');
    const minutes = date.getUTCMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  /**
   * Check if two time ranges overlap.
   * Adjacent sessions (end1 === start2) are NOT considered overlapping.
   */
  timeRangesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
    const s1 = this.timeToMinutes(start1);
    const e1 = this.timeToMinutes(end1);
    const s2 = this.timeToMinutes(start2);
    const e2 = this.timeToMinutes(end2);

    return s1 < e2 && e1 > s2;
  }
}
