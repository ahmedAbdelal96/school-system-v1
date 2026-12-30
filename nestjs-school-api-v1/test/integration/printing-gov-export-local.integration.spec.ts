import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { PrintingService } from '../../src/modules/platform/printing/services/printing.service';
import { GovExportService } from '../../src/modules/platform/printing/services/gov-export.service';

/**
 * Unified printing + government export (طباعة ومخرجات حكومية) against
 * a local PostgreSQL test database: print identity configured once,
 * role gates (admin/staff/parent), print log, per-school export
 * columns, preview missing-data list, 422-until-confirmed CSV export
 * (UTF-8 BOM), published-only grades/results, and two-school
 * isolation on every surface.
 *
 *   RUN_PRINTING_INTEGRATION=true DATABASE_URL=postgresql://.../school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/printing-gov-export-local.integration.spec.ts
 *
 * Setup uses a raw PrismaClient; assertions run through PrismaService
 * + TenantContextService (the production enforcement path).
 */
const run = process.env.RUN_PRINTING_INTEGRATION === 'true' ? describe : describe.skip;

run('Printing identity, print log and government export', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);
  const printing = new PrintingService(prisma);
  const gov = new GovExportService(prisma);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenantContext.run(schoolId, fn);

  const makeSchool = async (label: string) => {
    const school = await raw.schools.create({
      data: {
        name: `Printing ${label} ${suffix}`,
        nameAr: `مدرسة الطباعة ${label}`,
        currency: 'EGP',
        countryCode: 'EG',
      },
    });
    const makeUser = (name: string, nameAr: string) =>
      raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `${name} ${label} ${suffix}`,
          nameAr,
          email: `${name.toLowerCase()}-${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
        },
      });
    const admin = await makeUser('Admin', `مدير ${label}`);
    const teacher = await makeUser('Teacher', `معلم ${label}`);
    const parent = await makeUser('Parent', `ولي أمر ${label}`);

    const gradeLevel = await raw.gradeLevels.create({
      data: {
        schoolId: school.id,
        name: `Grade 5 ${label} ${suffix}`,
        nameAr: 'الصف الخامس',
        code: `G5-${label}-${suffix}`,
      },
    });
    const klass = await raw.classes.create({
      data: {
        schoolId: school.id,
        name: `5/A ${label} ${suffix}`,
        nameAr: '5/أ',
        gradeLevelId: gradeLevel.id,
      },
    });
    const subject = await raw.subjects.create({
      data: {
        schoolId: school.id,
        name: `Math ${label} ${suffix}`,
        nameAr: 'رياضيات',
        code: `MATH-${label}-${suffix}`,
      },
    });
    const year = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2026/2027 ${label} ${suffix}`,
        nameAr: '2026/2027',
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

    const makeStudent = async (name: string, nameAr: string, data: Record<string, unknown>) => {
      const user = await makeUser(name, nameAr);
      const student = await raw.students.create({
        data: {
          schoolId: school.id,
          userId: user.id,
          gradeLevelId: gradeLevel.id,
          ...data,
        } as any,
      });
      await raw.studentAcademicYears.create({
        data: {
          schoolId: school.id,
          studentId: student.id,
          academicYearId: year.id,
          gradeLevelId: gradeLevel.id,
          classId: (data.classId as string) ?? null,
          placementStatus: data.classId ? 'assigned' : 'pending',
        },
      });
      return student;
    };

    const complete = await makeStudent('Complete', `طالب كامل ${label}`, {
      classId: klass.id,
      nationalId: `2990101${label === 'A' ? '1111111' : '2222222'}`,
      birthDate: new Date('2015-01-01'),
      gender: 'male',
      nationality: 'مصري',
    });
    const incomplete = await makeStudent('Incomplete', `طالب ناقص ${label}`, {
      // No class, no national id, no birth date: must surface in missing.
    });

    await raw.grades.createMany({
      data: [
        {
          schoolId: school.id,
          studentId: complete.id,
          subjectId: subject.id,
          classId: klass.id,
          academicYearId: year.id,
          termId: term.id,
          score: 90,
          maxScore: 100,
          status: 'published',
          examType: `final-${suffix}`,
        },
        {
          schoolId: school.id,
          studentId: incomplete.id,
          subjectId: subject.id,
          classId: klass.id,
          academicYearId: year.id,
          termId: term.id,
          score: 40,
          maxScore: 100,
          status: 'draft',
          examType: `draft-${suffix}`,
        },
      ],
    });
    await raw.certificates.createMany({
      data: [
        {
          schoolId: school.id,
          studentId: complete.id,
          classId: klass.id,
          gradeLevelId: gradeLevel.id,
          academicYearId: year.id,
          termId: term.id,
          version: 2,
          status: 'published',
          resultStatus: 'pass',
          total: 270,
          maxTotal: 300,
          percent: 90,
          band: 'ممتاز',
          snapshot: {},
        },
        {
          schoolId: school.id,
          studentId: complete.id,
          classId: klass.id,
          gradeLevelId: gradeLevel.id,
          academicYearId: year.id,
          termId: term.id,
          version: 1,
          status: 'superseded',
          resultStatus: 'pass',
          total: 200,
          maxTotal: 300,
          percent: 66.67,
          band: 'جيد',
          snapshot: {},
        },
      ],
    });

    return {
      schoolId: school.id,
      admin: { userId: admin.id, roles: ['Admin'] },
      teacher: { userId: teacher.id, roles: ['Teacher'] },
      parent: { userId: parent.id, roles: ['Parent'] },
      classId: klass.id,
      gradeLevelId: gradeLevel.id,
      yearId: year.id,
      termId: term.id,
    };
  };

  let a: Awaited<ReturnType<typeof makeSchool>>;
  let b: Awaited<ReturnType<typeof makeSchool>>;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Printing integration test requires a local test database');
    }
    a = await makeSchool('A');
    b = await makeSchool('B');
  });

  afterAll(async () => {
    await raw.$disconnect();
    await prisma.$disconnect();
  });

  it('identity: defaults, admin patch, staff read, parent/teacher gates, isolation', async () => {
    const before = await as(a.schoolId, () => printing.identity(a.schoolId, a.teacher));
    expect(before.school.nameAr).toBe('مدرسة الطباعة A');
    expect(before.settings).toEqual({
      licenseNumber: '',
      footerNote: '',
      showPrintedBy: true,
      signatures: [],
    });

    await expect(as(a.schoolId, () => printing.identity(a.schoolId, a.parent))).rejects.toThrow();
    await expect(
      as(a.schoolId, () =>
        printing.updateIdentity(a.schoolId, a.teacher, {
          settings: { licenseNumber: 'X' },
        }),
      ),
    ).rejects.toThrow();

    const after = await as(a.schoolId, () =>
      printing.updateIdentity(a.schoolId, a.admin, {
        school: { phone: '01001234567' },
        settings: {
          licenseNumber: 'LIC-A',
          footerNote: 'مستند صادر من المدرسة',
          signatures: [{ role: 'مدير المدرسة', name: 'مدير A' }],
        },
      }),
    );
    expect(after.school.phone).toBe('01001234567');
    expect(after.settings.licenseNumber).toBe('LIC-A');
    expect(after.settings.signatures).toHaveLength(1);

    const other = await as(b.schoolId, () => printing.identity(b.schoolId, b.admin));
    expect(other.settings.licenseNumber).toBe('');
    expect(other.school.phone).toBe('');
  });

  it('print log: staff records, admin lists own school only', async () => {
    const entry = await as(a.schoolId, () =>
      printing.logPrint(a.schoolId, a.teacher, {
        documentType: 'certificate',
        referenceId: 'cert-a',
        title: 'شهادة طالب كامل A',
        copies: 3,
      }),
    );
    expect(entry.printedByName).toBe('معلم A');
    expect(entry.copies).toBe(3);

    await expect(
      as(a.schoolId, () => printing.listLog(a.schoolId, a.teacher, {})),
    ).rejects.toThrow();
    await expect(
      as(a.schoolId, () =>
        printing.logPrint(a.schoolId, a.parent, { documentType: 'certificate' }),
      ),
    ).rejects.toThrow();

    const listA = await as(a.schoolId, () =>
      printing.listLog(a.schoolId, a.admin, { documentType: 'certificate' }),
    );
    expect(listA.map((item) => item.referenceId)).toContain('cert-a');
    const listB = await as(b.schoolId, () => printing.listLog(b.schoolId, b.admin, {}));
    expect(listB.map((item) => item.referenceId)).not.toContain('cert-a');
  });

  it('gov columns are saved per school and do not leak', async () => {
    const templatesA = await as(a.schoolId, () => gov.templates(a.schoolId, a.admin));
    expect(templatesA).toHaveLength(4);
    await as(a.schoolId, () =>
      gov.updateColumns(a.schoolId, a.admin, {
        template: 'noor-students',
        columns: [
          { key: 'studentName', label: 'اسم الطالب', enabled: true },
          { key: 'nationalId', label: 'الرقم القومي', enabled: true },
          { key: 'birthDate', label: 'تاريخ الميلاد', enabled: true },
          { key: 'className', label: 'الفصل', enabled: true },
        ],
      }),
    );
    const afterA = await as(a.schoolId, () => gov.templates(a.schoolId, a.admin));
    const noorA = afterA.find((t) => t.key === 'noor-students')!;
    expect(noorA.savedColumns?.filter((c) => c.enabled)).toHaveLength(4);

    const afterB = await as(b.schoolId, () => gov.templates(b.schoolId, b.admin));
    expect(afterB.find((t) => t.key === 'noor-students')!.savedColumns).toBeNull();
    await expect(as(a.schoolId, () => gov.templates(a.schoolId, a.teacher))).rejects.toThrow();
  });

  it('preview reports missing data; export 422 until confirmed, then BOM CSV of own school', async () => {
    const dto = { template: 'noor-students', academicYearId: a.yearId };
    const preview = await as(a.schoolId, () => gov.preview(a.schoolId, a.admin, dto));
    expect(preview.total).toBe(2);
    expect(preview.rows.map((row) => row.studentName)).toContain('طالب كامل A');
    expect(preview.rows.map((row) => row.studentName)).not.toContain('طالب كامل B');
    const fields = preview.missing
      .filter((item) => item.studentName === 'طالب ناقص A')
      .map((item) => item.field);
    expect(fields).toEqual(expect.arrayContaining(['nationalId', 'birthDate', 'className']));
    expect(preview.missingCount).toBe(preview.missing.length);

    const error: any = await as(a.schoolId, () => gov.exportCsv(a.schoolId, a.admin, dto)).catch(
      (caught) => caught,
    );
    expect(error.getStatus()).toBe(422);
    expect(error.getResponse().missingCount).toBeGreaterThan(0);

    const file = await as(a.schoolId, () =>
      gov.exportCsv(a.schoolId, a.admin, { ...dto, confirmMissing: true }),
    );
    expect(file.content.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    const text = file.content.toString('utf8');
    expect(text).toContain('اسم الطالب,الرقم القومي,تاريخ الميلاد,الفصل');
    expect(text).toContain('طالب كامل A');
    expect(text).not.toContain('طالب كامل B');
  });

  it('grades export is published-only; results export is the published snapshot', async () => {
    const grades = await as(a.schoolId, () =>
      gov.preview(a.schoolId, a.admin, {
        template: 'noor-grades',
        academicYearId: a.yearId,
        termId: a.termId,
      }),
    );
    expect(grades.total).toBe(1);
    expect(grades.rows[0]).toMatchObject({ studentName: 'طالب كامل A', score: '90' });
    expect(grades.missingCount).toBe(0);

    const results = await as(a.schoolId, () =>
      gov.exportCsv(a.schoolId, a.admin, {
        template: 'emis-results',
        academicYearId: a.yearId,
        termId: a.termId,
      }),
    );
    const text = results.content.toString('utf8');
    expect(text).toContain('طالب كامل A');
    expect(text).toContain('270');
    expect(text).not.toContain('200');
    expect(results.missingCount).toBe(0);
  });

  it('scope ids from another school fail closed', async () => {
    await expect(
      as(a.schoolId, () =>
        gov.preview(a.schoolId, a.admin, {
          template: 'noor-students',
          classId: b.classId,
        }),
      ),
    ).rejects.toThrow();
    await expect(
      as(a.schoolId, () =>
        gov.preview(a.schoolId, a.admin, {
          template: 'noor-students',
          academicYearId: b.yearId,
        }),
      ),
    ).rejects.toThrow();
  });
});
