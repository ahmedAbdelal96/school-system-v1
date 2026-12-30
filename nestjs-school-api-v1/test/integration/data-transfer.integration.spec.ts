import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { DataTransferService } from '../../src/modules/operations/data-transfer/data-transfer.service';

/**
 * Import/export proof on a real local database with two schools:
 * a file containing valid rows, an in-file duplicate, an existing-student
 * duplicate and an invalid row; siblings sharing one parent; opening
 * balances that cannot reach the other school's student; exports that never
 * leak the other school.
 *
 *   RUN_DATA_TRANSFER_TEST=true DATABASE_URL=postgresql://.../school_test
 */
const run = process.env.RUN_DATA_TRANSFER_TEST === 'true' ? describe : describe.skip;

run('Data transfer import/export between two schools', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const service = new DataTransferService(prisma);
  const suffix = Date.now().toString(36);

  let schoolA: string;
  let schoolB: string;
  let actorId: string;
  let existingNationalId: string;
  let studentBCode: string;
  let studentBName: string;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Data transfer test requires a local test database');
    }
    for (const name of ['Student', 'Parent', 'Teacher'] as const) {
      await raw.roles.upsert({ where: { name }, update: {}, create: { name } });
    }
    const a = await raw.schools.create({ data: { name: `DT A ${suffix}`, currency: 'EGP' } });
    const b = await raw.schools.create({ data: { name: `DT B ${suffix}`, currency: 'EGP' } });
    schoolA = a.id;
    schoolB = b.id;

    const actor = await raw.users.create({
      data: {
        schoolId: schoolA,
        fullName: 'DT Actor',
        email: `dt-actor-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    actorId = actor.id;

    const grade = await raw.gradeLevels.create({
      data: { schoolId: schoolA, name: 'Grade 1', nameAr: 'الصف الأول', code: `G1-${suffix}` },
    });
    await raw.classes.create({
      data: { schoolId: schoolA, name: '1/A', nameAr: '1/أ', gradeLevelId: grade.id },
    });

    existingNationalId = `3010101${suffix.replace(/\D/g, '').padStart(7, '0').slice(0, 7)}`;
    const existingUser = await raw.users.create({
      data: {
        schoolId: schoolA,
        fullName: 'طالب موجود أصلًا',
        email: `dt-existing-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    await raw.students.create({
      data: { schoolId: schoolA, userId: existingUser.id, nationalId: existingNationalId },
    });

    studentBName = `طالب مدرسة أخرى ${suffix}`;
    const userB = await raw.users.create({
      data: {
        schoolId: schoolB,
        fullName: studentBName,
        email: `dt-b-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    const studentB = await raw.students.create({
      data: { schoolId: schoolB, userId: userB.id, admissionNumber: `B-ONLY-${suffix}` },
    });
    // studentCode is a per-school sequence (ST-000001 exists in both schools),
    // so the cross-school probe must use a key unique to school B.
    studentBCode = studentB.admissionNumber as string;
  });

  afterAll(async () => {
    await raw.schools.deleteMany({ where: { id: { in: [schoolA, schoolB] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('previews valid/duplicate/invalid rows without writing', async () => {
    const before = await raw.students.count({ where: { schoolId: schoolA } });
    const preview = await tenantContext.run(schoolA, () =>
      service.preview('students', schoolA, [
        {
          'اسم الطالب': 'طالب جديد أول',
          'الصف الدراسي': 'الصف الأول',
          الفصل: '1/أ',
          'اسم ولي الأمر': 'ولي أمر مشترك',
          'هاتف ولي الأمر': '01001110001',
        },
        {
          'اسم الطالب': 'طالب مكرر موجود',
          'الرقم القومي': existingNationalId,
          'اسم ولي الأمر': 'ولي أمر',
          'هاتف ولي الأمر': '01001110002',
        },
        { 'اسم الطالب': 'x' },
      ]),
    );
    expect(preview).toMatchObject({ total: 3, valid: 1, duplicates: 1, invalid: 1 });
    expect(preview.rows[1].rowNumber).toBe(3);
    expect(await raw.students.count({ where: { schoolId: schoolA } })).toBe(before);
  });

  it('commits accepted rows atomically, siblings share one parent, skips are reported', async () => {
    const result = await tenantContext.run(schoolA, () =>
      service.commit(
        'students',
        schoolA,
        actorId,
        [
          {
            'اسم الطالب': 'أخ أول',
            'الصف الدراسي': 'الصف الأول',
            الفصل: '1/أ',
            'اسم ولي الأمر': 'ولي أمر مشترك',
            'هاتف ولي الأمر': '01001110001',
          },
          {
            'اسم الطالب': 'أخ ثانٍ',
            'اسم ولي الأمر': 'ولي أمر مشترك',
            'هاتف ولي الأمر': '01001110001',
          },
          {
            'اسم الطالب': 'طالب مكرر موجود',
            'الرقم القومي': existingNationalId,
            'اسم ولي الأمر': 'ولي أمر',
            'هاتف ولي الأمر': '01001110002',
          },
          { 'اسم الطالب': 'x' },
        ],
        'skip',
      ),
    );
    expect(result.created).toBe(2);
    expect(result.skipped).toBe(2);
    expect(result.failedRows.map((r) => r.rowNumber)).toEqual([4, 5]);

    const parents = await raw.users.findMany({
      where: { schoolId: schoolA, phone: '01001110001' },
    });
    expect(parents).toHaveLength(1);
    const links = await raw.parentStudents.count({
      where: { schoolId: schoolA, parentId: parents[0].id },
    });
    expect(links).toBe(2);
    const placed = await raw.students.findFirst({
      where: { schoolId: schoolA, users: { fullName: 'أخ أول' } },
    });
    expect(placed?.classId).toBeTruthy();
    expect(placed?.admissionStatus).toBe('enrolled');
  });

  it('opening balances cannot reach the other school student', async () => {
    const mine = await raw.students.findFirst({
      where: { schoolId: schoolA, users: { fullName: 'أخ أول' } },
    });
    const result = await tenantContext.run(schoolA, () =>
      service.commit(
        'opening-balances',
        schoolA,
        actorId,
        [
          { 'كود الطالب': mine!.studentCode, 'المبلغ المستحق': 2500, البيان: 'رصيد افتتاحي' },
          { 'كود الطالب': studentBCode, 'المبلغ المستحق': 9999 },
        ],
        'skip',
      ),
    );
    expect(result.created).toBe(1);
    expect(result.failedRows[0].errors.join(' ')).toContain('لا يوجد طالب بهذا الكود');
    const invoices = await raw.feeInvoices.findMany({ where: { schoolId: schoolA } });
    expect(invoices).toHaveLength(1);
    expect(Number(invoices[0].balanceAmount)).toBe(2500);
    expect(await raw.feeInvoices.count({ where: { schoolId: schoolB } })).toBe(0);
  });

  it('exports never leak the other school', async () => {
    const exported = await tenantContext.run(schoolA, () =>
      service.exportData('students', schoolA),
    );
    const flat = JSON.stringify(exported.rows);
    expect(flat).toContain('أخ أول');
    expect(flat).not.toContain(studentBName);
    expect(flat).not.toContain(studentBCode); // B-only admission number
    const fees = await tenantContext.run(schoolA, () => service.exportData('fees', schoolA));
    expect(fees.rows).toHaveLength(1);
  });

  it('imports teachers and flags duplicates on re-import', async () => {
    const rows = [
      { 'اسم المعلم': 'معلم مستورد', 'البريد الإلكتروني': `dt-teacher-${suffix}@test.local`, الهاتف: '01002220001' },
    ];
    const first = await tenantContext.run(schoolA, () =>
      service.commit('teachers', schoolA, actorId, rows, 'skip'),
    );
    expect(first.created).toBe(1);
    const second = await tenantContext.run(schoolA, () =>
      service.commit('teachers', schoolA, actorId, rows, 'skip'),
    );
    expect(second.created).toBe(0);
    expect(second.duplicates).toBe(1);
    expect(await raw.teachers.count({ where: { schoolId: schoolA } })).toBe(1);
    expect(await raw.teachers.count({ where: { schoolId: schoolB } })).toBe(0);
  });
});
