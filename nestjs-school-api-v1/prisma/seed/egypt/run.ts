import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  SCHOOL_PLANS,
  SeedSummary,
  assertMinimums,
  makeRng,
  parseSeedReferenceDate,
} from './shared';
import {
  seedAllSchoolCores,
  seedComplaintCategories,
  seedComplaintPermissionsForUsers,
  seedOperationalRequestPermissionsForUsers,
  seedUploadPermissionsForUsers,
  seedSchoolAdminCorePermissions,
  seedRolesAndPermissions,
  seedSuperAdmins,
  truncatePublicTables,
} from './core.seed';
import { seedAttendanceDomain, seedAcademicWork } from './attendance-academics.seed';
import { seedEngagement } from './engagement.seed';
import { seedOperationsDomains } from './operations.seed';
import { seedFinanceDomain } from './finance.seed';
import { seedSecurityArtifacts } from './security.seed';

export async function runEgyptLargeSeed(): Promise<void> {
  const prisma = new PrismaClient();
  const seed = Number(process.env.SEED_RANDOM ?? '20260329');
  const password = process.env.SEED_PASSWORD ?? 'School@2026';
  const rng = makeRng(seed);
  const passwordHash = await bcrypt.hash(password, 10);
  const referenceDate = parseSeedReferenceDate();

  const summary: SeedSummary = {
    schools: 0,
    users: 0,
    students: 0,
    parents: 0,
    teachers: 0,
    staff: 0,
    classes: 0,
    subjects: 0,
    attendance: 0,
    classAttendance: 0,
    exams: 0,
    grades: 0,
    homework: 0,
    homeworkSubmissions: 0,
    chats: 0,
    chatMessages: 0,
    notifications: 0,
    feeInvoices: 0,
    feePayments: 0,
  };

  console.log('Starting Egyptian production-like synthetic seed...');
  console.log(`Seed: ${seed}`);
  console.log(`Reference date: ${referenceDate.toISOString().slice(0, 10)}`);

  try {
    await truncatePublicTables(prisma);
    const roleIds = await seedRolesAndPermissions(prisma);
    await seedComplaintCategories(prisma);
    await seedSuperAdmins(prisma, passwordHash, roleIds);
    const schools = await seedAllSchoolCores(prisma, rng, roleIds, passwordHash, referenceDate);
    await seedUploadPermissionsForUsers(prisma);
    await seedSchoolAdminCorePermissions(prisma);

    const complaintAccessUsers = await prisma.users.findMany({
      where: {
        roles: {
          name: { in: ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'Counselor'] },
        },
      },
      select: { id: true },
    });
    await seedComplaintPermissionsForUsers(
      prisma,
      complaintAccessUsers.map((user) => user.id),
    );

    const operationalRequestUsers = await prisma.users.findMany({
      where: {
        roles: {
          name: {
            in: ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'Parent', 'Staff', 'Teacher'],
          },
        },
      },
      select: { id: true },
    });
    await seedOperationalRequestPermissionsForUsers(
      prisma,
      operationalRequestUsers.map((user) => user.id),
    );

    for (const school of schools) {
      const attendanceStats = await seedAttendanceDomain(prisma, rng, school);
      const academicStats = await seedAcademicWork(prisma, rng, school);
      const engagementStats = await seedEngagement(prisma, rng, school);
      await seedOperationsDomains(prisma, rng, school);
      const financeStats = await seedFinanceDomain(prisma, rng, school);
      await seedSecurityArtifacts(prisma, rng, school);

      summary.schools += 1;
      summary.students += school.studentUsers.length;
      summary.parents += school.parentUsers.length;
      summary.teachers += school.teacherUsers.length;
      summary.staff += school.staffUsers.length;
      summary.classes += school.classes.length;
      summary.subjects += school.subjects.length;
      summary.attendance += attendanceStats.attendance;
      summary.classAttendance += attendanceStats.classAttendance;
      summary.exams += academicStats.exams;
      summary.grades += academicStats.grades;
      summary.homework += academicStats.homework;
      summary.homeworkSubmissions += academicStats.submissions;
      summary.chats += engagementStats.chats;
      summary.chatMessages += engagementStats.chatMessages;
      summary.notifications += engagementStats.notifications;
      summary.feeInvoices += financeStats.feeInvoices;
      summary.feePayments += financeStats.feePayments;

      summary.users +=
        school.adminUsers.length +
        school.staffUsers.length +
        school.teacherUsers.length +
        school.studentUsers.length +
        school.parentUsers.length;
    }

    assertMinimums(summary);

    console.log('\nSynthetic large seed finished successfully.');
    console.log(`Schools planned: ${SCHOOL_PLANS.length}`);
    console.log(JSON.stringify(summary, null, 2));
    console.log(`\nSeeded login password: ${password}`);
  } finally {
    await prisma.$disconnect();
  }
}
