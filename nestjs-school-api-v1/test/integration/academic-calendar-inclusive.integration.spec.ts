import { PrismaClient } from '@prisma/client';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const enabled =
  process.env.RUN_DB_INTEGRATION === 'true' &&
  process.env.RUN_ACADEMIC_CALENDAR_INTEGRATION === 'true';
const describeIntegration = enabled ? describe : describe.skip;

describeIntegration('Academic calendar inclusive PostgreSQL constraints', () => {
  let prisma: PrismaClient;
  let schoolId: string;
  let secondSchoolId: string;
  let academicYearId: string;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient();
    const school = await prisma.schools.create({
      data: { name: `Inclusive Calendar ${Date.now()}` },
    });
    const secondSchool = await prisma.schools.create({
      data: { name: `Inclusive Calendar Other ${Date.now()}` },
    });
    schoolId = school.id;
    secondSchoolId = secondSchool.id;

    const year = await prisma.academicYears.create({
      data: {
        schoolId,
        name: 'Inclusive Year',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'draft',
      },
    });
    academicYearId = year.id;
  });

  afterAll(async () => {
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('rejects shared-endpoint and enclosing year overlaps but allows another school', async () => {
    await expect(
      prisma.academicYears.create({
        data: {
          schoolId,
          name: 'Shared End Year',
          startDate: new Date('2027-06-30'),
          endDate: new Date('2028-06-30'),
          status: 'draft',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.academicYears.create({
        data: {
          schoolId,
          name: 'Enclosing Year',
          startDate: new Date('2026-08-01'),
          endDate: new Date('2027-07-01'),
          status: 'draft',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.academicYears.create({
        data: {
          schoolId: secondSchoolId,
          name: 'Other School Same Dates',
          startDate: new Date('2026-09-01'),
          endDate: new Date('2027-06-30'),
          status: 'draft',
        },
      }),
    ).resolves.toMatchObject({ schoolId: secondSchoolId });
  });

  it('rejects shared-endpoint and contained term overlaps but allows next-day adjacency', async () => {
    await prisma.academicTerms.create({
      data: {
        schoolId,
        academicYearId,
        name: 'Term One',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2026-12-15'),
        status: 'draft',
      },
    });

    await expect(
      prisma.academicTerms.create({
        data: {
          schoolId,
          academicYearId,
          name: 'Shared End Term',
          startDate: new Date('2026-12-15'),
          endDate: new Date('2027-01-15'),
          status: 'draft',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.academicTerms.create({
        data: {
          schoolId,
          academicYearId,
          name: 'Term Two',
          startDate: new Date('2026-12-16'),
          endDate: new Date('2027-06-30'),
          status: 'draft',
        },
      }),
    ).resolves.toMatchObject({ academicYearId });

    await expect(
      prisma.academicTerms.create({
        data: {
          schoolId,
          academicYearId,
          name: 'Contained Term',
          startDate: new Date('2026-10-01'),
          endDate: new Date('2026-11-01'),
          status: 'draft',
        },
      }),
    ).rejects.toThrow();
  });
});
