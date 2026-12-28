import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { StudentAdmissionService } from '../../src/modules/people/students/admission/student-admission.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';
import { CountersService } from '../../src/modules/platform/counters/counters.service';

const localTest = process.env.RUN_LOCAL_ADMISSION_INTEGRATION === 'true' ? describe : describe.skip;

localTest('Admission class capacity on the existing local PostgreSQL database', () => {
  const marker = `admission-capacity-${randomUUID()}`;
  let prisma: PrismaClient;
  let classId: string | undefined;
  let schoolId: string;
  let yearId: string;
  let gradeId: string;

  beforeAll(async () => {
    const target = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
      throw new Error('This fixture requires the existing local smart_school_system development database');
    }
    prisma = new PrismaClient();
    const year = await prisma.academicYears.findFirst({ where: { status: 'active', deletedAt: null, schoolId: { not: null } } });
    if (!year?.schoolId) throw new Error('An active seeded school year is required');
    const grade = await prisma.gradeLevels.findFirst({ where: { schoolId: year.schoolId, isDeleted: false } });
    if (!grade) throw new Error('A seeded grade is required');
    schoolId = year.schoolId;
    yearId = year.id;
    gradeId = grade.id;
    const created = await prisma.classes.create({ data: { schoolId, gradeLevelId: gradeId, name: marker, maxStudents: 1 } });
    classId = created.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      const students = await prisma.students.findMany({ where: { admissionKey: { startsWith: marker } }, select: { id: true, userId: true } });
      const studentIds = students.map((student) => student.id);
      if (studentIds.length) {
        await prisma.studentAcademicYears.deleteMany({ where: { studentId: { in: studentIds }, schoolId } });
        await prisma.students.deleteMany({ where: { id: { in: studentIds }, schoolId } });
        await prisma.users.deleteMany({ where: { id: { in: students.map((student) => student.userId) }, schoolId } });
      }
      if (classId) await prisma.classes.deleteMany({ where: { id: classId, schoolId, name: marker } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('persists one enrollment when two admissions compete for the last place', async () => {
    const wallet = { ensureWalletForStudent: jest.fn() } as unknown as WalletService;
    const counters = { incrementCounters: jest.fn() } as unknown as CountersService;
    const service = new StudentAdmissionService(prisma as unknown as PrismaService, wallet, counters);
    const results = await Promise.allSettled([0, 1].map((index) => service.create(schoolId, {
      fullName: `Capacity fixture ${index}`, academicYearId: yearId, gradeLevelId: gradeId,
      classId: classId!, admissionKey: `${marker}-${index}`,
    })));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await prisma.studentAcademicYears.count({ where: { schoolId, academicYearId: yearId, classId, placementStatus: 'assigned' } })).toBe(1);
  });

  it('does not create two admissions with the same identity under concurrent requests', async () => {
    const wallet = { ensureWalletForStudent: jest.fn() } as unknown as WalletService;
    const counters = { incrementCounters: jest.fn() } as unknown as CountersService;
    const service = new StudentAdmissionService(prisma as unknown as PrismaService, wallet, counters);
    const results = await Promise.allSettled([0, 1].map((index) => service.create(schoolId, {
      fullName: `Identity fixture ${index}`, nationalId: index === 0 ? marker : ` ${marker} `, admissionKey: `${marker}-identity-${index}`,
    })));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await prisma.students.count({ where: { schoolId, nationalId: marker, isDeleted: false } })).toBe(1);
  });

  it('returns the same student for concurrent retries of an admission', async () => {
    const wallet = { ensureWalletForStudent: jest.fn() } as unknown as WalletService;
    const counters = { incrementCounters: jest.fn() } as unknown as CountersService;
    const service = new StudentAdmissionService(prisma as unknown as PrismaService, wallet, counters);
    const dto = { fullName: 'Retry fixture', admissionKey: `${marker}-retry` };
    const [first, second] = await Promise.all([service.create(schoolId, dto), service.create(schoolId, dto)]);
    expect(first.student.id).toBe(second.student.id);
    expect([first.idempotent, second.idempotent].sort()).toEqual([false, true]);
    expect(await prisma.students.count({ where: { admissionKey: dto.admissionKey } })).toBe(1);
  });
});
