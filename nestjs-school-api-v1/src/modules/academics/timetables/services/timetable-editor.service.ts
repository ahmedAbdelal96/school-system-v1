import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CurriculumScopeService } from '../../curriculum/services/curriculum-scope.service';
import {
  CreateDraftDto,
  GenerateGridDto,
  QueryVersionsDto,
  SaveGridEntriesDto,
} from '../dto/timetable-editor.dto';
import { DayStructureService } from './day-structure.service';
import {
  BusySlot,
  CompletenessAssignment,
  DAY_NAMES_AR,
  ResolvedGridEntry,
  checkGridConflicts,
  computeCompleteness,
  generateGrid,
} from './timetable-grid';

interface Scope {
  academicYearId: string;
  termId: string | null;
}

type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * Timetable grid editor (محرر الجدول الشبكي): versioned section
 * timetables on a day structure.
 *
 * Lifecycle: draft (editable grid) -> approved (locked, checked) ->
 * published (immutable, materialized into the live Timetables rows).
 * Editing a published/approved version means copying it into a new
 * draft; the published history is kept (archived versions).
 *
 * Conflict universe for a draft save / approve / publish, all inside
 * the authenticated school and overlapping year/term scopes:
 * other sections' published versions + live legacy rows (manual
 * entries) as hard errors, dated substitutions as warnings. The
 * section's own published version and manual rows in the exact scope
 * are excluded because publishing supersedes/archives them.
 */
