import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const runDbIntegration = process.env.RUN_DB_INTEGRATION === 'true';
const describeDbIntegration = runDbIntegration ? describe : describe.skip;

jest.setTimeout(120000);

describeDbIntegration('Students real authentication and tenant HTTP contract', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let schoolId: string;
  let foreignSchoolId: string;
  let studentId: string;
  let foreignStudentId: string;
  let adminEmail: string;
  let teacherEmail: string;
  const password = 'StudentSecurity123!';

  async function login(email: string) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', `10.20.0.${email === adminEmail ? 1 : 2}`)
      .send({ email, password, ipAddress: '10.20.0.1' })
      .expect(200);
    return response.body.accessToken as string;
  }

  async function createPermission(name: string) {
    return prisma.permissions.upsert({
      where: { name },
      update: {},
      create: { name, nameAr: name, description: `Integration permission ${name}` },
    });
  }

  async function grant(userId: string, permissionId: string) {
    await prisma.userPermissions.create({
      data: { userId, permissionId, granted: true, isRoleDefault: true },
    });
  }

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient();

    const seed = await TestDatabaseHelper.seed();
    schoolId = seed.school.id;
    const adminRoleId = seed.roles.admin.id;
    const teacherRoleId = seed.roles.teacher.id;

    const foreignSchool = await prisma.schools.create({
      data: { name: 'Foreign Student Test School', status: 'Active' },
    });
    foreignSchoolId = foreignSchool.id;

    const [view, update, remove] = await Promise.all([
      createPermission('VIEW_STUDENTS'),
      createPermission('UPDATE_STUDENTS'),
      createPermission('DELETE_STUDENTS'),
    ]);

    adminEmail = `student-admin-${Date.now()}@test.local`;
    teacherEmail = `student-teacher-${Date.now()}@test.local`;
    const passwordHash = await bcrypt.hash(password, 10);
    const [admin, teacher] = await Promise.all([
      prisma.users.create({
        data: {
          email: adminEmail,
          fullName: 'Student Security Admin',
          passwordHash,
          roleId: adminRoleId,
          schoolId,
          emailVerified: true,
        },
      }),
      prisma.users.create({
        data: {
          email: teacherEmail,
          fullName: 'Student Security Teacher',
          passwordHash,
          roleId: teacherRoleId,
          schoolId,
          emailVerified: true,
        },
      }),
    ]);
    await Promise.all([
      grant(admin.id, view.id),
      grant(admin.id, update.id),
      grant(admin.id, remove.id),
      grant(teacher.id, view.id),
    ]);

    const studentUser = await prisma.users.create({
      data: {
        email: `student-${Date.now()}@test.local`,
        fullName: 'Scoped Student',
        passwordHash,
        roleId: seed.roles.student.id,
        schoolId,
        emailVerified: true,
      },
    });
    const foreignStudentUser = await prisma.users.create({
      data: {
        email: `foreign-student-${Date.now()}@test.local`,
        fullName: 'Foreign Scoped Student',
        passwordHash,
        roleId: seed.roles.student.id,
        schoolId: foreignSchoolId,
        emailVerified: true,
      },
    });
    const student = await prisma.students.create({
      data: { schoolId, userId: studentUser.id, address: 'before' },
    });
    const foreignStudent = await prisma.students.create({
      data: { schoolId: foreignSchoolId, userId: foreignStudentUser.id, address: 'foreign-before' },
    });
    studentId = student.id;
    foreignStudentId = foreignStudent.id;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleFixture.createNestApplication();
    app.getHttpAdapter().getInstance().set('trust proxy', true);
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('uses real login and permissions for same-school read/update and rejects mass assignment', async () => {
    const viewerToken = await login(teacherEmail);
    await request(app.getHttpServer())
      .get(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ address: 'viewer-must-not-update' })
      .expect(403);

    const adminToken = await login(adminEmail);
    await request(app.getHttpServer())
      .patch(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ address: 'updated-by-admin', schoolId: foreignSchoolId })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ address: 'updated-by-admin' })
      .expect(200);

    await expect(
      prisma.students.findUnique({
        where: { id: studentId },
        select: { address: true, schoolId: true },
      }),
    ).resolves.toEqual({ address: 'updated-by-admin', schoolId });
  });

  it('rejects a foreign-school student before any mutation', async () => {
    const adminToken = await login(adminEmail);
    await request(app.getHttpServer())
      .get(`/api/v1/students/${foreignStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/v1/students/${foreignStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ address: 'must-not-cross-school' })
      .expect(404);
    await expect(
      prisma.students.findUnique({ where: { id: foreignStudentId }, select: { address: true } }),
    ).resolves.toEqual({ address: 'foreign-before' });
  });
});
