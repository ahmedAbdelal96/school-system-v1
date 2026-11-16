import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const enabled =
  process.env.RUN_ACADEMIC_LIFECYCLE_INTEGRATION === 'true' &&
  process.env.RUN_DB_INTEGRATION === 'true';
const describeIntegration = enabled ? describe : describe.skip;

describeIntegration('Academic lifecycle real HTTP integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let schoolId: string;
  let token: string;
  let seededYearId: string;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    prisma = TestDatabaseHelper.getPrismaClient() as unknown as PrismaService;
    const seed = await TestDatabaseHelper.seed();
    schoolId = seed.school.id;
    seededYearId = seed.academicYear.id;
    await prisma.users.update({
      where: { id: seed.adminUser.id },
      data: { passwordHash: await bcrypt.hash('TestPassword123!', 10), status: 'Active' },
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'TestPassword123!' })
      .expect(200);
    token = login.body.accessToken;
  });

  afterAll(async () => {
    await app?.close();
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('resolves the date-effective year and rejects an active term under a draft year', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/academic-years/${seededYearId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'closed' })
      .expect(200);

    const yearResponse = await request(app.getHttpServer())
      .post('/api/v1/academic-years')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId,
        name: '2026-2027',
        nameAr: '2026-2027',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
        status: 'active',
      })
      .expect(201);
    const currentYearId = yearResponse.body.id;

    const current = await request(app.getHttpServer())
      .get('/api/v1/academic-years/current')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(current.body.id).toBe(currentYearId);

    const draftYear = await request(app.getHttpServer())
      .post('/api/v1/academic-years')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId,
        name: '2027-2028',
        startDate: '2027-07-01',
        endDate: '2028-06-30',
        status: 'draft',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/academic-terms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId,
        academicYearId: draftYear.body.id,
        name: 'Term 1',
        startDate: '2027-07-01',
        endDate: '2027-10-31',
        status: 'active',
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/academic-terms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId,
        academicYearId: currentYearId,
        name: 'Term 1',
        startDate: '2026-09-01',
        endDate: '2026-12-31',
        status: 'active',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/academic-terms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId,
        academicYearId: currentYearId,
        name: 'Duplicate active term',
        startDate: '2027-01-01',
        endDate: '2027-03-31',
        status: 'active',
      })
      .expect(409);
  });

  it('rejects a cross-school write before persistence', async () => {
    const otherSchool = await prisma.schools.create({
      data: { name: 'Other Integration School', status: 'Active' },
    });
    await request(app.getHttpServer())
      .post('/api/v1/academic-years')
      .set('Authorization', `Bearer ${token}`)
      .send({
        schoolId: otherSchool.id,
        name: 'Other year',
        startDate: '2030-09-01',
        endDate: '2031-06-30',
        status: 'draft',
      })
      .expect(403);
  });
});
