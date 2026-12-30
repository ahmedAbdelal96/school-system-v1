import { randomUUID } from 'crypto';
import { Global, INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { TenantContextInterceptor } from '../../src/common/tenant/tenant-context.interceptor';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { CurriculumScopeService } from '../../src/modules/academics/curriculum/services/curriculum-scope.service';
import { DayStructureService } from '../../src/modules/academics/timetables/services/day-structure.service';
import { TimetableEditorService } from '../../src/modules/academics/timetables/services/timetable-editor.service';
import { TimetableRepository } from '../../src/modules/academics/timetables/repositories/timetable.repository';
import { TimetableValidationService } from '../../src/modules/academics/timetables/services/timetable-validation.service';
import { TimetablesModule } from '../../src/modules/academics/timetables/timetables.module';
import { JwtAuthGuard } from '../../src/modules/platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../src/modules/platform/auth/guards/permissions.guard';
import { PersonaGuard } from '../../src/modules/platform/auth/guards/persona.guard';
import { RoleGuard } from '../../src/modules/platform/auth/guards/role.guard';
import { SchoolScopeGuard } from '../../src/modules/platform/auth/guards/school-scope.guard';
import { AppLoggerService } from '../../src/logger/logger.service';

/**
 * Phase 2 academic core against a local PostgreSQL test database:
 * day structures, rooms, versioned grid editor (draft/approve/
 * publish/copy), full conflict check incl. dated-substitution
 * warnings, completeness نقص/زيادة, assisted generation, published
 * section/teacher/room views + export data, picker options, and
 * two-school isolation on every new endpoint (service + HTTP).
 *
 *   RUN_TIMETABLE_EDITOR_INTEGRATION=true DATABASE_URL=postgresql://.../school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/timetable-editor-local.integration.spec.ts
 */
const run = process.env.RUN_TIMETABLE_EDITOR_INTEGRATION === 'true' ? describe : describe.skip;

run('Timetable grid editor (phase 2)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);

  const scope = new CurriculumScopeService(prisma);
  const dayStructures = new DayStructureService(prisma);
  const editor = new TimetableEditorService(prisma, scope, dayStructures);
  const validation = new TimetableValidationService(prisma, new TimetableRepository(prisma));

  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenantContext.run(schoolId, fn);

  const PERIODS = [
    { order: 1, label: 'الحصة الأولى', startTime: '08:00', endTime: '08:45', isBreak: false },
    { order: 2, label: 'الحصة الثانية', startTime: '08:50', endTime: '09:35', isBreak: false },
    { order: 3, label: 'فسحة', startTime: '09:35', endTime: '09:55', isBreak: true },
    { order: 4, label: 'الحصة الثالثة', startTime: '09:55', endTime: '10:40', isBreak: false },
    { order: 5, label: 'الحصة الرابعة', startTime: '10:45', endTime: '11:30', isBreak: false },
  ];
  const WORKING_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];

  const makeSchool = async (label: string) => {
    const school = await raw.schools.create({
      data: { name: `Editor ${label} ${suffix}`, nameAr: `مدرسة ${label}`, currency: 'EGP' },
    });
    await raw.schoolSettings.create({
      data: { schoolId: school.id, currency: 'EGP', maxTeacherWeeklyPeriods: 24 },
    });
    const role = await raw.roles.upsert({
      where: { name: 'Teacher' as any },
      update: {},
      create: { name: 'Teacher' as any },
    });
    const makeTeacher = async (name: string) => {
      const user = await raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `${name} ${label} ${suffix}`,
          nameAr: name,
          email: `${name}-${label}-${suffix}@test.local`.toLowerCase(),
          passwordHash: 'test-only-not-a-real-hash',
          roleId: role.id,
        },
      });
      await raw.teachers.create({ data: { userId: user.id, schoolId: school.id } });
      return user.id;
    };
    const mathTeacher = await makeTeacher('MathTeacher');
    const arabicTeacher = await makeTeacher('ArabicTeacher');
    const scienceTeacher = await makeTeacher('ScienceTeacher');

    const gradeLevel = await raw.gradeLevels.create({
      data: {
        schoolId: school.id,
        name: `Grade 1 ${label} ${suffix}`,
        nameAr: 'الأول الابتدائي',
        code: `G1-${label}-${suffix}`,
        stage: 'Primary',
      },
    });
    const section1 = await raw.classes.create({
      data: {
        schoolId: school.id,
        name: `1/A ${label} ${suffix}`,
        nameAr: '1/أ',
        gradeLevelId: gradeLevel.id,
      },
    });
    const section2 = await raw.classes.create({
      data: {
        schoolId: school.id,
        name: `1/B ${label} ${suffix}`,
        nameAr: '1/ب',
        gradeLevelId: gradeLevel.id,
      },
    });
    const makeSubject = (name: string, nameAr: string, code: string) =>
      raw.subjects.create({
        data: {
          schoolId: school.id,
          name: `${name} ${label} ${suffix}`,
          nameAr,
          code: `${code}-${label}-${suffix}`,
        },
      });
    const math = await makeSubject('Math', 'رياضيات', 'MATH');
    const arabic = await makeSubject('Arabic', 'عربي', 'AR');
    const science = await makeSubject('Science', 'علوم', 'SCI');
    const art = await makeSubject('Art', 'رسم', 'ART');

    const year = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2026/2027 ${label} ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    const term = await raw.academicTerms.create({
      data: {
        schoolId: school.id,
        academicYearId: year.id,
        name: `Term 1 ${label} ${suffix}`,
        nameAr: 'الترم الأول',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-01-31'),
        status: 'active',
      },
    });

    for (const [subject, weeklyPeriods] of [
      [math, 3],
      [arabic, 2],
      [science, 2],
      [art, 1],
    ] as const) {
      await raw.gradeLevelCurriculum.create({
        data: {
          schoolId: school.id,
          gradeLevelId: gradeLevel.id,
          academicYearId: year.id,
          subjectId: subject.id,
          weeklyPeriods,
        },
      });
    }

    const assign = (classId: string, subjectId: string, teacherId: string, weeklyPeriods: number) =>
      raw.classSubjects.create({
        data: {
          schoolId: school.id,
          classId,
          subjectId,
          teacherId,
          academicYearId: year.id,
          termId: null,
          weeklyPeriods,
        },
      });
    const s1Math = await assign(section1.id, math.id, mathTeacher, 3);
    const s1Arabic = await assign(section1.id, arabic.id, arabicTeacher, 2);
    const s1Science = await assign(section1.id, science.id, scienceTeacher, 2);
    const s2Math = await assign(section2.id, math.id, mathTeacher, 3);
    const s2Arabic = await assign(section2.id, arabic.id, arabicTeacher, 2);

    return {
      schoolId: school.id,
      mathTeacher,
      arabicTeacher,
      scienceTeacher,
      gradeLevelId: gradeLevel.id,
      section1: section1.id,
      section2: section2.id,
      mathId: math.id,
      arabicId: arabic.id,
      scienceId: science.id,
      artId: art.id,
      yearId: year.id,
      termId: term.id,
      s1Math: s1Math.id,
      s1Arabic: s1Arabic.id,
      s1Science: s1Science.id,
      s2Math: s2Math.id,
      s2Arabic: s2Arabic.id,
    };
  };

  let a: Awaited<ReturnType<typeof makeSchool>>;
  let b: Awaited<ReturnType<typeof makeSchool>>;
  let structureId: string;
  let labId: string;
  let publishedS2Id: string;
  let draftS1Id: string;
  let publishedS1Id: string;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Timetable editor integration test requires a local test database');
    }
    a = await makeSchool('A');
    b = await makeSchool('B');
  });

  afterAll(async () => {
    await raw.schools.deleteMany({ where: { id: { in: [a.schoolId, b.schoolId] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('creates, copies and validates day structures; school B sees none of A', async () => {
    const created = await as(a.schoolId, () =>
      dayStructures.createDayStructure(a.schoolId, {
        name: 'هيكل ابتدائي',
        stageId: 'Primary',
        workingDays: WORKING_DAYS,
        periods: PERIODS,
        isDefault: true,
      }),
    );
    structureId = created.id;
    expect(created.stageId).toBe('Primary');
    expect(created.periods).toHaveLength(5);
    expect(created.periods[2].isBreak).toBe(true);

    const copy = await as(a.schoolId, () =>
      dayStructures.copyDayStructure(a.schoolId, structureId, {
        name: 'هيكل إعدادي',
        stageId: 'MiddleSchool',
      }),
    );
    expect(copy.periods).toHaveLength(5);
    expect(copy.stageId).toBe('MiddleSchool');

    await expect(
      as(a.schoolId, () =>
        dayStructures.createDayStructure(a.schoolId, {
          name: 'متداخل',
          workingDays: WORKING_DAYS,
          periods: [
            { order: 1, startTime: '08:00', endTime: '09:00' },
            { order: 2, startTime: '08:30', endTime: '09:30' },
          ],
        }),
      ),
    ).rejects.toThrow(/تتداخل/);

    const bList = await as(b.schoolId, () => dayStructures.listDayStructures(b.schoolId));
    expect(bList).toHaveLength(0);
    await expect(
      as(b.schoolId, () =>
        dayStructures.updateDayStructure(b.schoolId, structureId, { name: 'x' }),
      ),
    ).rejects.toThrow(/غير موجود/);
    await expect(
      as(b.schoolId, () => dayStructures.copyDayStructure(b.schoolId, structureId, {})),
    ).rejects.toThrow(/غير موجود/);
    await expect(
      as(b.schoolId, () => dayStructures.deleteDayStructure(b.schoolId, structureId)),
    ).rejects.toThrow(/غير موجود/);
  });

  it('creates rooms with duplicate protection and isolation', async () => {
    const lab = await as(a.schoolId, () =>
      dayStructures.createRoom(a.schoolId, {
        name: `Lab ${suffix}`,
        nameAr: 'معمل العلوم',
        capacity: 30,
      }),
    );
    labId = lab.id;
    await expect(
      as(a.schoolId, () => dayStructures.createRoom(a.schoolId, { name: `lab ${suffix}` })),
    ).rejects.toThrow(/توجد قاعة/);
    await expect(
      as(b.schoolId, () => dayStructures.updateRoom(b.schoolId, labId, { name: 'x' })),
    ).rejects.toThrow(/غير موجودة/);
    await expect(as(b.schoolId, () => dayStructures.deleteRoom(b.schoolId, labId))).rejects.toThrow(
      /غير موجودة/,
    );
  });

  it('editor returns assignments, completeness, picker options and teacher loads', async () => {
    const state = await as(a.schoolId, () => editor.getEditor(a.schoolId, a.section1, a.yearId));
    expect(state.dayStructure?.id).toBe(structureId);
    expect(state.assignments).toHaveLength(4); // 3 assigned + art unassigned
    expect(state.completeness.totals.requiredPeriods).toBe(8);
    expect(state.completeness.totals.missingPeriods).toBe(8);
    expect(state.completeness.rows.find((r: any) => r.subjectId === a.artId)?.status).toBe(
      'unassigned',
    );
    expect(state.options.sections.map((o: any) => o.id)).toContain(a.section1);
    expect(state.options.teachers).toHaveLength(3);
    expect(state.options.rooms.map((o: any) => o.id)).toContain(labId);
    expect(state.teacherLoads).toHaveLength(3);

    const searched = await as(a.schoolId, () => editor.options(a.schoolId, 'رياضيات'));
    expect(searched.subjects).toHaveLength(1);
    expect(searched.subjects[0].id).toBe(a.mathId);

    await expect(
      as(b.schoolId, () => editor.getEditor(b.schoolId, a.section1, a.yearId)),
    ).rejects.toThrow(/غير موجودة/);
  });

  it('publishes section 2 first (math Sun P1, science-in-lab is section 1 only)', async () => {
    const draft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section2, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
      }),
    );
    expect(draft.status).toBe('draft');
    expect(draft.versionNumber).toBe(1);

    const saved = await as(a.schoolId, () =>
      editor.saveEntries(a.schoolId, draft.id, {
        entries: [
          { dayOfWeek: 'Sunday', periodOrder: 1, teachingAssignmentId: a.s2Math },
          { dayOfWeek: 'Monday', periodOrder: 1, teachingAssignmentId: a.s2Arabic, roomId: labId },
        ],
      }),
    );
    expect(saved.entries).toHaveLength(2);

    await expect(as(a.schoolId, () => editor.publish(a.schoolId, draft.id))).rejects.toThrow(
      /اعتمد المسودة أولًا/,
    );
    const approved = await as(a.schoolId, () => editor.approve(a.schoolId, draft.id));
    expect(approved.status).toBe('approved');
    await expect(
      as(a.schoolId, () => editor.saveEntries(a.schoolId, draft.id, { entries: [] })),
    ).rejects.toThrow(/معتمدة فلا تُعدَّل/);

    const published = await as(a.schoolId, () => editor.publish(a.schoolId, draft.id));
    publishedS2Id = published.id;
    expect(publishedS2Id).toBeTruthy();
    expect(published.status).toBe('published');
    const live = await raw.timetables.findMany({
      where: { schoolId: a.schoolId, classId: a.section2, status: 'active' },
    });
    expect(live).toHaveLength(2);
    expect(live.every((row) => row.versionEntryId)).toBe(true);
    expect(live.find((row) => row.dayOfWeek === 'Monday')?.location).toBe('معمل العلوم');
  });

  it('blocks teacher and room conflicts against the published grid, warns on dated substitution', async () => {
    const draft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section1, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
      }),
    );
    draftS1Id = draft.id;

    // Math teacher already published Sunday P1 in section 2.
    await expect(
      as(a.schoolId, () =>
        editor.saveEntries(a.schoolId, draftS1Id, {
          entries: [{ dayOfWeek: 'Sunday', periodOrder: 1, teachingAssignmentId: a.s1Math }],
        }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'TIMETABLE_GRID_CONFLICTS' }),
    });

    // Lab already published Monday P1 for section 2.
    await expect(
      as(a.schoolId, () =>
        editor.saveEntries(a.schoolId, draftS1Id, {
          entries: [
            {
              dayOfWeek: 'Monday',
              periodOrder: 1,
              teachingAssignmentId: a.s1Science,
              roomId: labId,
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'TIMETABLE_GRID_CONFLICTS' }),
    });

    // Break cell and duplicate cell are rejected with Arabic reasons.
    await expect(
      as(a.schoolId, () =>
        editor.saveEntries(a.schoolId, draftS1Id, {
          entries: [{ dayOfWeek: 'Sunday', periodOrder: 3, teachingAssignmentId: a.s1Math }],
        }),
      ),
    ).rejects.toThrow(/فسحة/);

    // Dated substitution: science teacher covers section 2 math next Sunday P1.
    const liveMath = await raw.timetables.findFirst({
      where: { schoolId: a.schoolId, classId: a.section2, dayOfWeek: 'Sunday', status: 'active' },
    });
    const nextSunday = new Date();
    nextSunday.setUTCDate(nextSunday.getUTCDate() + ((7 - nextSunday.getUTCDay()) % 7 || 7));
    await raw.timetableSubstitutions.create({
      data: {
        schoolId: a.schoolId,
        timetableId: liveMath!.id,
        originalTeacherId: a.mathTeacher,
        substituteTeacherId: a.scienceTeacher,
        startDate: nextSunday,
        endDate: nextSunday,
        status: 'active',
      },
    });

    const saved = await as(a.schoolId, () =>
      editor.saveEntries(a.schoolId, draftS1Id, {
        entries: [
          { dayOfWeek: 'Sunday', periodOrder: 1, teachingAssignmentId: a.s1Science },
          { dayOfWeek: 'Sunday', periodOrder: 2, teachingAssignmentId: a.s1Math },
          { dayOfWeek: 'Monday', periodOrder: 2, teachingAssignmentId: a.s1Math },
          { dayOfWeek: 'Monday', periodOrder: 4, teachingAssignmentId: a.s1Arabic },
          { dayOfWeek: 'Tuesday', periodOrder: 1, teachingAssignmentId: a.s1Arabic },
          { dayOfWeek: 'Tuesday', periodOrder: 2, teachingAssignmentId: a.s1Arabic },
        ],
      }),
    );
    expect(saved.warnings).toHaveLength(1);
    expect(saved.warnings[0].type).toBe('substitution');
    expect(saved.warnings[0].message).toContain(nextSunday.toISOString().slice(0, 10));

    // Completeness: math 2/3 missing 1, arabic 3/2 extra 1, science 1/2 missing 1.
    const rows = new Map(saved.completeness.rows.map((r: any) => [r.subjectId, r]));
    expect(rows.get(a.mathId)).toMatchObject({
      scheduledPeriods: 2,
      missingPeriods: 1,
      status: 'missing',
    });
    expect(rows.get(a.arabicId)).toMatchObject({
      scheduledPeriods: 3,
      extraPeriods: 1,
      status: 'extra',
    });
    expect(rows.get(a.scienceId)).toMatchObject({ missingPeriods: 1 });
  });

  it('assisted generation fills missing periods without conflicts and reports the ceiling', async () => {
    const generated = await as(a.schoolId, () => editor.generate(a.schoolId, draftS1Id, {}));
    expect(generated.conflicts).toHaveLength(0);
    expect(generated.generatedEntries).toBe(2); // math +1, science +1
    const rows = new Map(generated.completeness.rows.map((r: any) => [r.subjectId, r]));
    expect(rows.get(a.mathId)).toMatchObject({ scheduledPeriods: 3, missingPeriods: 0 });
    expect(rows.get(a.scienceId)).toMatchObject({ scheduledPeriods: 2, missingPeriods: 0 });
    expect(generated.unscheduled).toHaveLength(0);

    // A second draft with a 1-period ceiling reports what cannot be placed.
    const draft2 = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section1, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
        copyFromVersionId: draftS1Id,
      }),
    );
    await as(a.schoolId, () => editor.saveEntries(a.schoolId, draft2.id, { entries: [] }));
    const capped = await as(a.schoolId, () =>
      editor.generate(a.schoolId, draft2.id, { maxTeacherWeeklyPeriods: 1 }),
    );
    expect(capped.unscheduled.length).toBeGreaterThan(0);
    expect(capped.unscheduled.some((u: any) => u.reason.includes('حد العبء'))).toBe(true);
  });

  it('publishing archives manual legacy rows (never deletes) and locks the version', async () => {
    // Manual legacy row in the exact scope + a substitution on it.
    const manual = await raw.timetables.create({
      data: {
        schoolId: a.schoolId,
        academicYearId: a.yearId,
        termId: null,
        classId: a.section1,
        subjectId: a.artId,
        teacherId: a.scienceTeacher,
        dayOfWeek: 'Thursday',
        startTime: new Date('1970-01-01T10:45:00.000Z'),
        endTime: new Date('1970-01-01T11:30:00.000Z'),
        periodNumber: 5,
        status: 'active',
      },
    });
    const nextThursday = new Date();
    nextThursday.setUTCDate(
      nextThursday.getUTCDate() + ((((4 - nextThursday.getUTCDay()) % 7) + 7) % 7 || 7),
    );
    const sub = await raw.timetableSubstitutions.create({
      data: {
        schoolId: a.schoolId,
        timetableId: manual.id,
        originalTeacherId: a.scienceTeacher,
        substituteTeacherId: a.arabicTeacher,
        startDate: nextThursday,
        endDate: nextThursday,
        status: 'active',
      },
    });

    await as(a.schoolId, () => editor.approve(a.schoolId, draftS1Id));
    const published = await as(a.schoolId, () => editor.publish(a.schoolId, draftS1Id));
    publishedS1Id = published.id;
    expect(published.archivedLiveEntries).toBeGreaterThanOrEqual(1);

    const manualAfter = await raw.timetables.findUnique({ where: { id: manual.id } });
    expect(manualAfter?.status).toBe('archived'); // archived, not deleted
    const subAfter = await raw.timetableSubstitutions.findUnique({ where: { id: sub.id } });
    expect(subAfter).not.toBeNull();

    // No new substitution on an archived row.
    await expect(
      as(a.schoolId, () =>
        validation.validateSubstitution(
          a.schoolId,
          manual.id,
          a.mathTeacher,
          nextThursday,
          nextThursday,
        ),
      ),
    ).rejects.toThrow(/مؤرشفة/);

    // Published version is immutable.
    await expect(
      as(a.schoolId, () => editor.saveEntries(a.schoolId, publishedS1Id, { entries: [] })),
    ).rejects.toThrow(/منشورة فلا تُعدَّل/);
    await expect(
      as(a.schoolId, () => editor.generate(a.schoolId, publishedS1Id, {})),
    ).rejects.toThrow(/منشورة/);

    // Day structure shape is locked now that published versions use it.
    await expect(
      as(a.schoolId, () =>
        dayStructures.updateDayStructure(a.schoolId, structureId, { workingDays: ['Sunday'] }),
      ),
    ).rejects.toThrow(/انسخ الهيكل/);
  });

  it('editing the published grid copies it to a new draft; republishing archives v1', async () => {
    const draft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section1, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
      }),
    );
    expect(draft.copiedFromVersionId).toBe(publishedS1Id);
    expect(draft.copiedEntries).toBe(8);
    expect(draft.skippedEntries).toHaveLength(0);

    await as(a.schoolId, () => editor.approve(a.schoolId, draft.id));
    const published = await as(a.schoolId, () => editor.publish(a.schoolId, draft.id));
    expect(published.replacedVersionId).toBe(publishedS1Id);

    const versions = await as(a.schoolId, () =>
      editor.listVersions(a.schoolId, { sectionId: a.section1 }),
    );
    const statuses = versions.map((v: any) => v.status);
    expect(statuses).toContain('archived');
    expect(statuses.filter((s: string) => s === 'published')).toHaveLength(1);

    const activeLive = await raw.timetables.count({
      where: { schoolId: a.schoolId, classId: a.section1, status: 'active' },
    });
    expect(activeLive).toBe(8);
    const archivedLive = await raw.timetables.count({
      where: { schoolId: a.schoolId, classId: a.section1, status: 'archived' },
    });
    expect(archivedLive).toBeGreaterThanOrEqual(8);
    publishedS1Id = published.id;
  });

  it('copies a grid to another section remapping by subject and reporting skips', async () => {
    const draft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section2, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
        copyFromVersionId: publishedS1Id,
      }),
    );
    // Science is not assigned to section 2: its 2 entries are skipped.
    expect(draft.skippedEntries).toHaveLength(2);
    expect(draft.skippedEntries[0].reason).toContain('غير مسندة');
    expect(draft.copiedEntries).toBe(6);
    expect(
      draft.entries.every((e: any) => [a.s2Math, a.s2Arabic].includes(e.teachingAssignmentId)),
    ).toBe(true);
  });

  it('editing after approval copies the approved grid to a new draft; one approved per scope', async () => {
    // Approve a fresh copy of the published grid (the editor's
    // working version is now this approved version, locked).
    const firstDraft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section1, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
      }),
    );
    const firstApproved = await as(a.schoolId, () => editor.approve(a.schoolId, firstDraft.id));
    expect(firstApproved.status).toBe('approved');

    let state = await as(a.schoolId, () => editor.getEditor(a.schoolId, a.section1, a.yearId));
    expect(state.approved?.id).toBe(firstApproved.id);

    // The approved version itself stays locked…
    await expect(
      as(a.schoolId, () => editor.saveEntries(a.schoolId, firstApproved.id, { entries: [] })),
    ).rejects.toThrow(/معتمدة فلا تُعدَّل/);

    // …editing starts a copied draft from it, which is then saved,
    // re-approved and published in the same admin flow.
    const editDraft = await as(a.schoolId, () =>
      editor.createDraft(a.schoolId, a.section1, {
        academicYearId: a.yearId,
        dayStructureId: structureId,
        copyFromVersionId: firstApproved.id,
      }),
    );
    expect(editDraft.copiedFromVersionId).toBe(firstApproved.id);
    expect(editDraft.copiedEntries).toBe(8);
    expect(editDraft.skippedEntries).toHaveLength(0);

    await as(a.schoolId, () =>
      editor.saveEntries(a.schoolId, editDraft.id, {
        entries: editDraft.entries.map((entry: any) => ({
          dayOfWeek: entry.dayOfWeek,
          periodOrder: entry.periodOrder,
          teachingAssignmentId: entry.teachingAssignmentId,
          roomId: entry.roomId ?? undefined,
        })),
      }),
    );
    const secondApproved = await as(a.schoolId, () => editor.approve(a.schoolId, editDraft.id));

    // Approving the edited copy archived the stale approval.
    state = await as(a.schoolId, () => editor.getEditor(a.schoolId, a.section1, a.yearId));
    expect(state.approved?.id).toBe(secondApproved.id);
    const versions = await as(a.schoolId, () =>
      editor.listVersions(a.schoolId, { sectionId: a.section1 }),
    );
    expect(versions.filter((v: any) => v.status === 'approved')).toHaveLength(1);
    expect(versions.find((v: any) => v.id === firstApproved.id)?.status).toBe('archived');
    // History rows carry their entries for the read-only version view.
    expect(versions.find((v: any) => v.id === secondApproved.id)?.entries).toHaveLength(8);

    const published = await as(a.schoolId, () => editor.publish(a.schoolId, secondApproved.id));
    publishedS1Id = published.id;
    state = await as(a.schoolId, () => editor.getEditor(a.schoolId, a.section1, a.yearId));
    expect(state.approved).toBeNull();
    expect(state.published?.id).toBe(published.id);
  });

  it('published views for section/teacher/room come from the same source with export data', async () => {
    const sectionView = await as(a.schoolId, () =>
      editor.sectionView(a.schoolId, a.section1, a.yearId),
    );
    expect(sectionView.publishedVersion?.id).toBe(publishedS1Id);
    expect(sectionView.entries).toHaveLength(8);
    expect(sectionView.exportData.csv).toContain('رياضيات');
    expect(sectionView.exportData.print.headers).toHaveLength(5);
    expect(sectionView.exportData.print.rows).toHaveLength(5);
    expect(sectionView.exportData.grid.cells['Sunday:1']).toContain('علوم');

    const teacherView = await as(a.schoolId, () =>
      editor.teacherView(a.schoolId, a.mathTeacher, a.yearId),
    );
    // 3 in section 1 + 1 in section 2.
    expect(teacherView.weeklyPeriods).toBe(4);
    expect(teacherView.exportData.rows).toHaveLength(4);

    const roomView = await as(a.schoolId, () => editor.roomView(a.schoolId, labId, a.yearId));
    expect(roomView.weeklyPeriods).toBe(1);
    expect(roomView.entries[0].sectionId).toBe(a.section2);

    // Isolation on views.
    await expect(
      as(b.schoolId, () => editor.sectionView(b.schoolId, a.section1, a.yearId)),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(b.schoolId, () => editor.teacherView(b.schoolId, a.mathTeacher, a.yearId)),
    ).rejects.toThrow(/غير موجود/);
    await expect(
      as(b.schoolId, () => editor.roomView(b.schoolId, labId, a.yearId)),
    ).rejects.toThrow(/غير موجودة/);
  });

  it('school B cannot touch school A versions through any service endpoint', async () => {
    await expect(
      as(b.schoolId, () =>
        editor.createDraft(b.schoolId, a.section1, {
          academicYearId: a.yearId,
          dayStructureId: structureId,
        }),
      ),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(b.schoolId, () => editor.saveEntries(b.schoolId, publishedS1Id, { entries: [] })),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(b.schoolId, () => editor.generate(b.schoolId, publishedS1Id, {})),
    ).rejects.toThrow(/غير موجودة/);
    await expect(as(b.schoolId, () => editor.approve(b.schoolId, publishedS1Id))).rejects.toThrow(
      /غير موجودة/,
    );
    await expect(as(b.schoolId, () => editor.publish(b.schoolId, publishedS1Id))).rejects.toThrow(
      /غير موجودة/,
    );
    await expect(
      as(b.schoolId, () => editor.listVersions(b.schoolId, { sectionId: a.section1 })),
    ).rejects.toThrow(/غير موجودة/);
    const bVersions = await as(b.schoolId, () => editor.listVersions(b.schoolId, {}));
    expect(bVersions).toHaveLength(0);
  });

  it('HTTP routes win over the :id catch-all and enforce isolation + teacher-self view', async () => {
    const fakeAuth = {
      canActivate: (ctx: any) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = {
          sub: req.headers['x-user-id'] || 'admin-a',
          schoolId: req.headers['x-school-id'],
          roles: (req.headers['x-roles'] || 'Admin').split(','),
        };
        req.effectiveSchoolId = req.headers['x-school-id'];
        return true;
      },
    };
    const pass = { canActivate: () => true };
    // AppLoggerService is global in AppModule; mirror that here.
    @Global()
    @Module({
      providers: [
        {
          provide: AppLoggerService,
          useValue: {
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
            setContext: jest.fn(),
          },
        },
      ],
      exports: [AppLoggerService],
    })
    class TestLoggerModule {}
    const moduleRef = await Test.createTestingModule({
      imports: [TestLoggerModule, TimetablesModule],
      providers: [{ provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeAuth)
      .overrideGuard(RoleGuard)
      .useValue(pass)
      .overrideGuard(PersonaGuard)
      .useValue(pass)
      .overrideGuard(PermissionGuard)
      .useValue(pass)
      .overrideGuard(SchoolScopeGuard)
      .useValue(pass)
      .compile();
    const app: INestApplication = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    const http = request(app.getHttpServer());
    const asA = { 'x-school-id': a.schoolId, 'x-roles': 'Admin' };
    const asB = { 'x-school-id': b.schoolId, 'x-roles': 'Admin' };

    try {
      const structures = await http.get('/timetables/day-structures').set(asA).expect(200);
      expect(structures.body.length).toBeGreaterThanOrEqual(1);

      const options = await http.get('/timetables/options?q=رياضيات').set(asA).expect(200);
      expect(options.body.subjects).toHaveLength(1);

      const editorState = await http
        .get(`/timetables/editor/${a.section1}?academicYearId=${a.yearId}`)
        .set(asA)
        .expect(200);
      expect(editorState.body.published.id).toBe(publishedS1Id);
      expect(editorState.body.completeness).toBeDefined();

      await http.get(`/timetables/editor/${a.section1}`).set(asB).expect(404);
      await http.get('/timetables/versions').set(asA).expect(200);
      await http
        .put(`/timetables/versions/${publishedS1Id}/entries`)
        .set(asB)
        .send({ entries: [] })
        .expect(404);
      await http
        .post(`/timetables/versions/${publishedS1Id}/publish`)
        .set(asB)
        .send({})
        .expect(404);
      await http.get(`/timetables/views/section/${a.section1}`).set(asA).expect(200);
      await http.get(`/timetables/views/room/${labId}`).set(asB).expect(404);

      // Teacher sees own view, not a colleague's.
      await http
        .get(`/timetables/views/teacher/${a.mathTeacher}`)
        .set({ 'x-school-id': a.schoolId, 'x-roles': 'Teacher', 'x-user-id': a.mathTeacher })
        .expect(200);
      await http
        .get(`/timetables/views/teacher/${a.arabicTeacher}`)
        .set({ 'x-school-id': a.schoolId, 'x-roles': 'Teacher', 'x-user-id': a.mathTeacher })
        .expect(403);

      // Validation pipe rejects a malformed day structure.
      await http
        .post('/timetables/day-structures')
        .set(asA)
        .send({ name: 'x', workingDays: ['Funday'], periods: PERIODS })
        .expect(400);
    } finally {
      await app.close();
    }
  });
});
