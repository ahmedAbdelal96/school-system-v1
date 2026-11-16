import { randomUUID } from 'crypto';

jest.mock('uuid', () => ({ v4: randomUUID }));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TestDatabaseHelper } from '../helpers/test-database.helper';

const enabled =
  process.env.RUN_ATTENDANCE_INTEGRATION === 'true' &&
  process.env.RUN_DB_INTEGRATION === 'true' &&
  process.env.ALLOW_DESTRUCTIVE_TEST_DB === 'true';
const describeIntegration = enabled ? describe : describe.skip;

describeIntegration('Attendance P3 accuracy real HTTP integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let teacherToken: string;
  let schoolId: string;
  let otherSchoolId: string;
  let academicYearId: string;
  let oldGradeId: string;
  let oldClassId: string;
  let newClassId: string;
  let studentId: string;
  let concurrencyStudentId: string;
  let foreignStudentId: string;
  let teacherId: string;

  beforeAll(async () => {
    await TestDatabaseHelper.initialize();
    await TestDatabaseHelper.cleanup();
    prisma = TestDatabaseHelper.getPrismaClient() as unknown as PrismaService;
    const seed = await TestDatabaseHelper.seed();
    schoolId = seed.school.id;
    const passwordHash = await bcrypt.hash('TestPassword123!', 10);
    await prisma.users.update({
      where: { id: seed.adminUser.id },
      data: { passwordHash, status: 'Active' },
    });

    const [otherSchool, oldGrade] = await Promise.all([
      prisma.schools.create({ data: { name: `Other Attendance School ${Date.now()}` } }),
      prisma.gradeLevels.create({
        data: { schoolId, name: 'Old Grade', code: `AO${Date.now().toString().slice(-8)}` },
      }),
    ]);
    otherSchoolId = otherSchool.id;
    oldGradeId = oldGrade.id;
    const [oldClass, newClass] = await Promise.all([
      prisma.classes.create({ data: { schoolId, name: 'Old Class', gradeLevelId: oldGradeId } }),
      prisma.classes.create({ data: { schoolId, name: 'New Class', gradeLevelId: oldGradeId } }),
    ]);
    oldClassId = oldClass.id;
    newClassId = newClass.id;
    academicYearId = seed.academicYear.id;
    await prisma.academicYears.update({
      where: { id: academicYearId },
      data: {
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });

    const studentUser = await prisma.users.create({
      data: {
        schoolId,
        email: `attendance-student-${Date.now()}@test.local`,
        fullName: 'Attendance Student',
        passwordHash,
        status: 'Active',
      },
    });
    const student = await prisma.students.create({
      data: {
        schoolId,
        userId: studentUser.id,
        status: 'Active',
        gradeLevelId: oldGradeId,
        classId: newClassId,
      },
    });
    studentId = student.id;
    await prisma.studentAcademicYears.create({
      data: {
        schoolId,
        studentId,
        academicYearId,
        gradeLevelId: oldGradeId,
        classId: newClassId,
        enrolledAt: new Date('2026-09-01T00:00:00.000Z'),
        status: 'Active',
        placementStatus: 'assigned',
      },
    });

    const concurrencyStudentUser = await prisma.users.create({
      data: {
        schoolId,
        email: `attendance-concurrency-${Date.now()}@test.local`,
        fullName: 'Attendance Concurrency Student',
        passwordHash,
        status: 'Active',
      },
    });
    const concurrencyStudent = await prisma.students.create({
      data: {
        schoolId,
        userId: concurrencyStudentUser.id,
        status: 'Active',
        gradeLevelId: oldGradeId,
        classId: newClassId,
      },
    });
    concurrencyStudentId = concurrencyStudent.id;
    await prisma.studentAcademicYears.create({
      data: {
        schoolId,
        studentId: concurrencyStudentId,
        academicYearId,
        gradeLevelId: oldGradeId,
        classId: newClassId,
        enrolledAt: new Date('2026-09-01T00:00:00.000Z'),
        status: 'Active',
        placementStatus: 'assigned',
      },
    });

    const foreignUser = await prisma.users.create({
      data: {
        schoolId: otherSchoolId,
        email: `foreign-attendance-${Date.now()}@test.local`,
        fullName: 'Foreign Attendance Student',
        passwordHash,
        status: 'Active',
      },
    });
    const foreignStudent = await prisma.students.create({
      data: { schoolId: otherSchoolId, userId: foreignUser.id, status: 'Active' },
    });
    foreignStudentId = foreignStudent.id;

    const teacher = await prisma.users.create({
      data: {
        schoolId,
        email: `attendance-teacher-${Date.now()}@test.local`,
        fullName: 'Attendance Teacher',
        passwordHash,
        status: 'Active',
        roleId: seed.roles.teacher.id,
      },
    });
    teacherId = teacher.id;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.setGlobalPrefix('api/v1');
    await app.init();

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'TestPassword123!' })
      .expect(200);
    adminToken = adminLogin.body.accessToken;
    const teacherLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: teacher.email, password: 'TestPassword123!' })
      .expect(200);
    teacherToken = teacherLogin.body.accessToken;
  });

  afterAll(async () => {
    await app?.close();
    await TestDatabaseHelper.cleanup();
    await TestDatabaseHelper.disconnect();
  });

  it('serializes concurrent individual check-ins for one active location', async () => {
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        request(app.getHttpServer())
          .post('/api/v1/attendance/check-in')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            studentId: concurrencyStudentId,
            schoolId,
            locationType: 'SchoolGate',
            status: 'Present',
            timestamp: '2026-11-03T08:00:00.000Z',
          }),
      ),
    );

    expect(results.map((result) => result.status).sort()).toEqual([201, 409, 409]);
    expect(
      await prisma.attendance.count({
        where: {
          studentId: concurrencyStudentId,
          locationType: 'SchoolGate',
          eventType: 'CheckIn',
          isDeleted: false,
        },
      }),
    ).toBe(1);
    expect(await prisma.attendance.count({ where: { studentId, isDeleted: false } })).toBe(0);

    const activeCheckIn = await prisma.attendance.findFirstOrThrow({
      where: {
        studentId: concurrencyStudentId,
        eventType: 'CheckIn',
        isDeleted: false,
      },
      orderBy: { timestamp: 'desc' },
    });
    const checkoutResults = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/attendance/check-out')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sessionId: activeCheckIn.sessionId,
          studentId: concurrencyStudentId,
          schoolId,
          timestamp: '2026-11-03T09:00:00.000Z',
        }),
      request(app.getHttpServer())
        .post('/api/v1/attendance/check-out')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sessionId: activeCheckIn.sessionId,
          studentId: concurrencyStudentId,
          schoolId,
          timestamp: '2026-11-03T09:00:01.000Z',
        }),
    ]);
    expect(checkoutResults.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(
      await prisma.attendance.count({
        where: { studentId: concurrencyStudentId, eventType: 'CheckOut', isDeleted: false },
      }),
    ).toBe(1);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: concurrencyStudentId,
        schoolId,
        locationType: 'SchoolGate',
        status: 'Present',
        timestamp: '2026-11-03T10:00:00.000Z',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: concurrencyStudentId,
        schoolId,
        locationType: 'Building',
        locationId: '11111111-1111-4111-8111-111111111111',
        status: 'Present',
        timestamp: '2026-11-03T10:01:00.000Z',
      })
      .expect(201);

    const counters = await prisma.moduleCounters.findMany({
      where: {
        schoolId,
        module: 'attendance',
        scope: 'list',
        counterKey: { in: ['total', 'checkin', 'checkout'] },
      },
      select: { counterKey: true, value: true },
    });
    expect(
      Object.fromEntries(counters.map((counter) => [counter.counterKey, counter.value])),
    ).toEqual({
      total: 4,
      checkin: 3,
      checkout: 1,
    });
  });

  it('persists date-effective placement snapshots and reports the historical class', async () => {
    await prisma.studentAcademicYears.update({
      where: { studentId_academicYearId: { studentId, academicYearId } },
      data: { classId: newClassId, gradeLevelId: oldGradeId },
    });
    await prisma.studentPlacementHistory.create({
      data: {
        studentId,
        schoolId,
        academicYearId,
        gradeLevelId: oldGradeId,
        previousClassId: oldClassId,
        newClassId: newClassId,
        action: 'move',
        effectiveDate: new Date('2026-11-10'),
        actorId: (await prisma.users.findUniqueOrThrow({ where: { email: 'admin@test.com' } })).id,
      },
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId,
        schoolId,
        locationType: 'SchoolGate',
        status: 'Late',
        timestamp: '2026-11-05T08:00:00.000Z',
      })
      .then((result) => {
        if (result.status !== 201)
          throw new Error(`check-in failed: ${JSON.stringify(result.body)}`);
        return result;
      });

    await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId,
        schoolId,
        locationType: 'SchoolGate',
        status: 'Late',
        timestamp: '2026-11-05T08:05:00.000Z',
      })
      .expect(409);

    const persisted = await prisma.attendance.findUnique({ where: { id: response.body.id } });
    expect(persisted?.academicYearId).toBe(academicYearId);
    expect(persisted?.classId).toBe(oldClassId);
    expect(persisted?.gradeLevelId).toBe(oldGradeId);

    const report = await request(app.getHttpServer())
      .get('/api/v1/attendance-reports/daily-movement/late-arrivals')
      .query({
        dateFrom: '2026-11-05',
        dateTo: '2026-11-05',
        classId: oldClassId,
        academicYearId,
      })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(report.body.rows).toEqual(
      expect.arrayContaining([expect.objectContaining({ className: 'Old Class' })]),
    );
  });

  it('rejects duplicate class submissions, foreign students, and unauthorized teacher class writes', async () => {
    const timetable = await prisma.timetables.create({
      data: {
        schoolId,
        academicYearId,
        classId: newClassId,
        teacherId,
        startTime: new Date('1970-01-01T08:00:00.000Z'),
        endTime: new Date('1970-01-01T09:00:00.000Z'),
      },
    });
    const payload = {
      records: [
        {
          studentId,
          schoolId,
          locationType: 'Class',
          locationId: newClassId,
          timetableId: timetable.id,
          status: 'Present',
          timestamp: '2026-11-12T08:00:00.000Z',
        },
        {
          studentId: concurrencyStudentId,
          schoolId,
          locationType: 'Class',
          locationId: newClassId,
          timetableId: timetable.id,
          status: 'Present',
          timestamp: '2026-11-12T08:00:00.000Z',
        },
      ],
    };
    await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .then((result) => {
        if (result.status !== 201)
          throw new Error(`bulk check-in failed: ${JSON.stringify(result.body)}`);
        return result;
      });
    await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(409);

    const concurrentPayload = {
      records: payload.records.map((record) => ({
        ...record,
        timestamp: '2026-11-14T08:00:00.000Z',
      })),
    };
    const identicalConcurrentPayload = {
      records: payload.records.map((record) => ({
        ...record,
        timestamp: '2026-11-13T08:00:00.000Z',
      })),
    };
    const reversedConcurrentPayload = {
      records: [...concurrentPayload.records].reverse(),
    };
    const identicalConcurrentResults = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/attendance/bulk/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(identicalConcurrentPayload),
      request(app.getHttpServer())
        .post('/api/v1/attendance/bulk/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(identicalConcurrentPayload),
    ]);
    expect(identicalConcurrentResults.map((result) => result.status).sort()).toEqual([201, 409]);

    const concurrentResults = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/attendance/bulk/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(concurrentPayload),
      request(app.getHttpServer())
        .post('/api/v1/attendance/bulk/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(reversedConcurrentPayload),
    ]);
    expect(concurrentResults.map((result) => result.status).sort()).toEqual([201, 409]);

    expect(
      await prisma.attendance.count({
        where: {
          studentId: { in: [studentId, concurrencyStudentId] },
          classId: newClassId,
          contextType: 'CLASS_SESSION',
          isDeleted: false,
        },
      }),
    ).toBe(6);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        records: [
          { ...payload.records[0], timestamp: '2026-11-15T08:00:00.000Z' },
          { ...payload.records[0], timestamp: '2026-11-15T08:00:00.000Z' },
        ],
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        records: [
          { ...payload.records[0], timestamp: '2026-11-16T08:00:00.000Z' },
          {
            studentId: foreignStudentId,
            schoolId,
            locationType: 'Class',
            locationId: newClassId,
            timetableId: timetable.id,
            status: 'Present',
            timestamp: '2026-11-16T08:00:00.000Z',
          },
        ],
      })
      .expect(400);
    expect(
      await prisma.attendance.count({
        where: { classId: newClassId, contextType: 'CLASS_SESSION', isDeleted: false },
      }),
    ).toBe(6);

    const individualVsBulkDate = '2026-11-17T08:00:00.000Z';
    const individualVsBulkResults = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/attendance/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          studentId: concurrencyStudentId,
          schoolId,
          locationType: 'Class',
          locationId: newClassId,
          timetableId: timetable.id,
          status: 'Present',
          timestamp: individualVsBulkDate,
        }),
      request(app.getHttpServer())
        .post('/api/v1/attendance/bulk/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          records: [
            {
              ...payload.records[1],
              timestamp: individualVsBulkDate,
            },
          ],
        }),
    ]);
    expect(individualVsBulkResults.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(
      await prisma.attendance.count({
        where: { classId: newClassId, contextType: 'CLASS_SESSION', isDeleted: false },
      }),
    ).toBe(7);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: foreignStudentId, schoolId, locationType: 'SchoolGate' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk/check-in')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        records: [
          {
            ...payload.records[0],
            locationId: oldClassId,
            timetableId: undefined,
            timestamp: '2026-11-13T08:00:00.000Z',
          },
        ],
      })
      .expect(403);
  });

  it('keeps school scope and pagination bounded on the real HTTP path', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/attendance')
      .query({ limit: 101 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId, schoolId: otherSchoolId, locationType: 'SchoolGate' })
      .expect(403);
  });
});
