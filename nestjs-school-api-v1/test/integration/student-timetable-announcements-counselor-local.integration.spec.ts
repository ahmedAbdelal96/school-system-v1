import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { StudentSelfService } from '../../src/modules/people/students/self-service/student-self.service';
import { TimetableRepository } from '../../src/modules/academics/timetables/repositories/timetable.repository';
import { TimetableQueryService } from '../../src/modules/academics/timetables/services/timetable-query.service';
import { AnnouncementRepository } from '../../src/modules/engagement/announcements-events/repositories/announcement.repository';
import {
  AnnouncementCommentRepository,
  AnnouncementReactionRepository,
  AnnouncementReadStatusRepository,
} from '../../src/modules/engagement/announcements-events/repositories/interaction.repository';
import { AnnouncementQueryService } from '../../src/modules/engagement/announcements-events/services/announcement-query.service';
import { AnnouncementValidationService } from '../../src/modules/engagement/announcements-events/services/announcement-validation.service';
import { ComplaintsService } from '../../src/modules/engagement/complaints/complaints.service';
import {
  seedComplaintPermissionsForUsers,
  seedRolesAndPermissions,
} from '../../prisma/seed/egypt/core.seed';

/**
 * Local PostgreSQL proof for: student/parent timetable scoping, class-week
 * membership guard, published-only announcements for non-management, and
 * counselor role + complaint permissions staying inside one school.
 *
 * Run against a disposable local database:
 *   RUN_LOCAL_STUDENT_PORTAL_TEST=true DATABASE_URL=postgresql://...@localhost:PORT/db \
 *     npx jest --config=jest.config.ts --testPathPatterns=student-timetable-announcements-counselor-local
 */
const run = process.env.RUN_LOCAL_STUDENT_PORTAL_TEST === 'true' ? describe : describe.skip;

