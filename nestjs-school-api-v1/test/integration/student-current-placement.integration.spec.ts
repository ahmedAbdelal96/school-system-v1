import { PrismaClient } from '@prisma/client';
import { AcademicContextService } from '../../src/modules/academics/academic-years/services/academic-context.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { StudentCurrentPlacementService } from '../../src/modules/people/students/services/student-current-placement.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const enabled =
  process.env.RUN_DB_INTEGRATION === 'true' &&
  process.env.RUN_STUDENT_PROJECTION_INTEGRATION === 'true';
const describeIntegration = enabled ? describe : describe.skip;

class MemoryCache {
  private readonly values = new Map<string, unknown>();

  get<T>(key: string): Promise<T | undefined> {
    return Promise.resolve(this.values.get(key) as T | undefined);
  }

  set<T>(key: string, value: T): Promise<void> {
    this.values.set(key, value);
    return Promise.resolve();
  }

  del(key: string): Promise<void> {
    this.values.delete(key);
    return Promise.resolve();
  }
}

describeIntegration('Student current placement PostgreSQL integration', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient();
  });

  afterAll(async () => {
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('reads the active operational enrollment across a year transition without auto-promoting projection fields', async () => {
    const school = await prisma.schools.create({ data: { name: `Placement Read ${Date.now()}` } });
    await prisma.schoolSettings.create({ data: { schoolId: school.id, timezone: 'UTC' } });

    const [oldGrade, newGrade] = await Promise.all([
      prisma.gradeLevels.create({
        data: {
          schoolId: school.id,
          name: 'Old Grade',
          code: `OLD-${Date.now()}`,
          displayOrder: 1,
        },
      }),
      prisma.gradeLevels.create({
        data: {
          schoolId: school.id,
          name: 'New Grade',
          code: `NEW-${Date.now()}`,
          displayOrder: 2,
        },
      }),
    ]);
    const [oldClass, newClass] = await Promise.all([
      prisma.classes.create({
        data: { schoolId: school.id, gradeLevelId: oldGrade.id, name: 'Old Class' },
      }),
      prisma.classes.create({
        data: { schoolId: school.id, gradeLevelId: newGrade.id, name: 'New Class' },
      }),
    ]);
    const oldYear = await prisma.academicYears.create({
      data: {
        schoolId: school.id,
        name: '2030-2031',
        startDate: new Date('2030-09-01'),
        endDate: new Date('2031-06-30'),
        status: 'active',
      },
    });
    const newYear = await prisma.academicYears.create({
      data: {
        schoolId: school.id,
        name: '2031-2032',
        startDate: new Date('2031-07-01'),
        endDate: new Date('2032-06-30'),
        status: 'draft',
      },
    });
    const user = await prisma.users.create({
      data: { schoolId: school.id, fullName: 'Placement Fixture', passwordHash: 'not-used' },
    });
    const student = await prisma.students.create({
      data: {
        schoolId: school.id,
        userId: user.id,
        status: 'Active',
        gradeLevelId: oldGrade.id,
        classId: oldClass.id,
      },
    });
    await prisma.studentAcademicYears.createMany({
      data: [
        {
          schoolId: school.id,
          studentId: student.id,
          academicYearId: oldYear.id,
          gradeLevelId: oldGrade.id,
          classId: oldClass.id,
          status: 'Active',
          placementStatus: 'assigned',
        },
        {
          schoolId: school.id,
          studentId: student.id,
          academicYearId: newYear.id,
          gradeLevelId: newGrade.id,
          classId: newClass.id,
          status: 'Active',
          placementStatus: 'assigned',
        },
      ],
    });

    const cache = new MemoryCache();
    const context = new AcademicContextService(prisma as unknown as PrismaService, cache as never);
    const resolver = new StudentCurrentPlacementService(
      prisma as unknown as PrismaService,
      context,
    );

    const beforeTransition = await resolver.getForStudent(
      student.id,
      school.id,
      new Date('2031-06-30T12:00:00.000Z'),
    );
    expect(beforeTransition?.classId).toBe(oldClass.id);
    expect(beforeTransition?.gradeLevelId).toBe(oldGrade.id);

    await prisma.academicYears.update({
      where: { id: oldYear.id },
      data: { status: 'closed' },
    });
    await prisma.academicYears.update({
      where: { id: newYear.id },
      data: { status: 'active' },
    });
    await context.invalidate(school.id);

    const afterTransition = await resolver.getForStudent(
      student.id,
      school.id,
      new Date('2031-07-01T12:00:00.000Z'),
    );
    expect(afterTransition?.classId).toBe(newClass.id);
    expect(afterTransition?.gradeLevelId).toBe(newGrade.id);

    const storedStudent = await prisma.students.findUnique({ where: { id: student.id } });
    expect(storedStudent?.classId).toBe(oldClass.id);
    expect(storedStudent?.gradeLevelId).toBe(oldGrade.id);
  });
});
