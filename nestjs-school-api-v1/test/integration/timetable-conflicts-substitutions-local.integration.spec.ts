import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { CountersService } from '../../src/modules/platform/counters/counters.service';
import { AppLoggerService } from '../../src/logger/logger.service';
import { TimetableRepository } from '../../src/modules/academics/timetables/repositories/timetable.repository';
import { TimetableSubstitutionRepository } from '../../src/modules/academics/timetables/repositories/timetable-substitution.repository';
import { TimetableValidationService } from '../../src/modules/academics/timetables/services/timetable-validation.service';
import { TimetableConflictService } from '../../src/modules/academics/timetables/services/timetable-conflict.service';
import { TimetableQueryService } from '../../src/modules/academics/timetables/services/timetable-query.service';
import { TimetableService } from '../../src/modules/academics/timetables/services/timetable.service';
import { TimetableSubstitutionService } from '../../src/modules/academics/timetables/services/timetable-substitution.service';

/**
 * Wave-0 timetable hardening against a local PostgreSQL test database
 * with two schools: comprehensive conflict checks (no-term vs term,
 * bulk-internal, teacher/class/room) and the dated substitution layer.
 *
 *   RUN_TIMETABLE_WAVE0_INTEGRATION=true \
 *   DATABASE_URL=postgresql://postgres@localhost:PORT/school_wave0_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/timetable-conflicts-substitutions-local.integration.spec.ts
 *
 * Setup/teardown use a raw PrismaClient; assertions run through
 * PrismaService + TenantContextService (the production enforcement path).
 * Dates are fixed Mondays (2027-01-04/11/18) so weekday checks are real.
 */
const run =
  process.env.RUN_TIMETABLE_WAVE0_INTEGRATION === 'true' ? describe : describe.skip;