run('Student timetable, announcements and counselor on local PostgreSQL', () => {
  const prisma = new PrismaClient();
  const suffix = Date.now().toString(36);
  const logger = { setContext() {}, debug() {}, log() {}, warn() {}, error() {} };
  const cacheStore = new Map<string, unknown>();
  const cache = {
    get: async (key: string) => cacheStore.get(key),
    set: async (key: string, value: unknown) => void cacheStore.set(key, value),
    del: async (key: string) => void cacheStore.delete(key),
  };

  const studentSelf = new StudentSelfService(prisma as never, {} as never, {} as never, {} as never);
  const timetableQuery = new TimetableQueryService(
    new TimetableRepository(prisma as never),
    {} as never,
    cache as never,
  );
  const announcementRepo = new AnnouncementRepository(prisma as never);
  const announcementQuery = new AnnouncementQueryService(
    prisma as never,
    announcementRepo,
    new AnnouncementReadStatusRepository(prisma as never),
    new AnnouncementCommentRepository(prisma as never),
    new AnnouncementReactionRepository(prisma as never),
    new AnnouncementValidationService(prisma as never, announcementRepo, logger as never),
    logger as never,
  );
  const complaints = new ComplaintsService(
    prisma as never,
    { logUserAction: async () => undefined } as never,
    { createEvent: async () => undefined } as never,
  );

  let schoolA: string;
  let schoolB: string;
  let classOwn: string;
  let classOther: string;
  let studentId: string;
  let studentUserId: string;
  let parentUserId: string;
  let counselorUserId: string;
  let draftAnnouncementId: string;
  let complaintBId: string;
  const userIds: string[] = [];

  const makeUser = async (label: string, schoolId: string) => {
    const user = await prisma.users.create({
      data: {
        fullName: `${label} ${suffix}`,
        email: `${label}-${suffix}@example.test`,
        passwordHash: 'integration-test-only',
        schoolId,
        backupCodes: [],
      },
    });
    userIds.push(user.id);
    return user;
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new Error('Expected a local development database');
    }

    const [a, b] = await Promise.all([
      prisma.schools.create({ data: { name: `Portal A ${suffix}`, currency: 'EGP' } }),
      prisma.schools.create({ data: { name: `Portal B ${suffix}`, currency: 'EGP' } }),
    ]);
    schoolA = a.id;
    schoolB = b.id;

    const now = Date.now();
    const year = await prisma.academicYears.create({
      data: {
        schoolId: schoolA,
        name: `Year ${suffix}`,
        status: 'active',
        startDate: new Date(now - 30 * 86400_000),
        endDate: new Date(now + 300 * 86400_000),
      },
    });
    const term = await prisma.academicTerms.create({
      data: {
        schoolId: schoolA,
        academicYearId: year.id,
        name: `Term ${suffix}`,
        startDate: new Date(now - 10 * 86400_000),
        endDate: new Date(now + 100 * 86400_000),
        status: 'active',
      },
    });
    // The database allows one term per academic year, so the "other term"
    // entry points at a term of a different (inactive) year.
    const otherYear = await prisma.academicYears.create({
      data: {
        schoolId: schoolA,
        name: `Other year ${suffix}`,
        status: 'archived',
        startDate: new Date(now - 400 * 86400_000),
        endDate: new Date(now - 40 * 86400_000),
      },
    });
    const otherTerm = await prisma.academicTerms.create({
      data: {
        schoolId: schoolA,
        academicYearId: otherYear.id,
        name: `Other term ${suffix}`,
        startDate: new Date(now - 400 * 86400_000),
        endDate: new Date(now - 40 * 86400_000),
        status: 'active',
      },
    });
    const grade = await prisma.gradeLevels.create({
      data: { schoolId: schoolA, name: `Grade ${suffix}`, code: `G-${suffix}` },
    });
    const [own, other] = await Promise.all([
      prisma.classes.create({
        data: { schoolId: schoolA, gradeLevelId: grade.id, name: `Own ${suffix}` },
      }),
      prisma.classes.create({
        data: { schoolId: schoolA, gradeLevelId: grade.id, name: `Other ${suffix}` },
      }),
    ]);
    classOwn = own.id;
    classOther = other.id;
    const subject = await prisma.subjects.create({
      data: { schoolId: schoolA, name: `Math ${suffix}`, code: `MATH-${suffix}` },
    });

    const teacher = await makeUser('teacher', schoolA);
    const studentUser = await makeUser('student', schoolA);
    const parentUser = await makeUser('parent', schoolA);
    const counselor = await makeUser('counselor', schoolA);
    const creatorB = await makeUser('creator-b', schoolB);
    studentUserId = studentUser.id;
    parentUserId = parentUser.id;
    counselorUserId = counselor.id;

    const student = await prisma.students.create({
      data: { schoolId: schoolA, userId: studentUser.id, gradeLevelId: grade.id, classId: classOwn },
    });
    studentId = student.id;
    await prisma.studentAcademicYears.create({
      data: {
        studentId,
        schoolId: schoolA,
        academicYearId: year.id,
        gradeLevelId: grade.id,
        classId: classOwn,
        placementStatus: 'assigned',
      },
    });
    await prisma.parentStudents.create({
      data: { parentId: parentUser.id, studentId, schoolId: schoolA },
    });

    const entry = (classId: string, termId: string | null, periodNumber: number) => ({
      schoolId: schoolA,
      academicYearId: year.id,
      classId,
      subjectId: subject.id,
      teacherId: teacher.id,
      termId,
      dayOfWeek: 'Sunday',
      startTime: new Date(Date.UTC(1970, 0, 1, 8, 0)),
      endTime: new Date(Date.UTC(1970, 0, 1, 8, 45)),
      periodNumber,
      location: 'Room 1',
      status: 'active',
    });
    await prisma.timetables.createMany({
      data: [
        entry(classOwn, term.id, 1),
        entry(classOwn, otherTerm.id, 2),
        entry(classOther, term.id, 1),
      ],
    });

    const announcement = (title: string, announcementStatus: never, extra: object = {}) =>
      prisma.announcements.create({
        data: {
          schoolId: schoolA,
          title: `${title} ${suffix}`,
          content: 'integration',
          announcementStatus,
          createdBy: teacher.id,
          ...extra,
        },
      });
    await announcement('Published', 'Published' as never);
    const draft = await announcement('Draft', 'Draft' as never);
    draftAnnouncementId = draft.id;
    await announcement('Future', 'Published' as never, { publishAt: new Date(now + 86400_000) });
    await announcement('Expired', 'Published' as never, { expireAt: new Date(now - 86400_000) });

    const [categoryA, categoryB] = await Promise.all([
      prisma.complaintCategories.create({
        data: { schoolId: schoolA, name: `Cat A ${suffix}`, nameAr: 'أ' },
      }),
      prisma.complaintCategories.create({
        data: { schoolId: schoolB, name: `Cat B ${suffix}`, nameAr: 'ب' },
      }),
    ]);
    await prisma.complaints.create({
      data: {
        schoolId: schoolA,
        createdByUserId: parentUser.id,
        categoryId: categoryA.id,
        subject: `Complaint A ${suffix}`,
        description: 'integration',
      },
    });
    const complaintB = await prisma.complaints.create({
      data: {
        schoolId: schoolB,
        createdByUserId: creatorB.id,
        categoryId: categoryB.id,
        subject: `Complaint B ${suffix}`,
        description: 'integration',
      },
    });
    complaintBId = complaintB.id;
  });

  afterAll(async () => {
    for (const schoolId of [schoolA, schoolB].filter(Boolean)) {
      await prisma.complaints.deleteMany({ where: { schoolId } });
      await prisma.complaintCategories.deleteMany({ where: { schoolId } });
      await prisma.announcements.deleteMany({ where: { schoolId } });
      await prisma.timetables.deleteMany({ where: { schoolId } });
      await prisma.parentStudents.deleteMany({ where: { schoolId } });
      await prisma.studentAcademicYears.deleteMany({ where: { schoolId } });
      await prisma.students.deleteMany({ where: { schoolId } });
      await prisma.classes.deleteMany({ where: { schoolId } });
      await prisma.subjects.deleteMany({ where: { schoolId } });
      await prisma.gradeLevels.deleteMany({ where: { schoolId } });
      await prisma.academicTerms.deleteMany({ where: { schoolId } });
      await prisma.academicYears.deleteMany({ where: { schoolId } });
    }
    if (userIds.length) {
      await prisma.userPermissions.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.users.deleteMany({ where: { id: { in: userIds } } });
    }
    if (schoolA) await prisma.schools.deleteMany({ where: { id: { in: [schoolA, schoolB] } } });
    await prisma.$disconnect();
  });

  it('student timetable contains only their current class and term', async () => {
    const result = await studentSelf.getTimetableForUser(studentUserId, schoolA);
    expect(result.class?.id).toBe(classOwn);
    const entries = result.days.flatMap((day) => day.entries);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual(
      expect.objectContaining({ periodNumber: 1, startTime: '08:00', endTime: '08:45' }),
    );
  });

  it('class-week rejects another class for student and parent, allows their own', async () => {
    const studentActor = { id: studentUserId, schoolId: schoolA, roles: ['Student'] };
    const parentActor = { id: parentUserId, schoolId: schoolA, roles: ['Parent'] };
    await expect(
      timetableQuery.getClassWeeklyTimetable(classOther, undefined, undefined, studentActor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      timetableQuery.getClassWeeklyTimetable(classOther, undefined, undefined, parentActor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      timetableQuery.getClassWeeklyTimetable(classOwn, undefined, undefined, studentActor),
    ).resolves.toHaveLength(2);
    await expect(
      timetableQuery.getClassWeeklyTimetable(classOwn, undefined, undefined, parentActor),
    ).resolves.toHaveLength(2);
  });

  it('student announcements list and detail hide drafts and out-of-window items', async () => {
    const student = { id: studentUserId, schoolId: schoolA, roles: ['Student'] };
    const list = await announcementQuery.findAll({
      schoolId: schoolA,
      announcementStatus: 'Draft' as never,
      publishedOnly: false,
      currentUser: student,
    });
    expect(list.data.map((item: { title: string }) => item.title)).toEqual([
      `Published ${suffix}`,
    ]);
    await expect(
      announcementQuery.findById(draftAnnouncementId, schoolA, studentUserId, student),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const adminView = await announcementQuery.findById(draftAnnouncementId, schoolA, undefined, {
      id: 'admin',
      schoolId: schoolA,
      roles: ['Admin'],
    });
    expect(adminView.id).toBe(draftAnnouncementId);
  });

  it('seed creates the Counselor role and complaint defaults; complaints stay in-school', async () => {
    const roleIds = await seedRolesAndPermissions(prisma);
    expect(roleIds.Counselor).toBeTruthy();
    await seedComplaintPermissionsForUsers(prisma, [counselorUserId]);
    const grants = await prisma.userPermissions.findMany({
      where: { userId: counselorUserId, isRoleDefault: true, granted: true },
      include: { permissions: { select: { name: true } } },
    });
    expect(grants.map((grant) => grant.permissions?.name).sort()).toEqual([
      'complaints:create',
      'complaints:internal-note',
      'complaints:manage',
      'complaints:respond',
      'complaints:view',
      'complaints:view-own',
    ]);

    const list = await complaints.listManagement({}, schoolA);
    expect(list.data.every((item: { schoolId: string }) => item.schoolId === schoolA)).toBe(true);
    expect(list.data.some((item: { id: string }) => item.id === complaintBId)).toBe(false);
    await expect(complaints.getManagementDetail(complaintBId, schoolA)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
