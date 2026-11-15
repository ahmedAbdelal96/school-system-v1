import { PrismaClient } from '@prisma/client';
import { StudentPlacementService } from '../../src/modules/people/students/placement/student-placement.service';

const runIntegration = process.env.RUN_PLACEMENT_CONCURRENCY_INTEGRATION === 'true';
const describeIntegration = runIntegration ? describe : describe.skip;

describeIntegration('Student placement PostgreSQL concurrency proof', () => {
  let setupClient: PrismaClient;
  let clientA: PrismaClient;
  let clientB: PrismaClient;
  let schoolId: string;
  let academicYearId: string;
  let gradeLevelId: string;
  let classId: string;
  let studentIds: string[] = [];

  const placementDate = '2026-09-10';
  const noOpStudentQuery = { clearCache: jest.fn(), clearAllCache: jest.fn() };
  const noOpClassQuery = { clearCache: jest.fn() };
  const noOpAudit = { createAuditLog: jest.fn() };

  const newClient = () =>
    new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
      log: ['error'],
    });

  const serviceFor = (client: PrismaClient) =>
    new StudentPlacementService(
      client as any,
      noOpStudentQuery as any,
      noOpClassQuery as any,
      noOpAudit as any,
    );

  const createStudents = async (count: number) => {
    const ids: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const user = await setupClient.users.create({
        data: {
          schoolId,
          fullName: `Placement Race Student ${index}-${Date.now()}`,
          passwordHash: 'integration-only',
          backupCodes: [],
        },
      });
      const student = await setupClient.students.create({
        data: {
          schoolId,
          userId: user.id,
          admissionStatus: 'enrolled',
          gradeLevelId,
        },
      });
      await setupClient.studentAcademicYears.create({
        data: {
          studentId: student.id,
          schoolId,
          academicYearId,
          gradeLevelId,
          placementStatus: 'pending',
        },
      });
      ids.push(student.id);
    }
    studentIds.push(...ids);
    return ids;
  };

  const placementInput = (studentId: string, targetClassId = classId) => ({
    academicYearId,
    gradeLevelId,
    studentId,
    classId: targetClassId,
    effectiveDate: placementDate,
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const url = process.env.DATABASE_URL || '';
    const parsed = new URL(url);
    if (
      parsed.hostname !== 'localhost' ||
      parsed.port !== '5432' ||
      parsed.pathname !== '/smart_school_system_test'
    ) {
      throw new Error(
        'Placement concurrency proof requires the dedicated localhost smart_school_system_test database',
      );
    }

    setupClient = newClient();
    clientA = newClient();
    clientB = newClient();
    await Promise.all([setupClient.$connect(), clientA.$connect(), clientB.$connect()]);

    const school = await setupClient.schools.create({
      data: { name: `Placement Race ${Date.now()}` },
    });
    schoolId = school.id;
    const year = await setupClient.academicYears.create({
      data: {
        schoolId,
        name: 'Placement Race Year',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
      },
    });
    academicYearId = year.id;
    const grade = await setupClient.gradeLevels.create({
      data: { schoolId, name: 'Placement Race Grade', code: `PR-${Date.now()}` },
    });
    gradeLevelId = grade.id;
    const classRow = await setupClient.classes.create({
      data: { schoolId, name: 'Placement Race Class', gradeLevelId, maxStudents: 1 },
    });
    classId = classRow.id;
  });

  afterEach(async () => {
    await setupClient.studentPlacementHistory.deleteMany({ where: { schoolId } });
    await setupClient.studentAcademicYears.deleteMany({ where: { schoolId } });
    await setupClient.students.deleteMany({ where: { schoolId } });
    await setupClient.users.deleteMany({ where: { schoolId } });
    studentIds = [];
    await setupClient.classes.update({ where: { id: classId }, data: { maxStudents: 1 } });
  });

  afterAll(async () => {
    if (schoolId) await setupClient.schools.delete({ where: { id: schoolId } });
    await Promise.all([setupClient.$disconnect(), clientA.$disconnect(), clientB.$disconnect()]);
  });

  it('allows exactly one winner in a last-seat race and leaves consistent state', async () => {
    const [studentA, studentB] = await createStudents(2);
    const serviceA = serviceFor(clientA);
    const serviceB = serviceFor(clientB);

    const results = await Promise.allSettled([
      serviceA.assign(schoolId, placementInput(studentA)),
      serviceB.assign(schoolId, placementInput(studentB)),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const rejected = results.find(
      (result) => result.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(String(rejected.reason?.message)).toContain('at capacity');

    const occupancy = await setupClient.studentAcademicYears.count({
      where: { schoolId, academicYearId, classId, placementStatus: 'assigned' },
    });
    expect(occupancy).toBe(1);

    const enrollments = await setupClient.studentAcademicYears.findMany({
      where: { schoolId, academicYearId },
      orderBy: { studentId: 'asc' },
    });
    const students = await setupClient.students.findMany({
      where: { schoolId },
      orderBy: { id: 'asc' },
    });
    const history = await setupClient.studentPlacementHistory.findMany({ where: { schoolId } });
    expect(enrollments.filter((row) => row.placementStatus === 'assigned')).toHaveLength(1);
    expect(
      students.filter((row) => row.classId === classId && row.gradeLevelId === gradeLevelId),
    ).toHaveLength(1);
    expect(history).toHaveLength(1);
  });

  it('serializes overlapping bulk assignments without partial writes or overbooking', async () => {
    const [studentA, studentB] = await createStudents(2);
    const serviceA = serviceFor(clientA);
    const serviceB = serviceFor(clientB);
    const bulk = (studentId: string) =>
      serviceA.bulkAssign(schoolId, {
        academicYearId,
        gradeLevelId,
        classId,
        studentIds: [studentId],
        effectiveDate: placementDate,
      });

    const results = await Promise.allSettled([
      bulk(studentA),
      serviceB.bulkAssign(schoolId, {
        academicYearId,
        gradeLevelId,
        classId,
        studentIds: [studentB],
        effectiveDate: placementDate,
      }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const occupancy = await setupClient.studentAcademicYears.count({
      where: { schoolId, academicYearId, classId, placementStatus: 'assigned' },
    });
    const assignedHistory = await setupClient.studentPlacementHistory.count({
      where: { schoolId, academicYearId, action: 'assign' },
    });
    expect(occupancy).toBe(1);
    expect(assignedHistory).toBe(1);

    const rows = await setupClient.studentAcademicYears.findMany({
      where: { schoolId, academicYearId },
      select: { studentId: true, classId: true, placementStatus: true },
    });
    expect(
      rows.filter((row) => row.classId === classId && row.placementStatus === 'assigned'),
    ).toHaveLength(1);
  });
});
