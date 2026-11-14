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

describeDbIntegration('User identity authorization', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let schoolId: string;
  let foreignSchoolId: string;
  let adminRoleId: string;
  let teacherRoleId: string;
  let studentRoleId: string;
  let teacherId: string;
  let targetId: string;
  let foreignTargetId: string;
  let passwordTargetId: string;
  const tokenCache = new Map<string, string>();

  const password = 'Password123!';

  async function login(email: string) {
    const cached = tokenCache.get(email);
    if (cached) return cached;
    // The global Jest setup uses a deterministic uuid mock. Remove persisted
    // refresh-token fixtures so repeated real logins remain independent.
    await prisma.refreshTokens.deleteMany();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    const token = response.body.accessToken as string;
    tokenCache.set(email, token);
    return token;
  }

  async function createUser(data: {
    email: string;
    fullName: string;
    roleId: string;
    schoolId: string;
  }) {
    const passwordHash = await bcrypt.hash(password, 10);
    return prisma.users.create({
      data: {
        ...data,
        passwordHash,
        status: 'Active',
        emailVerified: true,
      },
    });
  }

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient();
    const seed = await TestDatabaseHelper.seed();
    schoolId = seed.school.id;
    adminRoleId = seed.roles.admin.id;
    teacherRoleId = seed.roles.teacher.id;
    studentRoleId = seed.roles.student.id;

    await Promise.all(
      [
        ['VIEW_USERS', 'عرض المستخدمين'],
        ['CREATE_USERS', 'إنشاء المستخدمين'],
        ['UPDATE_USERS', 'تعديل المستخدمين'],
        ['DELETE_USERS', 'حذف المستخدمين'],
        ['MANAGE_USERS', 'إدارة صلاحيات المستخدمين'],
      ].map(([name, nameAr]) =>
        prisma.permissions.upsert({
          where: { name },
          update: {},
          create: { name, nameAr, description: `Test permission ${name}` },
        }),
      ),
    );

    const foreignSchool = await prisma.schools.create({
      data: {
        name: 'Foreign Test School',
        nameAr: 'مدرسة اختبار أخرى',
        email: 'foreign@test.com',
        phone: '0987654321',
        address: 'Foreign Test Address',
        status: 'Active',
      },
    });
    foreignSchoolId = foreignSchool.id;
    await prisma.schoolEmailDomains.createMany({
      data: [
        { schoolId, domain: 'test.local', isPrimary: true, isActive: true },
        { schoolId: foreignSchoolId, domain: 'foreign.local', isPrimary: true, isActive: true },
      ],
    });

    const admin = await createUser({
      email: 'identity-admin@test.local',
      fullName: 'Identity Admin',
      roleId: adminRoleId,
      schoolId,
    });
    const [teacher, target, foreignTarget, passwordTarget] = await Promise.all([
      createUser({
        email: 'identity-teacher@test.local',
        fullName: 'Baseline Teacher',
        roleId: teacherRoleId,
        schoolId,
      }),
      createUser({
        email: 'identity-target@test.local',
        fullName: 'Baseline Target',
        roleId: teacherRoleId,
        schoolId,
      }),
      createUser({
        email: 'identity-foreign@foreign.local',
        fullName: 'Foreign Target',
        roleId: teacherRoleId,
        schoolId: foreignSchoolId,
      }),
      createUser({
        email: 'identity-password@test.local',
        fullName: 'Password Target',
        roleId: teacherRoleId,
        schoolId,
      }),
    ]);
    teacherId = teacher.id;
    targetId = target.id;
    foreignTargetId = foreignTarget.id;
    passwordTargetId = passwordTarget.id;

    const userManagementPermissions = await prisma.permissions.findMany({
      where: {
        name: {
          in: ['VIEW_USERS', 'CREATE_USERS', 'UPDATE_USERS', 'DELETE_USERS', 'MANAGE_USERS'],
        },
      },
      select: { id: true, name: true },
    });
    await prisma.userPermissions.createMany({
      data: userManagementPermissions.map((permission) => ({
        userId: admin.id,
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
    });
    const deletePermission = userManagementPermissions.find(
      (permission) => permission.name === 'DELETE_USERS',
    );
    await prisma.userPermissions.create({
      data: {
        userId: admin.id,
        permissionId: deletePermission!.id,
        granted: false,
        isRoleDefault: false,
      },
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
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

  it('rejects mass assignment and leaves privileged identity fields unchanged', async () => {
    const teacherToken = await login('identity-teacher@test.local');

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${targetId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        fullName: 'Escalated Target',
        roleId: adminRoleId,
        schoolId,
        status: 'Inactive',
        password: 'AttackerPassword123!',
      })
      .expect(400);

    const target = await prisma.users.findUnique({ where: { id: targetId } });
    expect(target).toMatchObject({
      fullName: 'Baseline Target',
      roleId: teacherRoleId,
      schoolId,
      status: 'Active',
    });
  });

  it('allows self profile edits but denies ordinary users another account', async () => {
    const teacherToken = await login('identity-teacher@test.local');

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${teacherId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ fullName: 'Updated Teacher' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${targetId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ fullName: 'Unauthorized Target Update' })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/users/${foreignTargetId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);
  });

  it('enforces same-school lower-authority management and preserves tenant isolation', async () => {
    const adminToken = await login('identity-admin@test.local');

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${targetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Managed Target' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${foreignTargetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Cross School Mutation' })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .query({ schoolId: foreignSchoolId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
  });

  it('invalidates a target token after an authorized role change', async () => {
    const adminToken = await login('identity-admin@test.local');
    const targetToken = await login('identity-target@test.local');

    await request(app.getHttpServer())
      .post(`/api/v1/users/${targetId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleId: studentRoleId })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${targetToken}`)
      .expect(401);

    const target = await prisma.users.findUnique({ where: { id: targetId } });
    expect(target?.roleId).toBe(studentRoleId);
  });

  it('invalidates a target token after an authorized password reset', async () => {
    const adminToken = await login('identity-admin@test.local');
    const targetToken = await login('identity-password@test.local');

    await request(app.getHttpServer())
      .post(`/api/v1/users/${passwordTargetId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ newPassword: 'NewPassword123!' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${targetToken}`)
      .expect(401);
  });

  it('honors an explicit management denial even when the actor role is Admin', async () => {
    const adminToken = await login('identity-admin@test.local');
    await request(app.getHttpServer())
      .delete(`/api/v1/users/${passwordTargetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    const target = await prisma.users.findUnique({ where: { id: passwordTargetId } });
    expect(target?.isDeleted).toBe(false);
  });
});
