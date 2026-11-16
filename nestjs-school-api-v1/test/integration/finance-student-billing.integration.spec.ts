import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const enabled =
  process.env.RUN_DB_INTEGRATION === 'true' &&
  process.env.RUN_FINANCE_BILLING_INTEGRATION === 'true';
const describeIntegration = enabled ? describe : describe.skip;

jest.setTimeout(120_000);

describeIntegration('Student billing academic-year HTTP integration', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let schoolId: string;
  let foreignStudentId: string;
  let billingStudentId: string;
  let billingYearId: string;
  let adminEmail: string;
  let adminToken: string;
  const password = 'BillingIntegration123!';

  async function login(): Promise<string> {
    if (adminToken) return adminToken;
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password })
      .expect(200);
    adminToken = response.body.accessToken as string;
    return adminToken;
  }

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient();
    const seed = await TestDatabaseHelper.seed();
    schoolId = seed.school.id;

    await prisma.schoolSettings.create({ data: { schoolId, currency: 'SAR' } });

    const [oldGrade, currentGrade] = await Promise.all([
      prisma.gradeLevels.create({
        data: { schoolId, name: 'Billing Grade 5', code: `BILL-5-${Date.now()}` },
      }),
      prisma.gradeLevels.create({
        data: { schoolId, name: 'Billing Grade 6', code: `BILL-6-${Date.now()}` },
      }),
    ]);
    const [oldClass, currentClass] = await Promise.all([
      prisma.classes.create({
        data: { schoolId, name: `Billing 5-A-${Date.now()}`, gradeLevelId: oldGrade.id },
      }),
      prisma.classes.create({
        data: { schoolId, name: `Billing 6-A-${Date.now()}`, gradeLevelId: currentGrade.id },
      }),
    ]);
    const billingYear = await prisma.academicYears.create({
      data: {
        schoolId,
        name: `Billing Historical ${Date.now()}`,
        startDate: new Date('2022-09-01'),
        endDate: new Date('2023-06-30'),
        status: 'closed',
      },
    });
    billingYearId = billingYear.id;

    const passwordHash = await bcrypt.hash(password, 10);
    adminEmail = `billing-admin-${Date.now()}@test.local`;
    const admin = await prisma.users.create({
      data: {
        email: adminEmail,
        fullName: 'Billing Integration Admin',
        passwordHash,
        roleId: seed.roles.admin.id,
        schoolId,
        emailVerified: true,
      },
    });

    const studentUser = await prisma.users.create({
      data: {
        email: `billing-student-${Date.now()}@test.local`,
        fullName: 'Historical Billing Student',
        passwordHash,
        roleId: seed.roles.student.id,
        schoolId,
      },
    });
    const billingStudent = await prisma.students.create({
      data: {
        schoolId,
        userId: studentUser.id,
        status: 'Active',
        // Deliberately stale/current projection; billing must ignore these fields.
        gradeLevelId: currentGrade.id,
        classId: currentClass.id,
      },
    });
    billingStudentId = billingStudent.id;
    await prisma.studentAcademicYears.create({
      data: {
        schoolId,
        studentId: billingStudent.id,
        academicYearId: billingYear.id,
        gradeLevelId: oldGrade.id,
        classId: oldClass.id,
        status: 'Active',
        placementStatus: 'assigned',
      },
    });

    const foreignSchool = await prisma.schools.create({
      data: { name: `Foreign Billing School ${Date.now()}`, status: 'Active' },
    });
    const foreignUser = await prisma.users.create({
      data: {
        email: `foreign-billing-${Date.now()}@test.local`,
        fullName: 'Foreign Billing Student',
        passwordHash,
        roleId: seed.roles.student.id,
        schoolId: foreignSchool.id,
      },
    });
    const foreignStudent = await prisma.students.create({
      data: { schoolId: foreignSchool.id, userId: foreignUser.id, status: 'Active' },
    });
    foreignStudentId = foreignStudent.id;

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
    expect(admin.id).toBeTruthy();
  });

  afterAll(async () => {
    await app?.close();
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('generates against the selected-year placement, previews the same gross amount, and prevents duplicates', async () => {
    const token = await login();
    const structureResponse = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/structures')
      .set('Authorization', `Bearer ${token}`)
      .send({
        academicYearId: billingYearId,
        gradeLevelId: (
          await prisma.studentAcademicYears.findUniqueOrThrow({
            where: {
              studentId_academicYearId: {
                studentId: billingStudentId,
                academicYearId: billingYearId,
              },
            },
            select: { gradeLevelId: true },
          })
        ).gradeLevelId,
        scope: 'Grade',
        feeType: 'Tuition',
        title: 'Historical Tuition',
        amount: 125.5,
        installments: 1,
      })
      .expect(201);
    const structureId = structureResponse.body.id as string;

    const payload = {
      structureId,
      studentIds: [billingStudentId],
      issueDate: '2022-09-01',
      dueDate: '2023-06-30',
      applySiblingDiscounts: false,
      idempotencyKey: `billing-generation-${Date.now()}`,
    };
    const first = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    if (first.status !== 201) {
      throw new Error(`Invoice generation failed: ${first.status} ${JSON.stringify(first.body)}`);
    }
    expect(first.body.generated).toBe(1);

    const invoice = await prisma.feeInvoices.findFirstOrThrow({
      where: { schoolId, studentId: billingStudentId, structureId },
    });
    expect(invoice.academicYearId).toBe(billingYearId);
    expect(invoice.totalAmount.toString()).toBe('125.5');

    const retry = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, idempotencyKey: `retry-${Date.now()}` })
      .expect(201);
    expect(retry.body.generated).toBe(0);
    expect(retry.body.existing).toBe(1);
    await expect(
      prisma.feeInvoices.count({ where: { schoolId, studentId: billingStudentId, structureId } }),
    ).resolves.toBe(1);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/sibling-policy/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({ structureId })
      .expect(201);
    expect(preview.body.totalGrossAmount).toBe(125.5);
    expect(preview.body.students).toHaveLength(1);

    const existingStudent = await prisma.students.findUniqueOrThrow({
      where: { id: billingStudentId },
      select: { userId: true, gradeLevelId: true, classId: true },
    });
    const existingUser = await prisma.users.findUniqueOrThrow({
      where: { id: existingStudent.userId },
      select: { roleId: true },
    });
    const historicalPlacement = await prisma.studentAcademicYears.findUniqueOrThrow({
      where: {
        studentId_academicYearId: {
          studentId: billingStudentId,
          academicYearId: billingYearId,
        },
      },
      select: { gradeLevelId: true, classId: true },
    });
    const concurrentUser = await prisma.users.create({
      data: {
        email: `billing-concurrent-${Date.now()}@test.local`,
        fullName: 'Concurrent Billing Student',
        passwordHash: await bcrypt.hash(password, 10),
        roleId: existingUser.roleId,
        schoolId,
      },
    });
    const concurrentStudent = await prisma.students.create({
      data: {
        schoolId,
        userId: concurrentUser.id,
        status: 'Active',
        gradeLevelId: existingStudent.gradeLevelId,
        classId: existingStudent.classId,
      },
    });
    await prisma.studentAcademicYears.create({
      data: {
        schoolId,
        studentId: concurrentStudent.id,
        academicYearId: billingYearId,
        gradeLevelId: historicalPlacement.gradeLevelId,
        classId: historicalPlacement.classId,
        status: 'Active',
        placementStatus: 'assigned',
      },
    });

    const concurrentPayload = {
      structureId,
      studentIds: [concurrentStudent.id],
      issueDate: '2022-09-01',
      dueDate: '2023-06-30',
      applySiblingDiscounts: false,
    };
    const concurrentResponses = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post('/api/v1/fees-finance/invoices/generate')
          .set('Authorization', `Bearer ${token}`)
          .send(concurrentPayload),
      ),
    );
    expect(concurrentResponses.map((response) => response.status).sort()).toEqual([201, 201]);
    expect(
      concurrentResponses.reduce(
        (total, response) => total + Number(response.body.generated ?? 0),
        0,
      ),
    ).toBe(1);
    expect(
      concurrentResponses.reduce(
        (total, response) => total + Number(response.body.existing ?? 0),
        0,
      ),
    ).toBe(1);
    await expect(
      prisma.feeInvoices.count({
        where: { schoolId, studentId: concurrentStudent.id, structureId },
      }),
    ).resolves.toBe(1);
  });

  it('rejects foreign students and invalid scope references through the real HTTP path', async () => {
    const token = await login();
    const structure = await prisma.feeStructures.findFirstOrThrow({ where: { schoolId } });

    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        structureId: structure.id,
        studentIds: [foreignStudentId],
        issueDate: '2022-09-01',
        dueDate: '2023-06-30',
        applySiblingDiscounts: false,
      })
      .expect(400);

    const foreignGrade = await prisma.gradeLevels.create({
      data: {
        schoolId: (await prisma.schools.findFirstOrThrow({ where: { id: { not: schoolId } } })).id,
        name: `Foreign Grade ${Date.now()}`,
        code: `FOR-${String(Date.now()).slice(-12)}`,
      },
    });
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/structures')
      .set('Authorization', `Bearer ${token}`)
      .send({
        academicYearId: billingYearId,
        gradeLevelId: foreignGrade.id,
        scope: 'Grade',
        feeType: 'Tuition',
        title: 'Invalid Foreign Structure',
        amount: 100,
      })
      .expect(400);
  });
});