@Injectable()
export class TimetableEditorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: CurriculumScopeService,
    private readonly dayStructures: DayStructureService,
  ) {}

  // ------------------------------------------------------------------
  // Scope / entity loading (all school-bound; foreign ids read as 404)
  // ------------------------------------------------------------------

  private async resolveScope(
    schoolId: string,
    academicYearId?: string,
    termId?: string | null,
  ): Promise<Scope> {
    let yearId = academicYearId;
    if (!yearId) {
      yearId = (await this.scope.currentAcademicYearId(schoolId)) ?? undefined;
      if (!yearId) {
        throw new BadRequestException(
          'لا توجد سنة دراسية نشطة لهذه المدرسة — حدّد السنة الدراسية أو فعّل سنة أولًا',
        );
      }
    }
    await this.scope.ensureAcademicYear(schoolId, yearId);
    if (termId) await this.scope.ensureTerm(schoolId, yearId, termId);
    return { academicYearId: yearId, termId: termId ?? null };
  }

  private async loadSection(schoolId: string, sectionId: string) {
    const section = await this.prisma.classes.findFirst({
      where: { id: sectionId, schoolId, isDeleted: false },
      select: {
        id: true,
        name: true,
        nameAr: true,
        gradeLevelId: true,
        gradeLevels: { select: { id: true, name: true, nameAr: true, stage: true } },
      },
    });
    if (!section) throw new NotFoundException('الشعبة غير موجودة في هذه المدرسة');
    return section;
  }

  private sectionName(section: { name: string; nameAr?: string | null }): string {
    return section.nameAr || section.name;
  }

  /**
   * Effective teaching assignments of one section in a scope
   * (term-specific > year-wide > legacy undated), merged with the
   * grade curriculum so required periods and unassigned curriculum
   * subjects are both visible.
   */
  private async loadAssignments(schoolId: string, section: any, scope: Scope) {
    const [rows, curriculum] = await Promise.all([
      this.prisma.classSubjects.findMany({
        where: {
          schoolId,
          classId: section.id,
          OR: [{ academicYearId: scope.academicYearId }, { academicYearId: null }],
          AND: [
            {
              OR: scope.termId ? [{ termId: scope.termId }, { termId: null }] : [{ termId: null }],
            },
          ],
        },
        include: {
          subjects: { select: { id: true, name: true, nameAr: true, code: true } },
          users: { select: { id: true, fullName: true, nameAr: true } },
          assistants: { select: { teacherId: true } },
        },
      }),
      this.prisma.gradeLevelCurriculum.findMany({
        where: {
          schoolId,
          academicYearId: scope.academicYearId,
          gradeLevelId: section.gradeLevelId,
        },
        include: { subjects: { select: { id: true, name: true, nameAr: true, code: true } } },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    const priority = (row: any) =>
      scope.termId && row.termId === scope.termId
        ? 3
        : row.academicYearId === scope.academicYearId
          ? 2
          : 1;
    const effectiveBySubject = new Map<string, any>();
    for (const row of rows) {
      const current = effectiveBySubject.get(row.subjectId);
      if (!current || priority(row) > priority(current)) effectiveBySubject.set(row.subjectId, row);
    }
    const curriculumBySubject = new Map(curriculum.map((row) => [row.subjectId, row]));

    const assignments = [...effectiveBySubject.values()].map((row) => {
      const curr = curriculumBySubject.get(row.subjectId);
      return {
        id: row.id,
        teachingAssignmentId: row.id,
        subjectId: row.subjectId,
        subjectName: row.subjects.nameAr || row.subjects.name,
        subjectNameAr: row.subjects.nameAr ?? null,
        subjectCode: row.subjects.code,
        teacherId: row.teacherId,
        teacherName: row.users?.nameAr || row.users?.fullName || '',
        teacherNameAr: row.users?.nameAr ?? null,
        assistantTeacherIds: (row.assistants ?? []).map((a: any) => a.teacherId),
        weeklyPeriods: row.weeklyPeriods ?? null,
        curriculumWeeklyPeriods: curr?.weeklyPeriods ?? null,
        requiredPeriods: row.weeklyPeriods ?? curr?.weeklyPeriods ?? null,
        requiredSource:
          row.weeklyPeriods !== null && row.weeklyPeriods !== undefined
            ? 'assignment'
            : curr
              ? 'curriculum'
              : null,
        inCurriculum: Boolean(curr),
        legacyUndated: row.academicYearId === null,
      };
    });

    const unassignedCurriculum = curriculum
      .filter((row) => !effectiveBySubject.has(row.subjectId))
      .map((row) => ({
        id: null,
        teachingAssignmentId: null,
        subjectId: row.subjectId,
        subjectName: row.subjects.nameAr || row.subjects.name,
        subjectNameAr: row.subjects.nameAr ?? null,
        subjectCode: row.subjects.code,
        teacherId: null,
        teacherName: null,
        teacherNameAr: null,
        assistantTeacherIds: [] as string[],
        weeklyPeriods: null,
        curriculumWeeklyPeriods: row.weeklyPeriods,
        requiredPeriods: row.weeklyPeriods,
        requiredSource: 'curriculum' as const,
        inCurriculum: true,
        legacyUndated: false,
      }));

    return [...assignments, ...unassignedCurriculum].sort((a, b) =>
      a.subjectName.localeCompare(b.subjectName, 'ar'),
    );
  }

  private completenessFor(
    assignments: any[],
    entries: Array<{ teachingAssignmentId: string; subjectId?: string }>,
  ) {
    const byAssignment = new Map<string, number>();
    const bySubject = new Map<string, number>();
    for (const entry of entries) {
      byAssignment.set(
        entry.teachingAssignmentId,
        (byAssignment.get(entry.teachingAssignmentId) ?? 0) + 1,
      );
      if (entry.subjectId)
        bySubject.set(entry.subjectId, (bySubject.get(entry.subjectId) ?? 0) + 1);
    }
    const input: CompletenessAssignment[] = assignments.map((a) => ({
      teachingAssignmentId: a.teachingAssignmentId,
      subjectId: a.subjectId,
      subjectName: a.subjectName,
      subjectNameAr: a.subjectNameAr ?? null,
      teacherId: a.teacherId,
      teacherName: a.teacherName,
      teacherNameAr: a.teacherNameAr ?? null,
      requiredPeriods: a.requiredPeriods,
      requiredSource: a.requiredSource,
      inCurriculum: a.inCurriculum,
    }));
    return computeCompleteness(input, byAssignment, bySubject);
  }

  // ------------------------------------------------------------------
  // Version loading / serialization
  // ------------------------------------------------------------------

  private versionInclude() {
    return {
      entries: { orderBy: [{ dayOfWeek: 'asc' as const }, { periodOrder: 'asc' as const }] },
      dayStructures: { include: { periods: { orderBy: { order: 'asc' as const } } } },
      classes: { select: { id: true, name: true, nameAr: true, gradeLevelId: true } },
    };
  }

  private async loadVersion(schoolId: string, versionId: string, tx?: Tx) {
    const client: any = tx ?? this.prisma;
    const version = await client.timetableVersions.findFirst({
      where: { id: versionId, schoolId },
      include: this.versionInclude(),
    });
    if (!version) throw new NotFoundException('نسخة الجدول غير موجودة في هذه المدرسة');
    return version;
  }

  private async nameMaps(
    schoolId: string,
    subjectIds: string[],
    teacherIds: string[],
    roomIds: string[],
  ) {
    const [subjects, teachers, rooms] = await Promise.all([
      subjectIds.length
        ? this.prisma.subjects.findMany({
            where: { schoolId, id: { in: [...new Set(subjectIds)] } },
            select: { id: true, name: true, nameAr: true },
          })
        : Promise.resolve([]),
      teacherIds.length
        ? this.prisma.users.findMany({
            where: { schoolId, id: { in: [...new Set(teacherIds)] } },
            select: { id: true, fullName: true, nameAr: true },
          })
        : Promise.resolve([]),
      roomIds.length
        ? this.prisma.timetableRooms.findMany({
            where: { schoolId, id: { in: [...new Set(roomIds)] } },
            select: { id: true, name: true, nameAr: true },
          })
        : Promise.resolve([]),
    ]);
    return {
      subjectName: new Map<string, string>(
        (subjects as any[]).map((s) => [s.id, s.nameAr || s.name]),
      ),
      subjectNameAr: new Map<string, string | null>(
        (subjects as any[]).map((s) => [s.id, s.nameAr ?? null]),
      ),
      teacherName: new Map<string, string>(
        (teachers as any[]).map((t) => [t.id, t.nameAr || t.fullName]),
      ),
      teacherNameAr: new Map<string, string | null>(
        (teachers as any[]).map((t) => [t.id, t.nameAr ?? null]),
      ),
      roomName: new Map<string, string>((rooms as any[]).map((r) => [r.id, r.nameAr || r.name])),
    };
  }

  private async serializeVersion(
    schoolId: string,
    version: any,
    precomputedNames?: Awaited<ReturnType<TimetableEditorService['nameMaps']>>,
  ) {
    const periods = new Map<number, any>(
      (version.dayStructures?.periods ?? []).map((p: any) => [p.order, p]),
    );
    const names =
      precomputedNames ??
      (await this.nameMaps(
        schoolId,
        version.entries.map((e: any) => e.subjectId),
        version.entries.map((e: any) => e.teacherId),
        version.entries.map((e: any) => e.roomId).filter(Boolean),
      ));
    return {
      id: version.id,
      sectionId: version.classId,
      sectionName: version.classes ? this.sectionName(version.classes) : null,
      academicYearId: version.academicYearId,
      termId: version.termId,
      dayStructureId: version.dayStructureId,
      status: version.status,
      versionNumber: version.versionNumber,
      basedOnVersionId: version.basedOnVersionId,
      createdBy: version.createdBy,
      approvedBy: version.approvedBy,
      approvedAt: version.approvedAt,
      publishedBy: version.publishedBy,
      publishedAt: version.publishedAt,
      supersededAt: version.supersededAt,
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
      entries: version.entries.map((entry: any) => ({
        id: entry.id,
        dayOfWeek: entry.dayOfWeek,
        dayNameAr: DAY_NAMES_AR[entry.dayOfWeek] ?? entry.dayOfWeek,
        periodOrder: entry.periodOrder,
        startTime: periods.get(entry.periodOrder)?.startTime ?? null,
        endTime: periods.get(entry.periodOrder)?.endTime ?? null,
        teachingAssignmentId: entry.teachingAssignmentId,
        subjectId: entry.subjectId,
        subjectName: names.subjectName.get(entry.subjectId) ?? null,
        subjectNameAr: names.subjectNameAr.get(entry.subjectId) ?? null,
        teacherId: entry.teacherId,
        teacherName: names.teacherName.get(entry.teacherId) ?? null,
        teacherNameAr: names.teacherNameAr.get(entry.teacherId) ?? null,
        roomId: entry.roomId,
        roomName: entry.roomId ? (names.roomName.get(entry.roomId) ?? null) : null,
      })),
    };
  }

  private async findVersionByStatus(
    schoolId: string,
    sectionId: string,
    scope: Scope,
    status: string,
  ) {
    return this.prisma.timetableVersions.findFirst({
      where: {
        schoolId,
        classId: sectionId,
        academicYearId: scope.academicYearId,
        termId: scope.termId,
        status,
      },
      include: this.versionInclude(),
      orderBy: { createdAt: 'desc' },
    });
  }

  // ------------------------------------------------------------------
  // Busy slots (conflict universe)
  // ------------------------------------------------------------------

  private async loadBusySlots(
    schoolId: string,
    sectionId: string,
    scope: Scope,
    tx?: Tx,
  ): Promise<BusySlot[]> {
    const client: any = tx ?? this.prisma;
    const termOverlap = scope.termId ? [{ termId: scope.termId }, { termId: null }] : undefined;

    const [publishedVersions, legacyRows, substitutions] = await Promise.all([
      client.timetableVersions.findMany({
        where: {
          schoolId,
          status: 'published',
          academicYearId: scope.academicYearId,
          ...(termOverlap ? { OR: termOverlap } : {}),
          // The section's own published version in the exact scope is
          // superseded by publishing this draft, so it is not busy.
          NOT: { classId: sectionId, termId: scope.termId },
        },
        include: {
          entries: true,
          dayStructures: { include: { periods: true } },
          classes: { select: { id: true, name: true, nameAr: true } },
        },
      }),
      client.timetables.findMany({
        where: {
          schoolId,
          versionEntryId: null, // published-linked rows are counted via their version
          OR: [{ status: 'active' }, { status: null }],
          AND: [
            { OR: [{ academicYearId: scope.academicYearId }, { academicYearId: null }] },
            ...(scope.termId ? [{ OR: [{ termId: scope.termId }, { termId: null }] }] : []),
          ],
          // Manual rows of this section in the exact scope are archived
          // on publish, so they do not block the draft.
          NOT: { classId: sectionId, academicYearId: scope.academicYearId, termId: scope.termId },
        },
        include: {
          classes: { select: { id: true, name: true, nameAr: true } },
          subjects: { select: { name: true, nameAr: true } },
          users: { select: { fullName: true, nameAr: true } },
        },
      }),
      client.timetableSubstitutions.findMany({
        where: {
          schoolId,
          status: 'active',
          endDate: { gte: new Date(new Date().toISOString().slice(0, 10)) },
        },
        include: {
          timetables: {
            include: { classes: { select: { id: true, name: true, nameAr: true } } },
          },
          substituteTeacher: { select: { fullName: true, nameAr: true } },
        },
      }),
    ]);

    const slots: BusySlot[] = [];

    const publishedEntries = publishedVersions.flatMap((v: any) => v.entries);
    const names = await this.nameMaps(
      schoolId,
      publishedEntries.map((e: any) => e.subjectId),
      publishedEntries.map((e: any) => e.teacherId),
      publishedEntries.map((e: any) => e.roomId).filter(Boolean),
    );
    for (const version of publishedVersions) {
      const periods = new Map<number, any>(
        version.dayStructures.periods.map((p: any) => [p.order, p]),
      );
      for (const entry of version.entries) {
        const period = periods.get(entry.periodOrder);
        if (!period) continue;
        slots.push({
          source: 'published',
          dayOfWeek: entry.dayOfWeek,
          startTime: period.startTime,
          endTime: period.endTime,
          classId: version.classId,
          className: this.sectionName(version.classes),
          teacherId: entry.teacherId,
          teacherName: names.teacherName.get(entry.teacherId) ?? null,
          roomId: entry.roomId,
          location: entry.roomId ? (names.roomName.get(entry.roomId) ?? null) : null,
          subjectName: names.subjectName.get(entry.subjectId) ?? null,
        });
      }
    }

    const timeString = (date: Date) =>
      `${date.getUTCHours().toString().padStart(2, '0')}:${date.getUTCMinutes().toString().padStart(2, '0')}`;
    for (const row of legacyRows) {
      if (!row.dayOfWeek) continue;
      slots.push({
        source: 'legacy',
        dayOfWeek: row.dayOfWeek,
        startTime: timeString(row.startTime),
        endTime: timeString(row.endTime),
        classId: row.classId,
        className: row.classes ? this.sectionName(row.classes) : null,
        teacherId: row.teacherId,
        teacherName: row.users ? row.users.nameAr || row.users.fullName : null,
        location: row.location,
        subjectName: row.subjects ? row.subjects.nameAr || row.subjects.name : null,
      });
    }

    const today = new Date(new Date().toISOString().slice(0, 10));
    for (const sub of substitutions) {
      const row = sub.timetables;
      if (!row?.dayOfWeek || row.status === 'archived' || row.status === 'cancelled') continue;
      if (row.academicYearId && row.academicYearId !== scope.academicYearId) continue;
      if (scope.termId && row.termId && row.termId !== scope.termId) continue;
      // First upcoming occurrence of the covered weekday in the range.
      let occurrence: Date | null = null;
      const cursor = new Date(Math.max(sub.startDate.getTime(), today.getTime()));
      for (let i = 0; i < 7 && cursor <= sub.endDate; i++) {
        const weekday = [
          'Sunday',
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ][cursor.getUTCDay()];
        if (weekday === row.dayOfWeek) {
          occurrence = new Date(cursor);
          break;
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      if (!occurrence) continue;
      slots.push({
        source: 'substitution',
        dayOfWeek: row.dayOfWeek,
        startTime: timeString(row.startTime),
        endTime: timeString(row.endTime),
        classId: row.classId,
        className: row.classes ? this.sectionName(row.classes) : null,
        teacherId: sub.substituteTeacherId,
        teacherName: sub.substituteTeacher
          ? sub.substituteTeacher.nameAr || sub.substituteTeacher.fullName
          : null,
        date: occurrence.toISOString().slice(0, 10),
      });
    }

    return slots;
  }

  private resolveEntries(
    version: any,
    rawEntries: Array<{
      dayOfWeek: string;
      periodOrder: number;
      teachingAssignmentId: string;
      subjectId: string;
      subjectName: string;
      teacherId: string;
      teacherName: string;
      roomId?: string | null;
      roomName?: string | null;
    }>,
  ): ResolvedGridEntry[] {
    const periods = new Map<number, any>(
      (version.dayStructures?.periods ?? []).map((p: any) => [p.order, p]),
    );
    return rawEntries.map((entry) => ({
      ...entry,
      roomId: entry.roomId ?? null,
      roomName: entry.roomName ?? null,
      startTime: periods.get(entry.periodOrder)?.startTime ?? '00:00',
      endTime: periods.get(entry.periodOrder)?.endTime ?? '00:00',
    }));
  }

  private async checkVersionGrid(
    schoolId: string,
    version: any,
    resolved: ResolvedGridEntry[],
    tx?: Tx,
  ) {
    const section = await this.loadSection(schoolId, version.classId);
    const busy = await this.loadBusySlots(
      schoolId,
      version.classId,
      { academicYearId: version.academicYearId, termId: version.termId },
      tx,
    );
    const conflicts = checkGridConflicts(
      version.classId,
      this.sectionName(section),
      resolved,
      busy,
    );
    return {
      errors: conflicts.filter((c) => c.severity === 'error'),
      warnings: conflicts.filter((c) => c.severity === 'warning'),
      busy,
    };
  }

  private throwOnConflicts(errors: any[]) {
    if (errors.length === 0) return;
    throw new ConflictException({
      code: 'TIMETABLE_GRID_CONFLICTS',
      message: `الجدول فيه ${errors.length} تعارض يجب حله قبل الحفظ: ${errors[0].message}`,
      conflicts: errors,
    });
  }

  private assertDraft(version: any, action: string) {
    if (version.status === 'draft') return;
    const label =
      version.status === 'published'
        ? 'منشورة'
        : version.status === 'approved'
          ? 'معتمدة'
          : 'مؤرشفة';
    throw new ConflictException(
      `نسخة الجدول ${label} فلا تُعدَّل مباشرة (${action}) — انسخها إلى مسودة جديدة وعدّل المسودة ثم اعتمد وانشر`,
    );
  }

  private async lockSchedule(schoolId: string, tx: Tx) {
    // Same advisory lock key as the legacy timetable writes, so grid
    // saves/publishes serialize against manual entry creates.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`timetable-schedule:${schoolId}`}))`;
  }

  // ------------------------------------------------------------------
  // Editor
  // ------------------------------------------------------------------

  async getEditor(schoolId: string, sectionId: string, academicYearId?: string, termId?: string) {
    const section = await this.loadSection(schoolId, sectionId);
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const assignments = await this.loadAssignments(schoolId, section, scope);

    const [draft, approved, published, dayStructures, rooms] = await Promise.all([
      this.findVersionByStatus(schoolId, sectionId, scope, 'draft'),
      this.findVersionByStatus(schoolId, sectionId, scope, 'approved'),
      this.findVersionByStatus(schoolId, sectionId, scope, 'published'),
      this.dayStructures.listDayStructures(schoolId),
      this.dayStructures.listRooms(schoolId),
    ]);

    const activeVersion = draft ?? approved ?? published;
    let dayStructure: any = null;
    if (activeVersion) {
      dayStructure = await this.dayStructures.getDayStructure(
        schoolId,
        activeVersion.dayStructureId,
      );
    } else if (dayStructures.length > 0) {
      dayStructure =
        dayStructures.find((s) => s.stageId === section.gradeLevels.stage) ??
        dayStructures.find((s) => s.isDefault) ??
        dayStructures[0];
    }

    const completeness = this.completenessFor(assignments, activeVersion?.entries ?? []);
    const [options, teacherLoads, occupiedSlots] = await Promise.all([
      this.options(schoolId, undefined, scope.academicYearId),
      this.teacherLoads(schoolId, sectionId, scope, assignments, activeVersion?.entries ?? []),
      // Busy slots outside this grid, so the editor can preview
      // teacher/room clashes instantly; the server re-checks on save.
      this.loadBusySlots(schoolId, sectionId, scope),
    ]);

    return {
      options,
      teacherLoads,
      occupiedSlots,
      section: {
        id: section.id,
        name: section.name,
        nameAr: section.nameAr,
        gradeLevelId: section.gradeLevelId,
        gradeLevelName: section.gradeLevels.nameAr || section.gradeLevels.name,
        stageId: section.gradeLevels.stage,
      },
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      dayStructure,
      dayStructures,
      rooms,
      assignments,
      draft: draft ? await this.serializeVersion(schoolId, draft) : null,
      approved: approved ? await this.serializeVersion(schoolId, approved) : null,
      published: published ? await this.serializeVersion(schoolId, published) : null,
      completeness,
      completenessBasedOn: draft
        ? 'draft'
        : approved
          ? 'approved'
          : published
            ? 'published'
            : 'empty',
    };
  }

  // ------------------------------------------------------------------
  // Draft creation (incl. copy from published / another section/year)
  // ------------------------------------------------------------------

  async createDraft(schoolId: string, sectionId: string, dto: CreateDraftDto, actorId?: string) {
    const section = await this.loadSection(schoolId, sectionId);
    const scope = await this.resolveScope(schoolId, dto.academicYearId, dto.termId);
    const structure = await this.dayStructures.getDayStructure(schoolId, dto.dayStructureId);
    const assignments = await this.loadAssignments(schoolId, section, scope);
    const assignmentBySubject = new Map(
      assignments.filter((a) => a.teachingAssignmentId).map((a) => [a.subjectId, a]),
    );

    let source: any = null;
    if (dto.copyFromVersionId) {
      source = await this.loadVersion(schoolId, dto.copyFromVersionId);
    } else {
      source = await this.findVersionByStatus(schoolId, sectionId, scope, 'published');
    }

    const validDays = new Set(structure.workingDays);
    const validPeriods = new Map(
      structure.periods.filter((p: any) => !p.isBreak).map((p: any) => [p.order, p]),
    );
    const rooms = await this.dayStructures.listRooms(schoolId);
    const validRoomIds = new Set(rooms.map((r) => r.id));

    const copied: any[] = [];
    const skippedEntries: any[] = [];
    if (source) {
      const sourceNames = await this.nameMaps(
        schoolId,
        source.entries.map((e: any) => e.subjectId),
        [],
        [],
      );
      for (const entry of source.entries) {
        const subjectName = sourceNames.subjectName.get(entry.subjectId) ?? entry.subjectId;
        const target = assignmentBySubject.get(entry.subjectId);
        if (!target) {
          skippedEntries.push({
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            subjectName,
            reason: `مادة «${subjectName}» غير مسندة لشعبة «${this.sectionName(section)}» في هذه السنة/الترم، فلم تُنسخ حصتها`,
          });
          continue;
        }
        if (!validDays.has(entry.dayOfWeek) || !validPeriods.has(entry.periodOrder)) {
          skippedEntries.push({
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            subjectName,
            reason: `موضع الحصة (يوم ${DAY_NAMES_AR[entry.dayOfWeek] ?? entry.dayOfWeek}، الحصة ${entry.periodOrder}) غير موجود في هيكل اليوم المختار`,
          });
          continue;
        }
        copied.push({
          schoolId,
          dayOfWeek: entry.dayOfWeek,
          periodOrder: entry.periodOrder,
          teachingAssignmentId: target.teachingAssignmentId,
          subjectId: target.subjectId,
          teacherId: target.teacherId,
          roomId: entry.roomId && validRoomIds.has(entry.roomId) ? entry.roomId : null,
        });
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(schoolId, tx);
      const latest = await tx.timetableVersions.findFirst({
        where: {
          schoolId,
          classId: sectionId,
          academicYearId: scope.academicYearId,
          termId: scope.termId,
        },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      const version = await tx.timetableVersions.create({
        data: {
          schoolId,
          classId: sectionId,
          academicYearId: scope.academicYearId,
          termId: scope.termId,
          dayStructureId: dto.dayStructureId,
          status: 'draft',
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          basedOnVersionId: source?.id ?? null,
          createdBy: actorId ?? null,
        },
      });
      if (copied.length > 0) {
        await tx.timetableVersionEntries.createMany({
          data: copied.map((entry) => ({ ...entry, versionId: version.id })),
        });
      }
      return this.loadVersion(schoolId, version.id, tx);
    });

    const serialized = await this.serializeVersion(schoolId, created);
    const resolved = this.resolveEntries(
      created,
      serialized.entries.map((e: any) => ({
        dayOfWeek: e.dayOfWeek,
        periodOrder: e.periodOrder,
        teachingAssignmentId: e.teachingAssignmentId,
        subjectId: e.subjectId,
        subjectName: e.subjectName ?? '',
        teacherId: e.teacherId,
        teacherName: e.teacherName ?? '',
        roomId: e.roomId,
        roomName: e.roomName,
      })),
    );
    const { errors, warnings } = await this.checkVersionGrid(schoolId, created, resolved);

    return {
      ...serialized,
      copiedFromVersionId: source?.id ?? null,
      copiedEntries: copied.length,
      skippedEntries,
      conflicts: errors,
      warnings,
      completeness: this.completenessFor(assignments, created.entries),
    };
  }

  // ------------------------------------------------------------------
  // Grid save (atomic, full conflict check)
  // ------------------------------------------------------------------

  async saveEntries(schoolId: string, versionId: string, dto: SaveGridEntriesDto) {
    const version = await this.loadVersion(schoolId, versionId);
    this.assertDraft(version, 'حفظ الشبكة');
    const section = await this.loadSection(schoolId, version.classId);
    const scope: Scope = { academicYearId: version.academicYearId, termId: version.termId };
    const assignments = await this.loadAssignments(schoolId, section, scope);
    const assignmentById = new Map(
      assignments.filter((a) => a.teachingAssignmentId).map((a) => [a.teachingAssignmentId, a]),
    );
    const rooms = await this.dayStructures.listRooms(schoolId);
    const roomById = new Map(rooms.map((r) => [r.id, r]));

    const structure = version.dayStructures;
    const validDays = new Set(structure.workingDays);
    const periodByOrder = new Map<number, any>(structure.periods.map((p: any) => [p.order, p]));

    const resolved: ResolvedGridEntry[] = [];
    for (const entry of dto.entries) {
      if (!validDays.has(entry.dayOfWeek)) {
        throw new BadRequestException(
          `يوم ${DAY_NAMES_AR[entry.dayOfWeek] ?? entry.dayOfWeek} ليس يوم عمل في هيكل يوم هذه النسخة`,
        );
      }
      const period = periodByOrder.get(entry.periodOrder);
      if (!period) {
        throw new BadRequestException(`الحصة ${entry.periodOrder} غير موجودة في هيكل اليوم`);
      }
      if (period.isBreak) {
        throw new BadRequestException(
          `الموضع ${entry.periodOrder} فسحة (${period.label ?? 'فسحة'} ${period.startTime}–${period.endTime}) فلا توضع فيه حصة`,
        );
      }
      const assignment = assignmentById.get(entry.teachingAssignmentId);
      if (!assignment) {
        throw new BadRequestException(
          'إحدى الحصص مسندة بإسناد تدريس غير فعّال لهذه الشعبة في السنة/الترم — حدّث شاشة المحرر واختر من إسنادات الشعبة الحالية',
        );
      }
      let room: any = null;
      if (entry.roomId) {
        room = roomById.get(entry.roomId);
        if (!room) throw new NotFoundException('إحدى القاعات غير موجودة في هذه المدرسة');
      }
      resolved.push({
        dayOfWeek: entry.dayOfWeek,
        periodOrder: entry.periodOrder,
        teachingAssignmentId: assignment.teachingAssignmentId as string,
        subjectId: assignment.subjectId,
        subjectName: assignment.subjectName,
        teacherId: assignment.teacherId as string,
        teacherName: assignment.teacherName ?? '',
        roomId: room?.id ?? null,
        roomName: room ? room.nameAr || room.name : null,
        startTime: period.startTime,
        endTime: period.endTime,
      });
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(schoolId, tx);
      const current = await this.loadVersion(schoolId, versionId, tx);
      this.assertDraft(current, 'حفظ الشبكة');
      const { errors, warnings } = await this.checkVersionGrid(schoolId, current, resolved, tx);
      this.throwOnConflicts(errors);
      await tx.timetableVersionEntries.deleteMany({ where: { schoolId, versionId } });
      if (resolved.length > 0) {
        await tx.timetableVersionEntries.createMany({
          data: resolved.map((entry) => ({
            schoolId,
            versionId,
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            teachingAssignmentId: entry.teachingAssignmentId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            roomId: entry.roomId ?? null,
          })),
        });
      }
      return { version: await this.loadVersion(schoolId, versionId, tx), warnings };
    });

    return {
      ...(await this.serializeVersion(schoolId, saved.version)),
      warnings: saved.warnings,
      completeness: this.completenessFor(assignments, saved.version.entries),
    };
  }

  // ------------------------------------------------------------------
  // Assisted generation
  // ------------------------------------------------------------------

  async generate(schoolId: string, versionId: string, dto: GenerateGridDto) {
    const version = await this.loadVersion(schoolId, versionId);
    this.assertDraft(version, 'التوليد المساعد');
    const section = await this.loadSection(schoolId, version.classId);
    const scope: Scope = { academicYearId: version.academicYearId, termId: version.termId };
    const assignments = await this.loadAssignments(schoolId, section, scope);
    const maxWeeklyPeriods = await this.scope.maxTeacherWeeklyPeriods(
      schoolId,
      dto.maxTeacherWeeklyPeriods,
    );

    const busy = await this.loadBusySlots(schoolId, version.classId, scope);
    const committedByTeacher = new Map<string, number>();
    for (const slot of busy) {
      if (slot.source !== 'substitution' && slot.teacherId) {
        committedByTeacher.set(slot.teacherId, (committedByTeacher.get(slot.teacherId) ?? 0) + 1);
      }
    }

    const periodByOrder = new Map<number, any>(
      version.dayStructures.periods.map((p: any) => [p.order, p]),
    );
    const scheduledByAssignment = new Map<string, number>();
    for (const entry of version.entries) {
      scheduledByAssignment.set(
        entry.teachingAssignmentId,
        (scheduledByAssignment.get(entry.teachingAssignmentId) ?? 0) + 1,
      );
    }

    const result = generateGrid({
      workingDays: version.dayStructures.workingDays,
      periods: version.dayStructures.periods
        .filter((p: any) => !p.isBreak)
        .map((p: any) => ({
          order: p.order,
          label: p.label,
          startTime: p.startTime,
          endTime: p.endTime,
          isBreak: false,
        })),
      assignments: assignments
        .filter((a) => a.teachingAssignmentId)
        .map((a) => ({
          teachingAssignmentId: a.teachingAssignmentId as string,
          subjectId: a.subjectId,
          subjectName: a.subjectName,
          teacherId: a.teacherId as string,
          teacherName: a.teacherName ?? '',
          requiredPeriods: a.requiredPeriods,
          alreadyScheduled: scheduledByAssignment.get(a.teachingAssignmentId as string) ?? 0,
        })),
      fixedEntries: version.entries.map((entry: any) => ({
        dayOfWeek: entry.dayOfWeek,
        periodOrder: entry.periodOrder,
        teachingAssignmentId: entry.teachingAssignmentId,
        teacherId: entry.teacherId,
        startTime: periodByOrder.get(entry.periodOrder)?.startTime ?? '00:00',
        endTime: periodByOrder.get(entry.periodOrder)?.endTime ?? '00:00',
      })),
      busySlots: busy,
      sectionBusy: busy
        .filter((slot) => slot.source !== 'substitution' && slot.classId === version.classId)
        .map((slot) => ({
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        })),
      teacherLoad: new Map(
        assignments
          .filter((a) => a.teacherId)
          .map((a) => [
            a.teacherId as string,
            {
              committedElsewhere: committedByTeacher.get(a.teacherId as string) ?? 0,
              maxWeeklyPeriods,
            },
          ]),
      ),
    });

    const assignmentById = new Map(
      assignments.filter((a) => a.teachingAssignmentId).map((a) => [a.teachingAssignmentId, a]),
    );

    const saved = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(schoolId, tx);
      const current = await this.loadVersion(schoolId, versionId, tx);
      this.assertDraft(current, 'التوليد المساعد');
      if (result.placements.length > 0) {
        await tx.timetableVersionEntries.createMany({
          data: result.placements.map((placement) => {
            const assignment = assignmentById.get(placement.teachingAssignmentId)!;
            return {
              schoolId,
              versionId,
              dayOfWeek: placement.dayOfWeek,
              periodOrder: placement.periodOrder,
              teachingAssignmentId: placement.teachingAssignmentId,
              subjectId: assignment.subjectId,
              teacherId: assignment.teacherId as string,
              roomId: null,
            };
          }),
        });
      }
      return this.loadVersion(schoolId, versionId, tx);
    });

    const serialized = await this.serializeVersion(schoolId, saved);
    const resolved = this.resolveEntries(
      saved,
      serialized.entries.map((e: any) => ({
        dayOfWeek: e.dayOfWeek,
        periodOrder: e.periodOrder,
        teachingAssignmentId: e.teachingAssignmentId,
        subjectId: e.subjectId,
        subjectName: e.subjectName ?? '',
        teacherId: e.teacherId,
        teacherName: e.teacherName ?? '',
        roomId: e.roomId,
        roomName: e.roomName,
      })),
    );
    const { errors, warnings } = await this.checkVersionGrid(schoolId, saved, resolved);

    return {
      ...serialized,
      generatedEntries: result.placements.length,
      unscheduled: result.unscheduled,
      conflicts: errors,
      warnings,
      completeness: this.completenessFor(assignments, saved.entries),
      note: 'توليد مساعد بتوزيع جشع يحترم التعارضات وعبء المعلم وهيكل اليوم والفسح؛ ليس أمثل بالضرورة، والمسودة قابلة للتعديل قبل الاعتماد',
    };
  }

  // ------------------------------------------------------------------
  // Approve / publish
  // ------------------------------------------------------------------

  private async resolvedFromVersion(schoolId: string, version: any) {
    const serialized = await this.serializeVersion(schoolId, version);
    return this.resolveEntries(
      version,
      serialized.entries.map((e: any) => ({
        dayOfWeek: e.dayOfWeek,
        periodOrder: e.periodOrder,
        teachingAssignmentId: e.teachingAssignmentId,
        subjectId: e.subjectId,
        subjectName: e.subjectName ?? '',
        teacherId: e.teacherId,
        teacherName: e.teacherName ?? '',
        roomId: e.roomId,
        roomName: e.roomName,
      })),
    );
  }

  async approve(schoolId: string, versionId: string, actorId?: string) {
    const version = await this.loadVersion(schoolId, versionId);
    if (version.status !== 'draft') {
      throw new ConflictException(
        version.status === 'approved'
          ? 'نسخة الجدول معتمدة أصلًا'
          : 'لا تُعتمد إلا مسودة — انسخ النسخة إلى مسودة جديدة أولًا',
      );
    }
    const section = await this.loadSection(schoolId, version.classId);
    const assignments = await this.loadAssignments(schoolId, section, {
      academicYearId: version.academicYearId,
      termId: version.termId,
    });

    const approved = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(schoolId, tx);
      const current = await this.loadVersion(schoolId, versionId, tx);
      if (current.status !== 'draft') {
        throw new ConflictException('تغيرت حالة النسخة أثناء الاعتماد — حدّث الشاشة');
      }
      const resolved = await this.resolvedFromVersion(schoolId, current);
      const { errors, warnings } = await this.checkVersionGrid(schoolId, current, resolved, tx);
      this.throwOnConflicts(errors);
      // One approved version per scope: approving a newer draft (the
      // edit-after-approve path copies the approved grid into a fresh
      // draft) supersedes/archives the previously approved one, so a
      // stale approval can never resurface as the working version.
      await tx.timetableVersions.updateMany({
        where: {
          schoolId,
          classId: current.classId,
          academicYearId: current.academicYearId,
          termId: current.termId,
          status: 'approved',
          NOT: { id: versionId },
        },
        data: { status: 'archived', supersededAt: new Date() },
      });
      await tx.timetableVersions.update({
        where: { id: versionId },
        data: { status: 'approved', approvedBy: actorId ?? null, approvedAt: new Date() },
      });
      return { version: await this.loadVersion(schoolId, versionId, tx), warnings };
    });

    return {
      ...(await this.serializeVersion(schoolId, approved.version)),
      warnings: approved.warnings,
      completeness: this.completenessFor(assignments, approved.version.entries),
    };
  }

  async publish(schoolId: string, versionId: string, actorId?: string) {
    const version = await this.loadVersion(schoolId, versionId);
    if (version.status === 'draft') {
      throw new ConflictException('اعتمد المسودة أولًا ثم انشرها');
    }
    if (version.status === 'published') {
      throw new ConflictException('نسخة الجدول منشورة أصلًا');
    }
    if (version.status !== 'approved') {
      throw new ConflictException('لا تُنشر نسخة مؤرشفة — انسخها إلى مسودة واعتمدها ثم انشر');
    }
    const section = await this.loadSection(schoolId, version.classId);
    const scope: Scope = { academicYearId: version.academicYearId, termId: version.termId };
    const assignments = await this.loadAssignments(schoolId, section, scope);

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(schoolId, tx);
      const current = await this.loadVersion(schoolId, versionId, tx);
      if (current.status !== 'approved') {
        throw new ConflictException('تغيرت حالة النسخة أثناء النشر — حدّث الشاشة');
      }
      const resolved = await this.resolvedFromVersion(schoolId, current);
      const { errors, warnings } = await this.checkVersionGrid(schoolId, current, resolved, tx);
      this.throwOnConflicts(errors);

      // Supersede the previously published version of the exact scope:
      // archive the version and its live rows (never delete — recorded
      // attendance and substitutions keep pointing at real rows).
      const previous = await tx.timetableVersions.findFirst({
        where: {
          schoolId,
          classId: current.classId,
          academicYearId: scope.academicYearId,
          termId: scope.termId,
          status: 'published',
        },
        include: { entries: { select: { id: true } } },
      });
      let archivedLiveEntries = 0;
      if (previous) {
        await tx.timetableVersions.update({
          where: { id: previous.id },
          data: { status: 'archived', supersededAt: new Date() },
        });
        const archived = await tx.timetables.updateMany({
          where: {
            schoolId,
            versionEntryId: { in: previous.entries.map((e: any) => e.id) },
            OR: [{ status: 'active' }, { status: null }],
          },
          data: { status: 'archived' },
        });
        archivedLiveEntries += archived.count;
      }

      // Manual legacy rows in the exact scope are superseded by the
      // published grid; archive (do not delete) and report the count.
      const archivedManual = await tx.timetables.updateMany({
        where: {
          schoolId,
          classId: current.classId,
          academicYearId: scope.academicYearId,
          termId: scope.termId,
          versionEntryId: null,
          OR: [{ status: 'active' }, { status: null }],
        },
        data: { status: 'archived' },
      });
      archivedLiveEntries += archivedManual.count;

      // Materialize the published grid into live timetable rows.
      const periodByOrder = new Map<number, any>(
        current.dayStructures.periods.map((p: any) => [p.order, p]),
      );
      const roomNames = await this.nameMaps(
        schoolId,
        [],
        [],
        current.entries.map((e: any) => e.roomId).filter(Boolean),
      );
      const toTimeDate = (time: string) => {
        const [h, m] = time.split(':').map(Number);
        const date = new Date('1970-01-01T00:00:00.000Z');
        date.setUTCHours(h, m, 0, 0);
        return date;
      };
      for (const entry of current.entries) {
        const period = periodByOrder.get(entry.periodOrder);
        if (!period) {
          throw new ConflictException(
            `الحصة ${entry.periodOrder} لم تعد موجودة في هيكل اليوم — انسخ النسخة لمسودة وأصلح الشبكة`,
          );
        }
        await tx.timetables.create({
          data: {
            schoolId,
            academicYearId: scope.academicYearId,
            termId: scope.termId,
            classId: current.classId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            dayOfWeek: entry.dayOfWeek,
            startTime: toTimeDate(period.startTime),
            endTime: toTimeDate(period.endTime),
            periodNumber: entry.periodOrder,
            location: entry.roomId ? (roomNames.roomName.get(entry.roomId) ?? null) : null,
            status: 'active',
            versionEntryId: entry.id,
          },
        });
      }

      await tx.timetableVersions.update({
        where: { id: versionId },
        data: { status: 'published', publishedBy: actorId ?? null, publishedAt: new Date() },
      });
      // Any other approved version of this scope is superseded by
      // this publish; archive it so the editor never resurfaces a
      // stale approval as the working version after publishing.
      await tx.timetableVersions.updateMany({
        where: {
          schoolId,
          classId: current.classId,
          academicYearId: scope.academicYearId,
          termId: scope.termId,
          status: 'approved',
          NOT: { id: versionId },
        },
        data: { status: 'archived', supersededAt: new Date() },
      });

      return {
        version: await this.loadVersion(schoolId, versionId, tx),
        warnings,
        replacedVersionId: previous?.id ?? null,
        archivedLiveEntries,
      };
    });

    return {
      ...(await this.serializeVersion(schoolId, result.version)),
      warnings: result.warnings,
      replacedVersionId: result.replacedVersionId,
      archivedLiveEntries: result.archivedLiveEntries,
      completeness: this.completenessFor(assignments, result.version.entries),
    };
  }

  async listVersions(schoolId: string, query: QueryVersionsDto) {
    if (query.sectionId) await this.loadSection(schoolId, query.sectionId);
    const versions = await this.prisma.timetableVersions.findMany({
      where: {
        schoolId,
        ...(query.sectionId ? { classId: query.sectionId } : {}),
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        ...(query.termId ? { termId: query.termId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: this.versionInclude(),
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    // Entries ride along so the version-history screen can actually
    // open a past version read-only (it previously had counts only).
    // Names are resolved once for the whole page, not per version.
    const allEntries = versions.flatMap((version: any) => version.entries);
    const names = await this.nameMaps(
      schoolId,
      allEntries.map((e: any) => e.subjectId),
      allEntries.map((e: any) => e.teacherId),
      allEntries.map((e: any) => e.roomId).filter(Boolean),
    );
    return Promise.all(
      versions.map(async (version: any) => ({
        ...(await this.serializeVersion(schoolId, version, names)),
        entryCount: version.entries.length,
      })),
    );
  }

  // ------------------------------------------------------------------
  // Picker options (اختيار جاهز للبحث بدل كتابة يدوية)
  // ------------------------------------------------------------------

  /**
   * Combobox-ready options for every choice the timetable screens
   * need, so the admin picks/searches instead of typing names or
   * codes. Each item carries id + label + sublabel + searchText.
   * Optional q filters by name/code (Arabic or Latin, any case).
   */
  async options(schoolId: string, q?: string, academicYearId?: string) {
    const needle = q?.trim().toLowerCase();
    const matches = (item: { label: string; searchText: string }) =>
      !needle || item.searchText.toLowerCase().includes(needle);
    const option = (id: string, label: string, sublabel: string | null, extra: any = {}) => ({
      id,
      label,
      sublabel,
      searchText: [label, sublabel ?? '', extra.code ?? ''].join(' '),
      ...extra,
    });

    const [sections, teachers, subjects, rooms, dayStructures, years] = await Promise.all([
      this.prisma.classes.findMany({
        where: { schoolId, isDeleted: false },
        select: {
          id: true,
          name: true,
          nameAr: true,
          gradeLevelId: true,
          gradeLevels: { select: { name: true, nameAr: true, stage: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.teachers.findMany({
        where: { schoolId, isDeleted: false },
        select: {
          userId: true,
          users: { select: { fullName: true, nameAr: true, isDeleted: true } },
        },
      }),
      this.prisma.subjects.findMany({
        where: { schoolId, isDeleted: false },
        select: { id: true, name: true, nameAr: true, code: true },
        orderBy: { name: 'asc' },
      }),
      this.dayStructures.listRooms(schoolId),
      this.dayStructures.listDayStructures(schoolId),
      this.prisma.academicYears.findMany({
        where: { schoolId, deletedAt: null },
        select: { id: true, name: true, nameAr: true, status: true },
        orderBy: { startDate: 'desc' },
      }),
    ]);

    const yearId =
      academicYearId ?? (await this.scope.currentAcademicYearId(schoolId)) ?? years[0]?.id;
    const terms = yearId
      ? await this.prisma.academicTerms.findMany({
          where: { schoolId, academicYearId: yearId, isDeleted: false },
          select: { id: true, name: true, nameAr: true, status: true },
          orderBy: { startDate: 'asc' },
        })
      : [];

    return {
      sections: sections
        .map((section) =>
          option(
            section.id,
            section.nameAr || section.name,
            section.gradeLevels.nameAr || section.gradeLevels.name,
            {
              gradeLevelId: section.gradeLevelId,
              stageId: section.gradeLevels.stage,
            },
          ),
        )
        .filter(matches),
      teachers: teachers
        .filter((teacher) => !teacher.users.isDeleted)
        .map((teacher) =>
          option(teacher.userId, teacher.users.nameAr || teacher.users.fullName, null),
        )
        .filter(matches),
      subjects: subjects
        .map((subject) =>
          option(subject.id, subject.nameAr || subject.name, subject.code, { code: subject.code }),
        )
        .filter(matches),
      rooms: rooms
        .map((room) =>
          option(room.id, room.nameAr || room.name, room.capacity ? `سعة ${room.capacity}` : null),
        )
        .filter(matches),
      dayStructures: dayStructures
        .map((structure) =>
          option(structure.id, structure.name, structure.stageId, { stageId: structure.stageId }),
        )
        .filter(matches),
      academicYears: years
        .map((year) => option(year.id, year.nameAr || year.name, year.status))
        .filter(matches),
      terms: terms
        .map((term) => option(term.id, term.nameAr || term.name, term.status))
        .filter(matches),
    };
  }

  /** Server-computed teacher load for the editor overview. */
  private async teacherLoads(
    schoolId: string,
    sectionId: string,
    scope: Scope,
    assignments: any[],
    activeEntries: Array<{ teacherId: string }>,
  ) {
    const busy = await this.loadBusySlots(schoolId, sectionId, scope);
    const committedElsewhere = new Map<string, number>();
    for (const slot of busy) {
      if (slot.source !== 'substitution' && slot.teacherId) {
        committedElsewhere.set(slot.teacherId, (committedElsewhere.get(slot.teacherId) ?? 0) + 1);
      }
    }
    const inThisGrid = new Map<string, number>();
    for (const entry of activeEntries) {
      inThisGrid.set(entry.teacherId, (inThisGrid.get(entry.teacherId) ?? 0) + 1);
    }
    const maxWeeklyPeriods = await this.scope.maxTeacherWeeklyPeriods(schoolId);
    const seen = new Map<string, any>();
    for (const assignment of assignments) {
      if (!assignment.teacherId || seen.has(assignment.teacherId)) continue;
      const elsewhere = committedElsewhere.get(assignment.teacherId) ?? 0;
      const here = inThisGrid.get(assignment.teacherId) ?? 0;
      seen.set(assignment.teacherId, {
        teacherId: assignment.teacherId,
        teacherName: assignment.teacherName,
        scheduledInThisSection: here,
        scheduledElsewhere: elsewhere,
        weeklyLoad: here + elsewhere,
        maxWeeklyPeriods,
        overLimit: here + elsewhere > maxWeeklyPeriods,
      });
    }
    return [...seen.values()].sort((a, b) => b.weeklyLoad - a.weeklyLoad);
  }

  // ------------------------------------------------------------------
  // Published views (section / teacher / room) + export/print data
  // ------------------------------------------------------------------

  private exportData(title: string, scope: Scope, entries: any[], structure?: any) {
    const dayOrder = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const sorted = [...entries].sort(
      (a, b) =>
        dayOrder.indexOf(a.dayOfWeek) - dayOrder.indexOf(b.dayOfWeek) ||
        a.periodOrder - b.periodOrder,
    );
    const rows = sorted.map((entry) => ({
      dayOfWeek: entry.dayOfWeek,
      dayNameAr: DAY_NAMES_AR[entry.dayOfWeek] ?? entry.dayOfWeek,
      periodOrder: entry.periodOrder,
      startTime: entry.startTime,
      endTime: entry.endTime,
      subjectName: entry.subjectName,
      teacherName: entry.teacherName,
      sectionName: entry.sectionName ?? null,
      roomName: entry.roomName ?? null,
    }));
    const csvEscape = (value: string | number | null | undefined) => {
      const text = value === null || value === undefined ? '' : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = [
      'اليوم,الحصة,من,إلى,المادة,المعلم,الشعبة,القاعة',
      ...rows.map((row) =>
        [
          row.dayNameAr,
          row.periodOrder,
          row.startTime,
          row.endTime,
          row.subjectName,
          row.teacherName,
          row.sectionName,
          row.roomName,
        ]
          .map(csvEscape)
          .join(','),
      ),
    ].join('\n');

    let grid: any = null;
    if (structure) {
      const cells: Record<string, string> = {};
      for (const entry of entries) {
        cells[`${entry.dayOfWeek}:${entry.periodOrder}`] =
          `${entry.subjectName} — ${entry.teacherName}${entry.roomName ? ` (${entry.roomName})` : ''}`;
      }
      grid = {
        days: structure.workingDays.map((day: string) => ({
          dayOfWeek: day,
          dayNameAr: DAY_NAMES_AR[day] ?? day,
        })),
        periods: structure.periods,
        cells,
      };
    }

    // Print-ready matrix: the frontend only renders it (best-design
    // PDF/print), every label/time/cell line is computed here.
    const printDays = structure
      ? structure.workingDays
      : dayOrder.filter((day) => entries.some((entry) => entry.dayOfWeek === day));
    const printPeriods = structure
      ? structure.periods
      : [...new Map(entries.map((e) => [e.periodOrder, e])).values()]
          .sort((a, b) => a.periodOrder - b.periodOrder)
          .map((e) => ({
            order: e.periodOrder,
            label: null,
            startTime: e.startTime,
            endTime: e.endTime,
            isBreak: false,
          }));
    const print = {
      title,
      headers: printDays.map((day: string) => ({
        dayOfWeek: day,
        dayNameAr: DAY_NAMES_AR[day] ?? day,
      })),
      rows: printPeriods.map((period: any) => ({
        periodOrder: period.order,
        label: period.label ?? (period.isBreak ? 'فسحة' : `الحصة ${period.order}`),
        startTime: period.startTime,
        endTime: period.endTime,
        isBreak: period.isBreak,
        cells: printDays.map((day: string) => {
          const entry = entries.find((e) => e.dayOfWeek === day && e.periodOrder === period.order);
          if (!entry) return null;
          return {
            lines: [
              entry.subjectName,
              entry.teacherName,
              ...(entry.sectionName ? [entry.sectionName] : []),
              ...(entry.roomName ? [entry.roomName] : []),
            ].filter(Boolean),
            subjectName: entry.subjectName,
            teacherName: entry.teacherName,
            sectionName: entry.sectionName ?? null,
            roomName: entry.roomName ?? null,
          };
        }),
      })),
    };

    return {
      title,
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      generatedAt: new Date().toISOString(),
      rows,
      csv: `\uFEFF${csv}`,
      grid,
      print,
    };
  }

  async sectionView(schoolId: string, sectionId: string, academicYearId?: string, termId?: string) {
    const section = await this.loadSection(schoolId, sectionId);
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const published = await this.findVersionByStatus(schoolId, sectionId, scope, 'published');
    if (!published) {
      return {
        section: { id: section.id, name: section.name, nameAr: section.nameAr },
        academicYearId: scope.academicYearId,
        termId: scope.termId,
        publishedVersion: null,
        dayStructure: null,
        entries: [],
        exportData: this.exportData(`جدول شعبة ${this.sectionName(section)}`, scope, []),
      };
    }
    const serialized = await this.serializeVersion(schoolId, published);
    const structure = await this.dayStructures.getDayStructure(schoolId, published.dayStructureId);
    const entries = serialized.entries.map((entry: any) => ({
      ...entry,
      sectionId,
      sectionName: this.sectionName(section),
    }));
    return {
      section: { id: section.id, name: section.name, nameAr: section.nameAr },
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      publishedVersion: {
        id: published.id,
        versionNumber: published.versionNumber,
        publishedAt: published.publishedAt,
      },
      dayStructure: structure,
      entries,
      exportData: this.exportData(
        `جدول شعبة ${this.sectionName(section)}`,
        scope,
        entries,
        structure,
      ),
    };
  }

  private async publishedEntriesFor(
    schoolId: string,
    scope: Scope,
    termProvided: boolean,
    entryWhere: Record<string, unknown>,
  ) {
    const versions = await this.prisma.timetableVersions.findMany({
      where: {
        schoolId,
        status: 'published',
        academicYearId: scope.academicYearId,
        ...(termProvided ? { OR: [{ termId: scope.termId }, { termId: null }] } : {}),
        entries: { some: entryWhere },
      },
      include: {
        entries: { where: entryWhere },
        dayStructures: { include: { periods: { orderBy: { order: 'asc' } } } },
        classes: { select: { id: true, name: true, nameAr: true } },
      },
    });

    const allEntries = versions.flatMap((v: any) =>
      v.entries.map((entry: any) => ({ version: v, entry })),
    );
    const names = await this.nameMaps(
      schoolId,
      allEntries.map(({ entry }) => entry.subjectId),
      allEntries.map(({ entry }) => entry.teacherId),
      allEntries.map(({ entry }) => entry.roomId).filter(Boolean),
    );

    const entries = allEntries.map(({ version, entry }) => {
      const period = version.dayStructures.periods.find((p: any) => p.order === entry.periodOrder);
      return {
        id: entry.id,
        versionId: version.id,
        versionNumber: version.versionNumber,
        sectionId: version.classId,
        sectionName: this.sectionName(version.classes),
        termId: version.termId,
        dayStructureId: version.dayStructureId,
        dayOfWeek: entry.dayOfWeek,
        dayNameAr: DAY_NAMES_AR[entry.dayOfWeek] ?? entry.dayOfWeek,
        periodOrder: entry.periodOrder,
        startTime: period?.startTime ?? null,
        endTime: period?.endTime ?? null,
        teachingAssignmentId: entry.teachingAssignmentId,
        subjectId: entry.subjectId,
        subjectName: names.subjectName.get(entry.subjectId) ?? null,
        subjectNameAr: names.subjectNameAr.get(entry.subjectId) ?? null,
        teacherId: entry.teacherId,
        teacherName: names.teacherName.get(entry.teacherId) ?? null,
        teacherNameAr: names.teacherNameAr.get(entry.teacherId) ?? null,
        roomId: entry.roomId,
        roomName: entry.roomId ? (names.roomName.get(entry.roomId) ?? null) : null,
      };
    });

    const dayStructures = await Promise.all(
      [...new Set(versions.map((v: any) => v.dayStructureId))].map((id) =>
        this.dayStructures.getDayStructure(schoolId, id as string),
      ),
    );
    return { entries, dayStructures };
  }

  async teacherView(schoolId: string, teacherId: string, academicYearId?: string, termId?: string) {
    const teacher = await this.scope.ensureTeacher(schoolId, teacherId);
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const { entries, dayStructures } = await this.publishedEntriesFor(
      schoolId,
      scope,
      termId !== undefined,
      { teacherId },
    );
    return {
      teacher: { id: teacher.id, name: teacher.nameAr || teacher.fullName },
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      weeklyPeriods: entries.length,
      dayStructures,
      entries,
      exportData: this.exportData(
        `جدول المعلم ${teacher.nameAr || teacher.fullName}`,
        scope,
        entries,
      ),
    };
  }

  async roomView(schoolId: string, roomId: string, academicYearId?: string, termId?: string) {
    const room = await this.prisma.timetableRooms.findFirst({
      where: { id: roomId, schoolId, isDeleted: false },
    });
    if (!room) throw new NotFoundException('القاعة غير موجودة في هذه المدرسة');
    const scope = await this.resolveScope(schoolId, academicYearId, termId);
    const { entries, dayStructures } = await this.publishedEntriesFor(
      schoolId,
      scope,
      termId !== undefined,
      { roomId },
    );
    return {
      room: { id: room.id, name: room.name, nameAr: room.nameAr, capacity: room.capacity },
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      weeklyPeriods: entries.length,
      dayStructures,
      entries,
      exportData: this.exportData(`جدول قاعة ${room.nameAr || room.name}`, scope, entries),
    };
  }
}
