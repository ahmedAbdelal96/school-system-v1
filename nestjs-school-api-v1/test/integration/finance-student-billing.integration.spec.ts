import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethod, PrismaClient, StudentStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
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
  let billingGradeId: string;
  let billingClassId: string;
  let studentRoleId: string;
  let passwordHash: string;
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

    passwordHash = await bcrypt.hash(password, 10);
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
    studentRoleId = seed.roles.student.id;
    billingGradeId = oldGrade.id;
    billingClassId = oldClass.id;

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

  async function createHistoricalBillingStudent(
    label: string,
    studentStatus: StudentStatus = StudentStatus.Active,
    enrollmentStatus: StudentStatus = studentStatus,
    academicYearId = billingYearId,
  ) {
    const user = await prisma.users.create({
      data: {
        email: `billing-${label}-${randomUUID()}@test.local`,
        fullName: `Billing ${label}`,
        passwordHash,
        roleId: studentRoleId,
        schoolId,
      },
    });
    const student = await prisma.students.create({
      data: {
        schoolId,
        userId: user.id,
        status: studentStatus,
        gradeLevelId: billingGradeId,
        classId: billingClassId,
      },
    });
    await prisma.studentAcademicYears.create({
      data: {
        schoolId,
        studentId: student.id,
        academicYearId,
        gradeLevelId: billingGradeId,
        classId: billingClassId,
        status: enrollmentStatus,
        placementStatus: 'assigned',
      },
    });
    return student.id;
  }

  async function generate(studentIds: string[], structureId: string, idempotencyKey?: string) {
    return request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${await login()}`)
      .send({
        structureId,
        studentIds,
        issueDate: '2022-09-01',
        dueDate: '2023-06-30',
        applySiblingDiscounts: false,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      });
  }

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

  it('reconciles identical, overlapping, reversed, disjoint, retry, and incompatible concurrent batches', async () => {
    const structure = await prisma.feeStructures.findFirstOrThrow({
      where: { schoolId, academicYearId: billingYearId },
    });
    const [studentA, studentB, studentC, studentD, studentE, studentF, studentG, studentH] =
      await Promise.all(
        ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((label) =>
          createHistoricalBillingStudent(`concurrency-${label}`),
        ),
      );

    const identical = await Promise.all([
      generate([studentA, studentB], structure.id, `identical-a-${randomUUID()}`),
      generate([studentA, studentB], structure.id, `identical-b-${randomUUID()}`),
    ]);
    expect(identical.map((response) => response.status).sort()).toEqual([201, 201]);
    for (const response of identical) {
      expect(Number(response.body.generated) + Number(response.body.existing)).toBe(2);
    }

    const partial = await Promise.all([
      generate([studentC], structure.id, `partial-a-${randomUUID()}`),
      generate([studentC, studentD], structure.id, `partial-b-${randomUUID()}`),
    ]);
    expect(partial.map((response) => response.status).sort()).toEqual([201, 201]);
    expect(Number(partial[0].body.generated) + Number(partial[0].body.existing)).toBe(1);
    expect(Number(partial[1].body.generated) + Number(partial[1].body.existing)).toBe(2);

    const reversed = await Promise.all([
      generate([studentE, studentF], structure.id, `reversed-a-${randomUUID()}`),
      generate([studentF, studentG], structure.id, `reversed-b-${randomUUID()}`),
    ]);
    expect(reversed.map((response) => response.status).sort()).toEqual([201, 201]);
    expect(Number(reversed[0].body.generated) + Number(reversed[0].body.existing)).toBe(2);
    expect(Number(reversed[1].body.generated) + Number(reversed[1].body.existing)).toBe(2);

    const disjoint = await Promise.all([
      generate([studentH], structure.id, `disjoint-a-${randomUUID()}`),
      generate(
        [await createHistoricalBillingStudent('concurrency-I')],
        structure.id,
        `disjoint-b-${randomUUID()}`,
      ),
    ]);
    expect(disjoint.map((response) => response.status).sort()).toEqual([201, 201]);
    expect(Number(disjoint[0].body.generated) + Number(disjoint[0].body.existing)).toBe(1);
    expect(Number(disjoint[1].body.generated) + Number(disjoint[1].body.existing)).toBe(1);

    const completedRetry = await generate(
      [studentA, studentB],
      structure.id,
      `completed-retry-${randomUUID()}`,
    );
    expect(completedRetry.status).toBe(201);
    expect(completedRetry.body.generated).toBe(0);
    expect(completedRetry.body.existing).toBe(2);

    const generatedStudent = await createHistoricalBillingStudent('incompatible');
    const incompatibleFirst = await generate(
      [generatedStudent],
      structure.id,
      `incompatible-first-${randomUUID()}`,
    );
    expect(incompatibleFirst.status).toBe(201);
    await prisma.feeStructures.update({
      where: { id: structure.id },
      data: { amount: 200 },
    });
    const incompatibleRetry = await generate(
      [generatedStudent],
      structure.id,
      `incompatible-retry-${randomUUID()}`,
    );
    expect(incompatibleRetry.status).toBe(409);
    await prisma.feeStructures.update({
      where: { id: structure.id },
      data: { amount: 125.5 },
    });

    const allStudentIds = [
      studentA,
      studentB,
      studentC,
      studentD,
      studentE,
      studentF,
      studentG,
      studentH,
      ...(
        await prisma.students.findMany({
          where: { schoolId, id: { notIn: [billingStudentId, foreignStudentId] } },
          select: { id: true },
        })
      ).map((student) => student.id),
    ];
    const invoiceRows = await prisma.feeInvoices.findMany({
      where: { schoolId, structureId: structure.id, studentId: { in: allStudentIds } },
      select: { studentId: true, totalAmount: true, academicYearId: true },
    });
    const invoiceCounts = new Map<string, number>();
    for (const row of invoiceRows) {
      invoiceCounts.set(row.studentId, (invoiceCounts.get(row.studentId) || 0) + 1);
      expect(row.totalAmount.toString()).toBe('125.5');
      expect(row.academicYearId).toBe(billingYearId);
    }
    for (const studentId of [
      studentA,
      studentB,
      studentC,
      studentD,
      studentE,
      studentF,
      studentG,
      studentH,
    ]) {
      expect(invoiceCounts.get(studentId)).toBe(1);
    }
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

  it('keeps preview and generation aligned across operational statuses and sibling eligibility', async () => {
    const structure = await prisma.feeStructures.findFirstOrThrow({
      where: { schoolId, academicYearId: billingYearId },
    });
    const active = await createHistoricalBillingStudent('eligibility-active');
    const inactive = await createHistoricalBillingStudent(
      'eligibility-inactive',
      StudentStatus.Inactive,
      StudentStatus.Active,
    );
    const suspended = await createHistoricalBillingStudent(
      'eligibility-suspended',
      StudentStatus.Suspended,
      StudentStatus.Active,
    );
    const activeWithInactiveEnrollment = await createHistoricalBillingStudent(
      'eligibility-active-inactive-enrollment',
      StudentStatus.Active,
      StudentStatus.Inactive,
    );
    const activeWithSuspendedEnrollment = await createHistoricalBillingStudent(
      'eligibility-active-suspended-enrollment',
      StudentStatus.Active,
      StudentStatus.Suspended,
    );
    const selectedStudentIds = [
      active,
      inactive,
      suspended,
      activeWithInactiveEnrollment,
      activeWithSuspendedEnrollment,
    ];

    const preview = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/sibling-policy/preview')
      .set('Authorization', `Bearer ${await login()}`)
      .send({ structureId: structure.id, studentIds: selectedStudentIds })
      .expect(201);
    expect(preview.body.totalStudents).toBe(selectedStudentIds.length);
    expect(
      new Set(preview.body.students.map((student: { studentId: string }) => student.studentId)),
    ).toEqual(new Set(selectedStudentIds));

    const generated = await generate(
      selectedStudentIds,
      structure.id,
      `eligibility-${randomUUID()}`,
    );
    expect(generated.status).toBe(201);
    expect(Number(generated.body.generated) + Number(generated.body.existing)).toBe(
      selectedStudentIds.length,
    );
    const generatedRows = await prisma.feeInvoices.findMany({
      where: { schoolId, structureId: structure.id, studentId: { in: selectedStudentIds } },
      select: { studentId: true },
    });
    expect(new Set(generatedRows.map((row) => row.studentId))).toEqual(new Set(selectedStudentIds));

    const otherAcademicYear = await prisma.academicYears.create({
      data: {
        schoolId,
        name: `Other-${randomUUID().slice(0, 8)}`,
        startDate: new Date('2030-09-01'),
        endDate: new Date('2031-06-30'),
        status: 'closed',
      },
    });
    const otherYearStudent = await createHistoricalBillingStudent(
      'eligibility-other-year',
      StudentStatus.Active,
      StudentStatus.Active,
      otherAcademicYear.id,
    );
    const otherYearGeneration = await generate(
      [otherYearStudent],
      structure.id,
      `other-year-${randomUUID()}`,
    );
    expect(otherYearGeneration.status).toBe(400);

    const parentUser = await prisma.users.create({
      data: {
        email: `billing-parent-${randomUUID()}@test.local`,
        fullName: 'Billing Eligibility Parent',
        passwordHash,
        roleId: studentRoleId,
        schoolId,
      },
    });
    const siblingPrimary = await createHistoricalBillingStudent('eligibility-sibling-primary');
    const siblingActive = await createHistoricalBillingStudent('eligibility-sibling-active');
    const siblingInactive = await createHistoricalBillingStudent(
      'eligibility-sibling-inactive',
      StudentStatus.Inactive,
      StudentStatus.Active,
    );
    await prisma.parentStudents.createMany({
      data: [siblingPrimary, siblingActive, siblingInactive].map((studentId, index) => ({
        parentId: parentUser.id,
        studentId,
        schoolId,
        relationship: 'Parent',
        isPrimary: index === 0,
      })),
    });

    const siblingPreview = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/sibling-policy/preview')
      .set('Authorization', `Bearer ${await login()}`)
      .send({
        structureId: structure.id,
        studentIds: [siblingPrimary, siblingActive, siblingInactive],
      })
      .expect(201);
    expect(siblingPreview.body.totalStudents).toBe(3);
    expect(siblingPreview.body.totalDiscountAmount).toBe(12.55);

    const siblingGeneration = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${await login()}`)
      .send({
        structureId: structure.id,
        studentIds: [siblingPrimary, siblingActive, siblingInactive],
        issueDate: '2022-09-01',
        dueDate: '2023-06-30',
        applySiblingDiscounts: true,
        idempotencyKey: `sibling-eligibility-${randomUUID()}`,
      })
      .expect(201);
    expect(Number(siblingGeneration.body.generated) + Number(siblingGeneration.body.existing)).toBe(
      3,
    );
    const siblingAdjustments = await prisma.feeAdjustments.findMany({
      where: {
        schoolId,
        studentId: { in: [active, siblingActive, siblingInactive] },
        reason: { startsWith: 'SIBLING_DISCOUNT' },
      },
      select: { studentId: true, amount: true },
    });
    expect(siblingAdjustments).toHaveLength(1);
    expect(siblingAdjustments[0].studentId).toBe(siblingActive);
    expect(siblingAdjustments[0].amount.toString()).toBe('12.55');
  });

  it('rejects incompatible sibling and payment-plan retries while preserving historical financial state', async () => {
    const token = await login();
    const structure = await prisma.feeStructures.findFirstOrThrow({
      where: { schoolId, academicYearId: billingYearId },
    });
    const familyUser = await prisma.users.create({
      data: {
        email: `billing-identity-parent-${randomUUID()}@test.local`,
        fullName: 'Billing Identity Parent',
        passwordHash,
        roleId: studentRoleId,
        schoolId,
      },
    });
    const siblingFalseA = await createHistoricalBillingStudent('identity-sibling-false-a');
    const siblingFalseB = await createHistoricalBillingStudent('identity-sibling-false-b');
    const siblingFalseC = await createHistoricalBillingStudent('identity-sibling-false-c');
    await prisma.parentStudents.createMany({
      data: [siblingFalseA, siblingFalseB, siblingFalseC].map((studentId, index) => ({
        parentId: familyUser.id,
        studentId,
        schoolId,
        relationship: 'Parent',
        isPrimary: index === 0,
      })),
    });
    const siblingFalsePayload = {
      structureId: structure.id,
      studentIds: [siblingFalseA, siblingFalseB, siblingFalseC],
      issueDate: '2022-09-01',
      dueDate: '2023-06-30',
      applySiblingDiscounts: false,
    };
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(siblingFalsePayload)
      .expect(201);
    const falseBefore = await prisma.feeAdjustments.count({
      where: {
        schoolId,
        invoice: { structureId: structure.id },
        reason: { startsWith: 'SIBLING_DISCOUNT' },
      },
    });
    const falseRetry = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...siblingFalsePayload, applySiblingDiscounts: true })
      .expect(409);
    expect(falseRetry.body.message).toContain('financial identity');
    await expect(
      prisma.feeAdjustments.count({
        where: {
          schoolId,
          invoice: { structureId: structure.id },
          reason: { startsWith: 'SIBLING_DISCOUNT' },
        },
      }),
    ).resolves.toBe(falseBefore);

    const siblingTrueA = await createHistoricalBillingStudent('identity-sibling-true-a');
    const siblingTrueB = await createHistoricalBillingStudent('identity-sibling-true-b');
    const siblingTrueC = await createHistoricalBillingStudent('identity-sibling-true-c');
    await prisma.parentStudents.createMany({
      data: [siblingTrueA, siblingTrueB, siblingTrueC].map((studentId, index) => ({
        parentId: familyUser.id,
        studentId,
        schoolId,
        relationship: 'Parent',
        isPrimary: index === 0,
      })),
    });
    const siblingTruePayload = {
      ...siblingFalsePayload,
      studentIds: [siblingTrueA, siblingTrueB, siblingTrueC],
      applySiblingDiscounts: true,
    };
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(siblingTruePayload)
      .expect(201);
    const trueBefore = await prisma.feeAdjustments.count({
      where: {
        schoolId,
        invoice: { structureId: structure.id },
        reason: { startsWith: 'SIBLING_DISCOUNT' },
      },
    });
    expect(trueBefore).toBeGreaterThan(0);
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...siblingTruePayload, applySiblingDiscounts: false })
      .expect(409);
    await prisma.schoolSettings.update({
      where: { schoolId },
      data: { siblingDiscountPolicy: { enabled: false } },
    });
    const policyChangedEquivalentRetry = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(siblingTruePayload)
      .expect(201);
    expect(policyChangedEquivalentRetry.body.generated).toBe(0);
    expect(policyChangedEquivalentRetry.body.existing).toBe(3);
    await expect(
      prisma.feeAdjustments.count({
        where: {
          schoolId,
          invoice: { structureId: structure.id },
          reason: { startsWith: 'SIBLING_DISCOUNT' },
        },
      }),
    ).resolves.toBe(trueBefore);

    const policy = await prisma.feePaymentPolicies.create({
      data: {
        schoolId,
        academicYearId: billingYearId,
        scope: 'School',
        scopeKey: 'SCHOOL',
        version: 1,
        name: `Identity Payment Policy ${randomUUID().slice(0, 8)}`,
        status: 'Active',
        activatedAt: new Date(),
      },
    });
    const optionFull = await prisma.feePaymentOptions.create({
      data: {
        schoolId,
        policyId: policy.id,
        code: 'FULL',
        name: 'Full Payment',
        isFullPayment: true,
        installmentCount: 1,
      },
    });
    const optionSchedule = await prisma.feePaymentOptions.create({
      data: {
        schoolId,
        policyId: policy.id,
        code: 'SCHEDULE',
        name: 'Two Payments',
        isFullPayment: false,
        installmentCount: 2,
      },
    });
    const optionCreditHistory = await prisma.feePaymentOptions.create({
      data: {
        schoolId,
        policyId: policy.id,
        code: 'HISTORY',
        name: 'Historical Two Payments',
        isFullPayment: false,
        installmentCount: 2,
      },
    });
    await prisma.feePaymentOptionInstallments.createMany({
      data: [optionSchedule, optionCreditHistory].flatMap((option) => [
        { schoolId, optionId: option.id, sequenceNo: 1, dueDate: new Date('2022-12-31') },
        { schoolId, optionId: option.id, sequenceNo: 2, dueDate: new Date('2023-06-30') },
      ]),
    });

    const paymentOptionStudent = await createHistoricalBillingStudent('identity-payment-option');
    const paymentOptionPayload = {
      ...siblingFalsePayload,
      studentIds: [paymentOptionStudent],
      paymentOptionId: optionFull.id,
      applySiblingDiscounts: false,
    };
    const paymentOptionFirst = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(paymentOptionPayload);
    if (paymentOptionFirst.status !== 201) {
      throw new Error(
        `Payment option generation failed: ${paymentOptionFirst.status} ${JSON.stringify(paymentOptionFirst.body)}`,
      );
    }
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...paymentOptionPayload, paymentOptionId: optionSchedule.id })
      .expect(409);

    const scheduleStudent = await createHistoricalBillingStudent('identity-payment-schedule');
    const schedulePayload = {
      ...siblingFalsePayload,
      studentIds: [scheduleStudent],
      paymentOptionId: optionSchedule.id,
      applySiblingDiscounts: false,
    };
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(schedulePayload)
      .expect(201);
    const scheduleInvoice = await prisma.feeInvoices.findFirstOrThrow({
      where: { schoolId, studentId: scheduleStudent, structureId: structure.id },
      include: { installments: true },
    });
    const scheduleSnapshot = scheduleInvoice.paymentScheduleSnapshot;
    await prisma.feePaymentOptionInstallments.updateMany({
      where: { optionId: optionSchedule.id, sequenceNo: 1 },
      data: { dueDate: new Date('2023-01-31') },
    });
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(schedulePayload)
      .expect(409);
    const unchangedScheduleInvoice = await prisma.feeInvoices.findUniqueOrThrow({
      where: { id: scheduleInvoice.id },
      include: { installments: true },
    });
    expect(unchangedScheduleInvoice.paymentScheduleSnapshot).toEqual(scheduleSnapshot);
    expect(unchangedScheduleInvoice.installments).toEqual(scheduleInvoice.installments);

    const historyStudent = await createHistoricalBillingStudent('identity-payment-history');
    const historyPayload = {
      ...siblingFalsePayload,
      studentIds: [historyStudent],
      paymentOptionId: optionCreditHistory.id,
      applySiblingDiscounts: false,
    };
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(historyPayload)
      .expect(201);
    const historyInvoice = await prisma.feeInvoices.findFirstOrThrow({
      where: { schoolId, studentId: historyStudent, structureId: structure.id },
      include: { installments: true },
    });
    const payment = await prisma.feePayments.create({
      data: {
        schoolId,
        invoiceId: historyInvoice.id,
        studentId: historyStudent,
        paymentDate: new Date('2022-09-02T10:00:00.000Z'),
        receiptNumber: `RCPT-${randomUUID()}`,
        amount: 20,
        currency: 'SAR',
        method: PaymentMethod.Cash,
        idempotencyKey: `payment-${randomUUID()}`,
      },
    });
    await prisma.feePaymentAllocations.create({
      data: {
        schoolId,
        paymentId: payment.id,
        installmentId: historyInvoice.installments[0].id,
        amount: 20,
        currency: 'SAR',
      },
    });
    await prisma.feeAdjustments.create({
      data: {
        schoolId,
        invoiceId: historyInvoice.id,
        studentId: historyStudent,
        type: 'Credit',
        amount: 5,
        currency: 'SAR',
        reason: 'POST_GENERATION_CREDIT',
        effectiveDate: new Date('2022-09-02'),
      },
    });
    const historyRetry = await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(historyPayload)
      .expect(201);
    expect(historyRetry.body.generated).toBe(0);
    expect(historyRetry.body.existing).toBe(1);
    await expect(prisma.feePayments.count({ where: { id: payment.id } })).resolves.toBe(1);
    await expect(
      prisma.feePaymentAllocations.count({ where: { paymentId: payment.id } }),
    ).resolves.toBe(1);
    await expect(
      prisma.feeAdjustments.count({ where: { invoiceId: historyInvoice.id } }),
    ).resolves.toBe(1);
    await prisma.feeInvoices.update({
      where: { id: historyInvoice.id },
      data: { financialIdentitySnapshot: null },
    });
    await request(app.getHttpServer())
      .post('/api/v1/fees-finance/invoices/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(historyPayload)
      .expect(409);
  });
});