run('Timetable conflicts + dated substitutions (wave 0)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const repository = new TimetableRepository(prisma);
  const substitutionRepository = new TimetableSubstitutionRepository(prisma);
  const validation = new TimetableValidationService(prisma, repository);
  const conflictService = new TimetableConflictService(repository, validation);
  const queryService = new TimetableQueryService(
    repository,
    validation,
    { get: async () => undefined, set: async () => undefined, del: async () => undefined } as never,
    tenantContext,
  );
  const substitutionService = new TimetableSubstitutionService(
    prisma,
    repository,
    substitutionRepository,
    validation,
    conflictService,
  );
  const timetableService = new TimetableService(
    prisma,
    repository,
    validation,
    conflictService,
    queryService,
    new CountersService(prisma, new AppLoggerService()),
    substitutionService,
  );
  const suffix = randomUUID().slice(0, 8);

  let schoolA: string;
  let schoolB: string;
  let yearA: string;
  let term1A: string;
  let term2A: string;
  let classA1: string;
  let classA2: string;
  let classA3: string;
  let subjectMath: string;
  let subjectArabic: string;
  let teacherOriginal: string;
  let teacherQualifiedLight: string;
  let teacherQualifiedBusy: string;
  let teacherUnqualified: string;
  let teacherBusySlot: string;
  let teacherB: string;
  let adminA: string;

  const asA = <T>(fn: () => Promise<T>) => tenantContext.run(schoolA, fn);
  const asB = <T>(fn: () => Promise<T>) => tenantContext.run(schoolB, fn);

  const createEntry = (patch: Record<string, unknown> = {}) =>
    asA(() =>
      timetableService.create({
        schoolId: schoolA,
        academicYearId: yearA,
        classId: classA1,
        subjectId: subjectMath,
        teacherId: teacherOriginal,
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '08:45',
        periodNumber: 1,
        location: 'Room 101',
        ...patch,
      } as never),
    );

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Timetable wave-0 integration test requires a local test database');
    }

    const roleIds: Record<string, string> = {};
    for (const name of ['Admin', 'Teacher'] as const) {
      const role = await raw.roles.upsert({ where: { name }, update: {}, create: { name } });
      roleIds[name] = role.id;
    }

    const a = await raw.schools.create({
      data: { name: `Wave0 A ${suffix}`, currency: 'EGP' },
    });
    const b = await raw.schools.create({
      data: { name: `Wave0 B ${suffix}`, currency: 'EGP' },
    });
    schoolA = a.id;
    schoolB = b.id;

    const makeUser = async (schoolId: string, role: string, label: string) => {
      const user = await raw.users.create({
        data: {
          schoolId,
          fullName: `${label} ${suffix}`,
          email: `${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
          roleId: roleIds[role],
        },
      });
      return user.id;
    };

    adminA = await makeUser(schoolA, 'Admin', 'admin-a');
    teacherOriginal = await makeUser(schoolA, 'Teacher', 'teacher-original');
    teacherQualifiedLight = await makeUser(schoolA, 'Teacher', 'teacher-qualified-light');
    teacherQualifiedBusy = await makeUser(schoolA, 'Teacher', 'teacher-qualified-busy');
    teacherUnqualified = await makeUser(schoolA, 'Teacher', 'teacher-unqualified');
    teacherBusySlot = await makeUser(schoolA, 'Teacher', 'teacher-busy-slot');
    teacherB = await makeUser(schoolB, 'Teacher', 'teacher-b');

    const year = await raw.academicYears.create({
      data: {
        schoolId: schoolA,
        name: `2026-2027 ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    yearA = year.id;
    const term1 = await raw.academicTerms.create({
      data: {
        schoolId: schoolA,
        academicYearId: yearA,
        name: `Term 1 ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-01-31'),
        status: 'active',
      },
    });
    const term2 = await raw.academicTerms.create({
      data: {
        schoolId: schoolA,
        academicYearId: yearA,
        name: `Term 2 ${suffix}`,
        startDate: new Date('2027-02-01'),
        endDate: new Date('2027-06-30'),
        status: 'upcoming',
      },
    });
    term1A = term1.id;
    term2A = term2.id;

    const grade = await raw.gradeLevels.create({
      data: { schoolId: schoolA, name: `Grade 7 ${suffix}`, code: `G7-${suffix}` },
    });
    const makeClass = async (name: string) =>
      (
        await raw.classes.create({
          data: { schoolId: schoolA, name: `${name} ${suffix}`, gradeLevelId: grade.id },
        })
      ).id;
    classA1 = await makeClass('7-A');
    classA2 = await makeClass('7-B');
    classA3 = await makeClass('7-C');

    subjectMath = (
      await raw.subjects.create({
        data: { schoolId: schoolA, name: `Math ${suffix}`, code: `MATH-${suffix}` },
      })
    ).id;
    subjectArabic = (
      await raw.subjects.create({
        data: { schoolId: schoolA, name: `Arabic ${suffix}`, code: `AR-${suffix}` },
      })
    ).id;

    await raw.teacherSubjects.createMany({
      data: [
        { schoolId: schoolA, teacherId: teacherOriginal, subjectId: subjectMath },
        {
          schoolId: schoolA,
          teacherId: teacherQualifiedLight,
          subjectId: subjectMath,
          qualificationLevel: 'expert',
          yearsOfExperience: 9,
        },
        { schoolId: schoolA, teacherId: teacherQualifiedBusy, subjectId: subjectMath },
        { schoolId: schoolA, teacherId: teacherUnqualified, subjectId: subjectArabic },
      ],
    });

    // Phase 1 gate: a session's subject must be assigned to its class
    // for the year, so the fixture assigns both subjects year-wide.
    await raw.classSubjects.createMany({
      data: [classA1, classA2, classA3].flatMap((classId) =>
        [subjectMath, subjectArabic].map((subjectId) => ({
          schoolId: schoolA,
          classId,
          subjectId,
          teacherId: teacherOriginal,
          academicYearId: yearA,
          termId: null,
        })),
      ),
    });
  });

  afterAll(async () => {
    for (const schoolId of [schoolA, schoolB]) {
      if (!schoolId) continue;
      await raw.timetableSubstitutions.deleteMany({ where: { schoolId } });
      await raw.timetables.deleteMany({ where: { schoolId } });
      await raw.teacherSubjects.deleteMany({ where: { schoolId } });
      await raw.moduleCounters.deleteMany({ where: { schoolId } });
      await raw.classes.deleteMany({ where: { schoolId } });
      await raw.gradeLevels.deleteMany({ where: { schoolId } });
      await raw.subjects.deleteMany({ where: { schoolId } });
      await raw.academicTerms.deleteMany({ where: { schoolId } });
      await raw.academicYears.deleteMany({ where: { schoolId } });
      await raw.users.deleteMany({ where: { schoolId } });
      await raw.schools.deleteMany({ where: { id: schoolId } });
    }
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  // =======================================================================
  // COMPREHENSIVE CONFLICTS
  // =======================================================================

  it('term entry blocks a no-term entry for the same class slot (and teacher/room)', async () => {
    await createEntry({ termId: term1A });

    // No termId at all: must still conflict on class+teacher+room.
    await expect(createEntry({ subjectId: subjectArabic })).rejects.toMatchObject({
      status: 409,
    });

    const check = await asA(() =>
      conflictService.checkConflicts({
        schoolId: schoolA,
        classId: classA1,
        teacherId: teacherOriginal,
        location: 'room 101',
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '08:45',
        academicYearId: yearA,
      }),
    );
    expect(check.hasConflict).toBe(true);
    expect(check.conflicts.map((c) => c.type).sort()).toEqual(['class', 'room', 'teacher']);
  });

  it('no-term entry blocks a term entry; different terms may share the slot', async () => {
    // Tuesday 08:00, no term, class 7-B.
    await createEntry({
      classId: classA2,
      teacherId: teacherQualifiedLight,
      dayOfWeek: 'Tuesday',
      location: 'Room 102',
    });
    await expect(
      createEntry({
        classId: classA2,
        teacherId: teacherUnqualified,
        subjectId: subjectArabic,
        dayOfWeek: 'Tuesday',
        location: 'Room 103',
        termId: term1A,
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Wednesday: term1 then term2 same class/teacher/room is legitimate.
    await createEntry({
      classId: classA3,
      teacherId: teacherQualifiedBusy,
      dayOfWeek: 'Wednesday',
      location: 'Room 104',
      termId: term1A,
    });
    const term2Entry = await createEntry({
      classId: classA3,
      teacherId: teacherQualifiedBusy,
      dayOfWeek: 'Wednesday',
      location: 'Room 104',
      termId: term2A,
    });
    expect(term2Entry.termId).toBe(term2A);
  });

  it('bulk rejects entries conflicting inside the batch itself', async () => {
    const result = await asA(() =>
      timetableService.bulkCreate({
        schoolId: schoolA,
        academicYearId: yearA,
        entries: [
          {
            classId: classA1,
            subjectId: subjectMath,
            teacherId: teacherQualifiedLight,
            dayOfWeek: 'Thursday',
            startTime: '08:00',
            endTime: '08:45',
            location: 'Room 201',
            termId: term1A,
          },
          {
            // Same class slot, no term: internal conflict with entry 0.
            classId: classA1,
            subjectId: subjectArabic,
            teacherId: teacherUnqualified,
            dayOfWeek: 'Thursday',
            startTime: '08:00',
            endTime: '08:45',
            location: 'Room 202',
          },
          {
            // Same teacher as entry 0 at the same time, different class.
            classId: classA2,
            subjectId: subjectMath,
            teacherId: teacherQualifiedLight,
            dayOfWeek: 'Thursday',
            startTime: '08:15',
            endTime: '09:00',
            location: 'Room 203',
            termId: term1A,
          },
          {
            // Same room as entry 0 (case-insensitive), different class/teacher.
            classId: classA3,
            subjectId: subjectArabic,
            teacherId: teacherUnqualified,
            dayOfWeek: 'Thursday',
            startTime: '08:00',
            endTime: '08:45',
            location: 'room 201',
            termId: term1A,
          },
          {
            // Clean entry: adjacent slot.
            classId: classA1,
            subjectId: subjectMath,
            teacherId: teacherQualifiedLight,
            dayOfWeek: 'Thursday',
            startTime: '08:45',
            endTime: '09:30',
            location: 'Room 201',
            termId: term1A,
          },
        ],
      } as never),
    );

    expect(result.created).toBe(2);
    expect(result.failed).toBe(3);
    expect(result.errors?.map((e) => e.index)).toEqual([1, 2, 3]);
    expect(result.errors?.[0].message).toContain('within batch');
  });

  // =======================================================================
  // DATED SUBSTITUTION LAYER
  // =======================================================================

  let mondayEntryId: string;
  let firstSubstitutionId: string;

  it('candidates: available only, qualified first, lightest load first', async () => {
    // teacherBusySlot teaches another class at the same Monday slot.
    await createEntry({
      classId: classA2,
      teacherId: teacherBusySlot,
      subjectId: subjectArabic,
      location: 'Room 105',
      termId: term1A,
    });
    // Give teacherQualifiedBusy a heavier weekly load than the light one.
    await createEntry({
      classId: classA3,
      teacherId: teacherQualifiedBusy,
      dayOfWeek: 'Friday',
      location: 'Room 106',
      termId: term1A,
    });
    await createEntry({
      classId: classA3,
      teacherId: teacherQualifiedBusy,
      dayOfWeek: 'Friday',
      startTime: '09:00',
      endTime: '09:45',
      location: 'Room 106',
      termId: term1A,
    });

    const monday = await raw.timetables.findFirstOrThrow({
      where: { schoolId: schoolA, classId: classA1, dayOfWeek: 'Monday' },
    });
    mondayEntryId = monday.id;

    const result = await asA(() =>
      substitutionService.getCandidates(schoolA, mondayEntryId, '2027-01-04'),
    );
    const ids = result.candidates.map((c) => c.teacherId);
    expect(ids).not.toContain(teacherOriginal);
    expect(ids).not.toContain(teacherBusySlot);
    expect(ids).not.toContain(teacherB);
    expect(result.candidates[0].teacherId).toBe(teacherQualifiedLight);
    expect(result.candidates[0].qualifiedForSubject).toBe(true);
    expect(result.candidates[0].qualificationLevel).toBe('expert');
    const qualifiedBusy = result.candidates.find(
      (c) => c.teacherId === teacherQualifiedBusy,
    );
    const unqualified = result.candidates.find((c) => c.teacherId === teacherUnqualified);
    expect(qualifiedBusy).toBeDefined();
    expect(unqualified?.qualifiedForSubject).toBe(false);
    expect(ids.indexOf(teacherQualifiedBusy)).toBeLessThan(ids.indexOf(teacherUnqualified));
    expect(result.existingSubstitution).toBeNull();

    // Wrong weekday is rejected, not silently accepted.
    await expect(
      asA(() => substitutionService.getCandidates(schoolA, mondayEntryId, '2027-01-05')),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('substitution does not mutate or hide the weekly entry', async () => {
    const before = await raw.timetables.findUniqueOrThrow({ where: { id: mondayEntryId } });

    const created = await asA(() =>
      substitutionService.createSubstitution(
        schoolA,
        mondayEntryId,
        {
          substituteTeacherId: teacherQualifiedLight,
          startDate: '2027-01-04',
          reason: 'غياب مرضي',
        },
        adminA,
      ),
    );
    firstSubstitutionId = created.id;
    expect(created.originalTeacherId).toBe(teacherOriginal);
    expect(created.substituteTeacherId).toBe(teacherQualifiedLight);
    expect(created.startDate).toBe('2027-01-04');
    expect(created.endDate).toBe('2027-01-04');
    expect(created.status).toBe('active');
    expect(created.createdBy).toBe(adminA);

    const after = await raw.timetables.findUniqueOrThrow({ where: { id: mondayEntryId } });
    expect(after.teacherId).toBe(before.teacherId);
    expect(after.status).toBe(before.status);
    expect(after.originalTeacherId).toBeNull();
    expect(after.substitutionDate).toBeNull();

    // The original session still blocks the slot in conflict checks.
    const check = await asA(() =>
      conflictService.checkConflicts({
        schoolId: schoolA,
        classId: classA1,
        teacherId: teacherOriginal,
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '08:45',
        academicYearId: yearA,
        termId: term1A,
      }),
    );
    expect(check.hasConflict).toBe(true);

    // Effective teacher that day is the substitute; the next Monday is not.
    await expect(
      asA(() =>
        substitutionService.getEffectiveTeacherId(schoolA, mondayEntryId, '2027-01-04'),
      ),
    ).resolves.toBe(teacherQualifiedLight);
    await expect(
      asA(() =>
        substitutionService.getEffectiveTeacherId(schoolA, mondayEntryId, '2027-01-11'),
      ),
    ).resolves.toBe(teacherOriginal);
  });

  it('second overlapping cover is rejected; non-overlapping keeps the original', async () => {
    await expect(
      asA(() =>
        substitutionService.createSubstitution(schoolA, mondayEntryId, {
          substituteTeacherId: teacherQualifiedBusy,
          startDate: '2027-01-04',
        }),
      ),
    ).rejects.toMatchObject({ status: 409 });

    const second = await asA(() =>
      substitutionService.createSubstitution(
        schoolA,
        mondayEntryId,
        {
          substituteTeacherId: teacherQualifiedBusy,
          startDate: '2027-01-11',
          endDate: '2027-01-18',
          reason: 'إجازة',
        },
        adminA,
      ),
    );
    expect(second.originalTeacherId).toBe(teacherOriginal);
    expect(second.startDate).toBe('2027-01-11');
    expect(second.endDate).toBe('2027-01-18');

    const entry = await raw.timetables.findUniqueOrThrow({ where: { id: mondayEntryId } });
    expect(entry.teacherId).toBe(teacherOriginal);
    expect(entry.status).toBe('active');
  });

  it('substitute cannot be double-booked through the substitution layer', async () => {
    // Another Monday 08:00 session (class 7-C) whose original is busy-slot teacher.
    const other = await createEntry({
      classId: classA3,
      teacherId: teacherBusySlot,
      subjectId: subjectArabic,
      location: 'Room 107',
      termId: term2A,
    });
    // teacherQualifiedLight already covers classA1 on 2027-01-04 at 08:00.
    await expect(
      asA(() =>
        substitutionService.createSubstitution(schoolA, other.id, {
          substituteTeacherId: teacherQualifiedLight,
          startDate: '2027-01-04',
        }),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('list by day/range and revert restores the original state', async () => {
    const day = await asA(() =>
      substitutionService.listSubstitutions(schoolA, { from: '2027-01-04', to: '2027-01-04' }),
    );
    expect(day.substitutions.map((s) => s.id)).toContain(firstSubstitutionId);
    expect(day.substitutions[0].timetable?.classId).toBe(classA1);

    const range = await asA(() =>
      substitutionService.listSubstitutions(schoolA, {
        from: '2027-01-01',
        to: '2027-01-31',
        status: 'active',
      }),
    );
    expect(range.substitutions.length).toBeGreaterThanOrEqual(2);

    const cancelled = await asA(() =>
      substitutionService.cancelSubstitution(
        schoolA,
        firstSubstitutionId,
        { reason: 'رجع المعلم' },
        adminA,
      ),
    );
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledBy).toBe(adminA);
    expect(cancelled.cancelReason).toBe('رجع المعلم');

    // Idempotent second cancel keeps the first audit record.
    const again = await asA(() =>
      substitutionService.cancelSubstitution(schoolA, firstSubstitutionId, {}, adminA),
    );
    expect(again.status).toBe('cancelled');
    expect(again.cancelReason).toBe('رجع المعلم');

    await expect(
      asA(() =>
        substitutionService.getEffectiveTeacherId(schoolA, mondayEntryId, '2027-01-04'),
      ),
    ).resolves.toBe(teacherOriginal);

    // After revert a new cover for the same day can be created.
    const recreated = await asA(() =>
      substitutionService.createSubstitution(schoolA, mondayEntryId, {
        substituteTeacherId: teacherUnqualified,
        startDate: '2027-01-04',
      }),
    );
    expect(recreated.status).toBe('active');
    expect(recreated.originalTeacherId).toBe(teacherOriginal);
  });

  it('legacy substitute/revert endpoints ride the dated layer', async () => {
    const reverted = await asA(() =>
      timetableService.revertSubstitution(schoolA, mondayEntryId, { date: '2027-01-04' }, adminA),
    );
    expect(reverted.cancelled).toBe(1);

    const created = await asA(() =>
      timetableService.substituteTeacher(
        schoolA,
        mondayEntryId,
        { substituteTeacherId: teacherQualifiedLight, date: '2027-01-04' },
        adminA,
      ),
    );
    expect(created.status).toBe('active');
    expect(created.originalTeacherId).toBe(teacherOriginal);

    const entry = await raw.timetables.findUniqueOrThrow({ where: { id: mondayEntryId } });
    expect(entry.teacherId).toBe(teacherOriginal);
    expect(entry.status).toBe('active');
  });

  // =======================================================================
  // TENANT ISOLATION
  // =======================================================================

  it('school B cannot see, create, or cancel school A substitutions', async () => {
    const listB = await asB(() =>
      substitutionService.listSubstitutions(schoolB, {
        from: '2027-01-01',
        to: '2027-01-31',
      }),
    );
    expect(listB.substitutions).toEqual([]);

    await expect(
      asB(() => substitutionService.getCandidates(schoolB, mondayEntryId, '2027-01-04')),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      asB(() =>
        substitutionService.createSubstitution(schoolB, mondayEntryId, {
          substituteTeacherId: teacherB,
          startDate: '2027-01-25',
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      asB(() =>
        substitutionService.cancelSubstitution(schoolB, firstSubstitutionId, {}, null),
      ),
    ).rejects.toMatchObject({ status: 404 });

    // A teacher from school B cannot cover a school A session.
    await expect(
      asA(() =>
        substitutionService.createSubstitution(schoolA, mondayEntryId, {
          substituteTeacherId: teacherB,
          startDate: '2027-01-25',
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
