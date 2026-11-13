import { ValidationPipe, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { config as loadEnv } from 'dotenv';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';

const runIntegration = process.env.RUN_STUDENT_SELF_OWNERSHIP_INTEGRATION === 'true';
const describeIntegration = runIntegration ? describe : describe.skip;

describeIntegration('Student self-service ownership proof', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let marker: string;
  let password: string;
  const userIds: string[] = [];
  const studentIds: string[] = [];
  const enrollmentIds: string[] = [];
  const homeworkIds: string[] = [];
  let invoiceId: string;
  const paymentIntentIds: string[] = [];
  const submissionIds: string[] = [];
  let tokens: Record<'a' | 'b' | 'c', string>;
  let homeworkAId: string;
  let homeworkBId: string;
  let invoiceAId: string;

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    loadEnv({ path: '.env', override: true });
    process.env.NODE_ENV = 'development';
    const databaseUrl = process.env.DATABASE_URL || '';
    const parsed = new URL(databaseUrl);
    if (
      parsed.hostname !== 'localhost' ||
      parsed.port !== '5432' ||
      parsed.pathname !== '/smart_school_system'
    ) {
      throw new Error('Student ownership proof requires localhost smart_school_system only');
    }

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    marker = `M3_2_OWNERSHIP_TEST_${Date.now()}`;
    password = `${marker}_local!`;
    const schoolA = await prisma.schools.findUniqueOrThrow({
      where: { id: '8f9f075b-23a7-41dd-a0e5-7c0aa63e0876' },
    });
    const schoolB = await prisma.schools.findUniqueOrThrow({
      where: { id: '32219016-478d-434c-9a48-81c916f1065e' },
    });
    const yearA = await prisma.academicYears.findFirstOrThrow({
      where: { schoolId: schoolA.id, status: 'active' },
    });
    const yearB = await prisma.academicYears.findFirstOrThrow({
      where: { schoolId: schoolB.id, status: 'active' },
    });
    const classA = await prisma.classes.findFirstOrThrow({ where: { schoolId: schoolA.id } });
    const classB = await prisma.classes.findFirstOrThrow({ where: { schoolId: schoolB.id } });
    const teacherA = await prisma.teachers.findFirstOrThrow({ where: { schoolId: schoolA.id } });
    const teacherB = await prisma.teachers.findFirstOrThrow({ where: { schoolId: schoolB.id } });
    const subjectA = await prisma.subjects.findFirstOrThrow({ where: { schoolId: schoolA.id } });
    const subjectB = await prisma.subjects.findFirstOrThrow({ where: { schoolId: schoolB.id } });
    const role = await prisma.roles.findFirstOrThrow({ where: { name: 'Student' } });
    const passwordHash = await bcrypt.hash(password, 10);
    const fixtureDefinitions = [
      { key: 'a', school: schoolA, year: yearA, classRow: classA },
      { key: 'b', school: schoolA, year: yearA, classRow: classA },
      { key: 'c', school: schoolB, year: yearB, classRow: classB },
    ];

    for (const fixture of fixtureDefinitions) {
      const user = await prisma.users.create({
        data: {
          schoolId: fixture.school.id,
          roleId: role.id,
          fullName: `${marker}_${fixture.key}`,
          nameAr: `${marker}_${fixture.key}`,
          email: `${marker.toLowerCase()}_${fixture.key}@example.test`,
          passwordHash,
          status: 'Active',
          emailVerified: true,
          phone: `01${String(Date.now()).slice(-9)}`,
        },
      });
      const student = await prisma.students.create({
        data: {
          schoolId: fixture.school.id,
          userId: user.id,
          gradeLevelId: fixture.classRow.gradeLevelId,
          classId: fixture.classRow.id,
          status: 'Active',
          admissionStatus: 'enrolled',
          nationalId: `${marker}_${fixture.key}`,
          admissionNumber: `${marker}_${fixture.key}`,
        },
      });
      const enrollment = await prisma.studentAcademicYears.create({
        data: {
          studentId: student.id,
          schoolId: fixture.school.id,
          academicYearId: fixture.year.id,
          gradeLevelId: fixture.classRow.gradeLevelId,
          classId: fixture.classRow.id,
          status: 'Active',
          placementStatus: 'assigned',
        },
      });
      userIds.push(user.id);
      studentIds.push(student.id);
      enrollmentIds.push(enrollment.id);
    }

    const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const studentAId = studentIds[0];
    const invoice = await prisma.feeInvoices.create({
      data: {
        schoolId: schoolA.id,
        studentId: studentAId,
        academicYearId: yearA.id,
        invoiceNumber: `${marker}_INV`,
        title: `${marker} invoice`,
        totalAmount: 100,
        paidAmount: 0,
        balanceAmount: 100,
        status: 'Open',
        issueDate: new Date(),
        dueDate,
      },
    });
    invoiceId = invoice.id;
    invoiceAId = invoice.id;

    const homeworkA = await prisma.homework.create({
      data: {
        schoolId: schoolA.id,
        subjectId: subjectA.id,
        classId: classA.id,
        teacherId: teacherA.id,
        title: `${marker} homework A`,
        titleAr: `${marker} A`,
        description: `${marker} description`,
        dueDate,
        totalMarks: 10,
      },
    });
    const homeworkB = await prisma.homework.create({
      data: {
        schoolId: schoolB.id,
        subjectId: subjectB.id,
        classId: classB.id,
        teacherId: teacherB.id,
        title: `${marker} homework B`,
        titleAr: `${marker} B`,
        description: `${marker} description`,
        dueDate,
        totalMarks: 10,
      },
    });
    homeworkAId = homeworkA.id;
    homeworkBId = homeworkB.id;
    homeworkIds.push(homeworkA.id, homeworkB.id);

    const login = async (key: 'a' | 'b' | 'c') => {
      const response = await api()
        .post('/api/v1/auth/login')
        .send({
          email: `${marker.toLowerCase()}_${key}@example.test`,
          password,
        })
        .expect(200);
      return response.body.accessToken as string;
    };
    tokens = { a: await login('a'), b: await login('b'), c: await login('c') };
  }, 60000);

  afterAll(async () => {
    if (!prisma) {
      return;
    }
    await prisma.feePaymentIntents.deleteMany({ where: { id: { in: paymentIntentIds } } });
    await prisma.homeworkSubmissions.deleteMany({ where: { id: { in: submissionIds } } });
    await prisma.homeworkSubmissions.deleteMany({ where: { homeworkId: { in: homeworkIds } } });
    await prisma.homework.deleteMany({ where: { id: { in: homeworkIds } } });
    await prisma.feeInvoices.deleteMany({ where: { id: invoiceId } });
    await prisma.studentAcademicYears.deleteMany({ where: { id: { in: enrollmentIds } } });
    await prisma.students.deleteMany({ where: { id: { in: studentIds } } });
    await prisma.users.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  }, 60000);

  it('proves payment-intent and homework-submission ownership', async () => {
    const createIntent = await api()
      .post('/api/v1/students/me/finance/payment-intents')
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({
        invoiceId: invoiceAId,
        amount: 100,
        method: 'Online',
        idempotencyKey: `${marker}_CREATE`,
      })
      .expect(201);
    const intentId = createIntent.body.data?.id as string;
    paymentIntentIds.push(intentId);

    const retry = await api()
      .post('/api/v1/students/me/finance/payment-intents')
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({
        invoiceId: invoiceAId,
        amount: 100,
        method: 'Online',
        idempotencyKey: `${marker}_CREATE`,
      })
      .expect(201);
    expect(retry.body.data?.id).toBe(intentId);

    await api()
      .get(`/api/v1/students/me/finance/payment-intents/${intentId}`)
      .set('Authorization', `Bearer ${tokens.a}`)
      .expect(200);
    await api()
      .get(`/api/v1/students/me/finance/payment-intents/${intentId}`)
      .set('Authorization', `Bearer ${tokens.b}`)
      .expect(403);
    await api()
      .get(`/api/v1/students/me/finance/payment-intents/${intentId}`)
      .set('Authorization', `Bearer ${tokens.c}`)
      .expect(404);
    await api()
      .post(`/api/v1/students/me/finance/payment-intents/${intentId}/confirm`)
      .set('Authorization', `Bearer ${tokens.b}`)
      .send({ idempotencyKey: `${marker}_FOREIGN_CONFIRM` })
      .expect(403);
    await api()
      .post('/api/v1/students/me/finance/payment-intents')
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({
        invoiceId: 'e3519ee3-2ea2-498b-85d6-11b12e78bfa9',
        amount: 100,
        method: 'Online',
        idempotencyKey: `${marker}_FOREIGN_INVOICE`,
      })
      .expect(404);
    await api()
      .get(`/api/v1/students/finance/payment-intents/${intentId}`)
      .set('Authorization', `Bearer ${tokens.b}`)
      .expect(403);

    const submission = await api()
      .post(`/api/v1/students/me/homework/${homeworkAId}/submit`)
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({ submittedText: `${marker} answer` })
      .expect(201);
    const submissionId = submission.body.data?.id as string;
    submissionIds.push(submissionId);
    await api()
      .get(`/api/v1/students/me/homework/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${tokens.a}`)
      .expect(200);
    await api()
      .get(`/api/v1/students/me/homework/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${tokens.b}`)
      .expect(404);
    await api()
      .get(`/api/v1/students/me/homework/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${tokens.c}`)
      .expect(404);
    await api()
      .post(`/api/v1/students/me/homework/${homeworkAId}/submit`)
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({ submittedText: 'duplicate' })
      .expect(409);
    await api()
      .post(`/api/v1/students/me/homework/${homeworkBId}/submit`)
      .set('Authorization', `Bearer ${tokens.a}`)
      .send({ submittedText: 'cross-school' })
      .expect(404);
  }, 60000);
});
