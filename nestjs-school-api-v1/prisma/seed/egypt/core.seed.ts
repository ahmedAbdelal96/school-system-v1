import {
  EmailDomainPolicy,
  Prisma,
  PrismaClient,
  RoleType,
  SchoolStatus,
  StageType,
  StudentStatus,
  UserStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  ClassRecord,
  ClassSubjectRecord,
  GradeRecord,
  Rng,
  SCHOOL_PLANS,
  SUBJECTS_NURSERY,
  SUBJECTS_SCHOOL,
  SchoolRuntime,
  SchoolSeedPlan,
  SubjectRecord,
  StudentRecord,
  TeacherRecord,
  TimetableRecord,
  createManyChunked,
  emailFrom,
  makeArabicName,
  makeEgyptianMobile,
  weightedIndex,
  buildSeedAcademicCalendar,
} from './shared';

export async function truncatePublicTables(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE r RECORD;
    BEGIN
      FOR r IN (
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename <> '_prisma_migrations'
      )
      LOOP
        EXECUTE 'TRUNCATE TABLE public."' || r.tablename || '" RESTART IDENTITY CASCADE';
      END LOOP;
    END $$;
  `);
}

export async function seedRolesAndPermissions(
  prisma: PrismaClient,
): Promise<Record<RoleType, string>> {
  const roleValues: RoleType[] = [
    RoleType.Superadmin,
    RoleType.ITSupport,
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Teacher,
    RoleType.Student,
    RoleType.Parent,
    RoleType.Partner,
    RoleType.Staff,
    RoleType.Accountant,
    RoleType.Nurse,
    RoleType.Librarian,
    RoleType.ITSchool,
    RoleType.BusDriver,
    RoleType.HR,
    RoleType.Guest,
    RoleType.CafeteriaStaff,
    RoleType.Counselor,
    RoleType.Receptionist,
    RoleType.Security,
    RoleType.Auditor,
    RoleType.Developer,
    RoleType.Other,
  ];

  const permissions = [
    'VIEW_SCHOOLS',
    'CREATE_SCHOOLS',
    'UPDATE_SCHOOLS',
    'VIEW_USERS',
    'CREATE_USERS',
    'UPDATE_USERS',
    'uploads:read',
    'uploads:upload',
    'uploads:manage',
    'uploads:restore',
    'uploads:hard-delete',
    'VIEW_STUDENTS',
    'CREATE_STUDENTS',
    'UPDATE_STUDENTS',
    'VIEW_TEACHERS',
    'CREATE_TEACHERS',
    'UPDATE_TEACHERS',
    'VIEW_CLASSES',
    'CREATE_CLASSES',
    'UPDATE_CLASSES',
    'VIEW_ATTENDANCE',
    'MARK_ATTENDANCE',
    'VIEW_REPORTS',
    'GENERATE_REPORTS',
    'complaints:create',
    'complaints:view-own',
    'complaints:view',
    'complaints:manage',
    'complaints:respond',
    'complaints:internal-note',
    'partners:create',
    'partners:view',
    'partners:manage',
    'partners:approve',
    'partners:documents:view',
    'partners:documents:manage',
    'partners:offers:view',
    'partners:offers:manage',
    'partners:offers:approve',
    'partners:redemptions:view',
    'partners:redemptions:validate',
    'partners:redemptions:reverse',
    'partners:history:view',
    'partners:settlements:view',
    'partners:settlements:calculate',
    'partners:settlements:approve',
    'partners:settlements:pay',
    'partners:settlements:reverse',
    'partners:self:view',
    'partners:self:dashboard:view',
    'partners:self:offers:view',
    'partners:self:redemptions:view',
    'partners:self:redemptions:validate',
    'partners:self:settlements:view',
    'requests:create:parent',
    'requests:view:parent',
    'requests:cancel:parent',
    'requests:create:staff',
    'requests:view:staff',
    'requests:cancel:staff',
    'requests:view:management',
    'requests:approve',
    'requests:reject',
    'finance:accounts:read',
    'finance:accounts:manage',
    'finance:periods:read',
    'finance:periods:manage',
    'finance:periods:reopen',
    'finance:mappings:read',
    'finance:mappings:manage',
    'finance:readiness:read',
    'finance:manual-journals:post',
    'finance:opening-balances:post',
    'finance:reports:read',
    'finance:journals:read',
    'finance:reconciliation:read',
    'finance:reconciliation:apply',
    'finance:currency-resolution:read',
    'finance:currency-resolution:manage',
  ];

  await prisma.permissions.createMany({
    data: permissions.map((name) => ({ name, nameAr: name, description: `Auto seeded ${name}` })),
    skipDuplicates: true,
  });

  const roleIds = {} as Record<RoleType, string>;
  for (const role of roleValues) {
    const upserted = await prisma.roles.upsert({
      where: { name: role },
      update: { isDeleted: false },
      create: { name: role, description: `${role} role`, isSystem: true, isDeleted: false },
    });
    roleIds[role] = upserted.id;
  }
  return roleIds;
}

export async function seedComplaintCategories(prisma: PrismaClient): Promise<void> {
  for (const [name, nameAr] of [
    ['Academic', 'أكاديمي'],
    ['Finance', 'المالية'],
    ['Transportation', 'النقل'],
    ['Facilities', 'المرافق'],
    ['Teacher', 'المعلمون'],
    ['Behavior', 'السلوك والانضباط'],
    ['Other', 'أخرى'],
  ]) {
    const existing = await prisma.complaintCategories.findFirst({
      where: { schoolId: null, name },
      select: { id: true },
    });
    if (!existing) {
      await prisma.complaintCategories.create({
        data: { schoolId: null, name, nameAr, isActive: true },
      });
    }
  }
}

export async function seedComplaintPermissionsForUsers(
  prisma: PrismaClient,
  userIds: string[],
): Promise<void> {
  const permissions = await prisma.permissions.findMany({
    where: {
      name: {
        in: [
          'complaints:create',
          'complaints:view-own',
          'complaints:view',
          'complaints:manage',
          'complaints:respond',
          'complaints:internal-note',
        ],
      },
    },
    select: { id: true },
  });

  await prisma.userPermissions.createMany({
    data: userIds.flatMap((userId) =>
      permissions.map((permission) => ({
        userId,
        permissionId: permission.id,
        granted: true,
        // Role-derived: runtime role sync reconciles these on role change.
        isRoleDefault: true,
      })),
    ),
    skipDuplicates: true,
  });
}

/** Core defaults for synthetic school administrators; explicit denials remain separate. */
export async function seedSchoolAdminCorePermissions(prisma: PrismaClient): Promise<number> {
  const [users, permissions] = await Promise.all([
    prisma.users.findMany({
      where: { roles: { name: 'Admin' }, isDeleted: false },
      select: { id: true },
    }),
    prisma.permissions.findMany({
      where: { name: { in: ['VIEW_STUDENTS', 'VIEW_TEACHERS', 'VIEW_CLASSES', 'finance:reports:read', 'finance:journals:read', 'finance:reconciliation:read'] } },
      select: { id: true },
    }),
  ]);
  if (!users.length || !permissions.length) return 0;
  const result = await prisma.userPermissions.createMany({
    data: users.flatMap((user) => permissions.map((permission) => ({
      userId: user.id, permissionId: permission.id, granted: true, isRoleDefault: true,
    }))),
    skipDuplicates: true,
  });
  return result.count;
}

export async function seedOperationalRequestPermissionsForUsers(
  prisma: PrismaClient,
  userIds: string[],
): Promise<void> {
  const permissions = await prisma.permissions.findMany({
    where: {
      name: {
        in: [
          'requests:create:parent',
          'requests:view:parent',
          'requests:cancel:parent',
          'requests:create:staff',
          'requests:view:staff',
          'requests:cancel:staff',
          'requests:view:management',
          'requests:approve',
          'requests:reject',
        ],
      },
    },
    select: { id: true },
  });

  await prisma.userPermissions.createMany({
    data: userIds.flatMap((userId) =>
      permissions.map((permission) => ({ userId, permissionId: permission.id, granted: true })),
    ),
    skipDuplicates: true,
  });
}

export async function seedUploadPermissionsForUsers(prisma: PrismaClient): Promise<void> {
  const permissions = await prisma.permissions.findMany({
    where: {
      name: {
        in: [
          'uploads:read',
          'uploads:upload',
          'uploads:manage',
          'uploads:restore',
          'uploads:hard-delete',
        ],
      },
    },
    select: { id: true, name: true },
  });
  const users = await prisma.users.findMany({
    where: {
      schoolId: { not: null },
      isDeleted: false,
    },
    select: {
      id: true,
      roles: { select: { name: true } },
    },
  });

  const managementRoles = new Set(['Admin', 'Manager']);
  const data = users.flatMap((user) => {
    const allowed = managementRoles.has(user.roles?.name ?? '')
      ? permissions
      : permissions.filter((permission) => permission.name === 'uploads:upload');
    return allowed.map((permission) => ({
      userId: user.id,
      permissionId: permission.id,
      granted: true,
      isRoleDefault: true,
    }));
  });

  await prisma.userPermissions.createMany({ data, skipDuplicates: true });
}

export async function seedSuperAdmins(
  prisma: PrismaClient,
  passwordHash: string,
  roleIds: Record<RoleType, string>,
): Promise<void> {
  await prisma.users.createMany({
    data: [
      {
        id: randomUUID(),
        fullName: 'المدير العام للنظام',
        nameAr: 'المدير العام للنظام',
        email: 'superadmin@seeded-eg.local',
        phone: '+201000000001',
        roleId: roleIds[RoleType.Superadmin],
        passwordHash,
        status: UserStatus.Active,
        mustChangePassword: false,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        backupCodes: [],
      },
      {
        id: randomUUID(),
        fullName: 'دعم تقني مركزي',
        nameAr: 'دعم تقني مركزي',
        email: 'itsupport@seeded-eg.local',
        phone: '+201000000002',
        roleId: roleIds[RoleType.ITSupport],
        passwordHash,
        status: UserStatus.Active,
        mustChangePassword: false,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        backupCodes: [],
      },
    ],
  });
}

function gradeTemplates(
  plan: SchoolSeedPlan,
): Array<{ code: string; name: string; nameAr: string; stage: StageType; sections: string[] }> {
  if (plan.isNursery) {
    return [
      {
        code: 'PREK',
        name: 'Pre-K',
        nameAr: 'تمهيدي',
        stage: StageType.PrePrimary,
        sections: ['A', 'B', 'C'],
      },
      {
        code: 'KG1',
        name: 'KG 1',
        nameAr: 'كي جي 1',
        stage: StageType.Kindergarten,
        sections: ['A', 'B', 'C'],
      },
      {
        code: 'KG2',
        name: 'KG 2',
        nameAr: 'كي جي 2',
        stage: StageType.Kindergarten,
        sections: ['A', 'B', 'C'],
      },
    ];
  }
  if (plan.key.includes('giza')) {
    return [
      {
        code: 'G1',
        name: 'Grade 1',
        nameAr: 'الصف الأول',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
      {
        code: 'G2',
        name: 'Grade 2',
        nameAr: 'الصف الثاني',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
      {
        code: 'G3',
        name: 'Grade 3',
        nameAr: 'الصف الثالث',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
      {
        code: 'G4',
        name: 'Grade 4',
        nameAr: 'الصف الرابع',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
      {
        code: 'G5',
        name: 'Grade 5',
        nameAr: 'الصف الخامس',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
      {
        code: 'G6',
        name: 'Grade 6',
        nameAr: 'الصف السادس',
        stage: StageType.Primary,
        sections: ['A', 'B'],
      },
    ];
  }
  return [
    {
      code: 'G7',
      name: 'Grade 7',
      nameAr: 'الصف الأول الإعدادي',
      stage: StageType.MiddleSchool,
      sections: ['A', 'B'],
    },
    {
      code: 'G8',
      name: 'Grade 8',
      nameAr: 'الصف الثاني الإعدادي',
      stage: StageType.MiddleSchool,
      sections: ['A', 'B'],
    },
    {
      code: 'G9',
      name: 'Grade 9',
      nameAr: 'الصف الثالث الإعدادي',
      stage: StageType.MiddleSchool,
      sections: ['A', 'B'],
    },
    {
      code: 'G10',
      name: 'Grade 10',
      nameAr: 'الصف الأول الثانوي',
      stage: StageType.HighSchool,
      sections: ['A', 'B'],
    },
    {
      code: 'G11',
      name: 'Grade 11',
      nameAr: 'الصف الثاني الثانوي',
      stage: StageType.HighSchool,
      sections: ['A', 'B'],
    },
    {
      code: 'G12',
      name: 'Grade 12',
      nameAr: 'الصف الثالث الثانوي',
      stage: StageType.HighSchool,
      sections: ['A', 'B'],
    },
  ];
}

export async function seedSchoolCore(
  prisma: PrismaClient,
  rng: Rng,
  plan: SchoolSeedPlan,
  roleIds: Record<RoleType, string>,
  passwordHash: string,
  referenceDate: Date,
): Promise<SchoolRuntime> {
  const termIdColumnCheck = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'timetables'
        AND column_name = 'termId'
    ) AS "exists"
  `;
  const hasTimetableTermId = termIdColumnCheck[0]?.exists ?? false;

  const school = await prisma.schools.create({
    data: {
      id: randomUUID(),
      name: plan.name,
      nameAr: plan.nameAr,
      type: plan.type,
      address: plan.address,
      phone: plan.phone,
      email: plan.email,
      status: SchoolStatus.Active,
      currency: 'EGP',
      countryCode: 'EG',
      website: `${plan.key}.edu.eg`,
    },
  });

  await prisma.schoolSettings.upsert({
    where: { schoolId: school.id },
    update: {
      currency: 'EGP',
      emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
      enforceForSchoolUsers: true,
      timezone: 'Africa/Cairo',
    },
    create: {
      schoolId: school.id,
      currency: 'EGP',
      emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
      enforceForSchoolUsers: true,
    },
  });

  await prisma.schoolEmailDomains.upsert({
    where: {
      schoolId_domain: {
        schoolId: school.id,
        domain: plan.emailDomain,
      },
    },
    update: {
      isPrimary: true,
      isActive: true,
    },
    create: {
      schoolId: school.id,
      domain: plan.emailDomain,
      isPrimary: true,
      isActive: true,
    },
  });

  const activeYearId = randomUUID();
  const previousYearId = randomUUID();
  const futureYearId = randomUUID();
  const calendar = buildSeedAcademicCalendar(referenceDate);

  await prisma.academicYears.createMany({
    data: [
      {
        id: previousYearId,
        schoolId: school.id,
        name: calendar.previous.name,
        nameAr: calendar.previous.name,
        startDate: calendar.previous.startDate,
        endDate: calendar.previous.endDate,
        status: calendar.previous.status,
      },
      {
        id: activeYearId,
        schoolId: school.id,
        name: calendar.current.name,
        nameAr: calendar.current.name,
        startDate: calendar.current.startDate,
        endDate: calendar.current.endDate,
        status: calendar.current.status,
      },
      {
        id: futureYearId,
        schoolId: school.id,
        name: calendar.future.name,
        nameAr: calendar.future.name,
        startDate: calendar.future.startDate,
        endDate: calendar.future.endDate,
        status: calendar.future.status,
      },
    ],
  });

  const termRows = calendar.terms.map((term) => ({
    id: randomUUID(),
    schoolId: school.id,
    academicYearId: activeYearId,
    name: term.name,
    nameAr: term.nameAr,
    startDate: term.startDate,
    endDate: term.endDate,
    status: term.status,
    isDeleted: false,
  }));
  await prisma.academicTerms.createMany({ data: termRows });

  const adminUsersRows = [
    {
      id: randomUUID(),
      schoolId: school.id,
      fullName: `مدير المدرسة - ${plan.city}`,
      nameAr: `مدير المدرسة - ${plan.city}`,
      email: `admin.${plan.key}@${plan.emailDomain}`,
      phone: makeEgyptianMobile(rng),
      roleId: roleIds[RoleType.Admin],
      passwordHash,
      status: UserStatus.Active,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      backupCodes: [] as string[],
    },
    {
      id: randomUUID(),
      schoolId: school.id,
      fullName: `وكيل المدرسة - ${plan.city}`,
      nameAr: `وكيل المدرسة - ${plan.city}`,
      email: `manager.${plan.key}@${plan.emailDomain}`,
      phone: makeEgyptianMobile(rng),
      roleId: roleIds[RoleType.Manager],
      passwordHash,
      status: UserStatus.Active,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      backupCodes: [] as string[],
    },
    {
      id: randomUUID(),
      schoolId: school.id,
      fullName: `محاسب المدرسة - ${plan.city}`,
      nameAr: `محاسب المدرسة - ${plan.city}`,
      email: `accountant.${plan.key}@${plan.emailDomain}`,
      phone: makeEgyptianMobile(rng),
      roleId: roleIds[RoleType.Accountant],
      passwordHash,
      status: UserStatus.Active,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      backupCodes: [] as string[],
    },
  ];
  await prisma.users.createMany({ data: adminUsersRows });

  const driverUsersRows: Prisma.UsersCreateManyInput[] = Array.from({ length: plan.isNursery ? 4 : 8 }, (_, index) => ({
    id: randomUUID(), schoolId: school.id,
    fullName: `سائق الحافلة ${index + 1} - ${plan.city}`,
    nameAr: `سائق الحافلة ${index + 1} - ${plan.city}`,
    email: `driver${index + 1}.${plan.key}@${plan.emailDomain}`,
    roleId: roleIds[RoleType.BusDriver], passwordHash, status: UserStatus.Active,
    emailVerified: true, emailVerifiedAt: new Date(), mustChangePassword: false, backupCodes: [],
  }));
  await prisma.users.createMany({ data: driverUsersRows });

  const staffUsersRows: Array<Prisma.UsersCreateManyInput> = [];
  const staffRows: Array<Prisma.StaffCreateManyInput> = [];
  const positions = ['مشرف دور', 'موظف شئون', 'موظف استقبال', 'أخصائي تقني', 'عامل خدمات'];
  for (let i = 0; i < plan.targetStaff; i++) {
    const female = rng.chance(0.35);
    const userId = randomUUID();
    const role =
      i % 7 === 0
        ? RoleType.Nurse
        : i % 6 === 0
          ? RoleType.Librarian
          : i % 5 === 0
            ? RoleType.ITSchool
            : RoleType.Staff;
    staffUsersRows.push({
      id: userId,
      schoolId: school.id,
      fullName: makeArabicName(rng, female),
      nameAr: makeArabicName(rng, female),
      email: emailFrom(plan.emailDomain, 'staff', i + 1),
      phone: makeEgyptianMobile(rng),
      roleId: roleIds[role],
      passwordHash,
      status: rng.chance(0.04) ? UserStatus.Inactive : UserStatus.Active,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      backupCodes: [],
    });
    staffRows.push({
      id: randomUUID(),
      userId,
      schoolId: school.id,
      position: rng.pick(positions),
      isDeleted: false,
    });
  }
  await createManyChunked((data) => prisma.users.createMany({ data }), staffUsersRows);
  await createManyChunked((data) => prisma.staff.createMany({ data }), staffRows);

  const grades = gradeTemplates(plan);
  const gradeRows: Array<Prisma.GradeLevelsCreateManyInput> = [];
  const gradeRecords: GradeRecord[] = [];
  const classRows: Array<Prisma.ClassesCreateManyInput> = [];
  const classRecords: ClassRecord[] = [];
  for (let g = 0; g < grades.length; g++) {
    const template = grades[g];
    const gradeId = randomUUID();
    gradeRows.push({
      id: gradeId,
      schoolId: school.id,
      name: template.name,
      nameAr: template.nameAr,
      code: template.code,
      stage: template.stage,
      displayOrder: g + 1,
      isDeleted: false,
    });
    gradeRecords.push({ id: gradeId, code: template.code, stage: template.stage });
    for (const section of template.sections) {
      const classId = randomUUID();
      const classCode = `${template.code}-${section}`;
      classRows.push({
        id: classId,
        schoolId: school.id,
        gradeLevelId: gradeId,
        name: classCode,
        nameAr: `${template.nameAr} ${section}`,
        minStudents: plan.classCapacityRange[0],
        maxStudents: plan.classCapacityRange[1],
        isDeleted: false,
      });
      classRecords.push({
        id: classId,
        gradeLevelId: gradeId,
        code: classCode,
        stage: template.stage,
      });
    }
  }
  await prisma.gradeLevels.createMany({ data: gradeRows });
  await prisma.classes.createMany({ data: classRows });

  const subjectTemplates = plan.isNursery ? SUBJECTS_NURSERY : SUBJECTS_SCHOOL;
  const subjectRows: Array<Prisma.SubjectsCreateManyInput> = [];
  const subjects: SubjectRecord[] = [];
  for (const tpl of subjectTemplates) {
    const id = randomUUID();
    const stage = plan.isNursery
      ? StageType.Kindergarten
      : tpl.code === 'PHY' || tpl.code === 'CHM' || tpl.code === 'BIO'
        ? StageType.HighSchool
        : StageType.Primary;
    subjectRows.push({
      id,
      schoolId: school.id,
      code: `${tpl.code}-${plan.key.toUpperCase().slice(0, 3)}`,
      name: tpl.name,
      nameAr: tpl.nameAr,
      isDeleted: false,
    });
    subjects.push({ id, code: tpl.code, stage });
  }
  await prisma.subjects.createMany({ data: subjectRows });

  const teacherUsersRows: Array<Prisma.UsersCreateManyInput> = [];
  const teacherRows: Array<Prisma.TeachersCreateManyInput> = [];
  const teacherRecords: TeacherRecord[] = [];
  for (let i = 0; i < plan.targetTeachers; i++) {
    const userId = randomUUID();
    const teacherId = randomUUID();
    const female = rng.chance(0.52);
    teacherUsersRows.push({
      id: userId,
      schoolId: school.id,
      fullName: makeArabicName(rng, female),
      nameAr: makeArabicName(rng, female),
      email: emailFrom(plan.emailDomain, 'teacher', i + 1),
      phone: makeEgyptianMobile(rng),
      roleId: roleIds[RoleType.Teacher],
      passwordHash,
      status: rng.chance(0.03) ? UserStatus.Inactive : UserStatus.Active,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      backupCodes: [],
    });
    teacherRows.push({ id: teacherId, userId, schoolId: school.id, isDeleted: false });
    teacherRecords.push({ userId, teacherId, schoolId: school.id });
  }
  await createManyChunked((data) => prisma.users.createMany({ data }), teacherUsersRows, 600);
  await createManyChunked((data) => prisma.teachers.createMany({ data }), teacherRows, 600);

  const classSubjectRows: Array<Prisma.ClassSubjectsCreateManyInput> = [];
  const teacherSubjectRows: Array<Prisma.TeacherSubjectsCreateManyInput> = [];
  const timetableRows: Array<Prisma.TimetablesCreateManyInput> = [];
  const classSubjects: ClassSubjectRecord[] = [];
  const timetables: TimetableRecord[] = [];
  const teacherSubjectKeys = new Set<string>();

  for (const classRec of classRecords) {
    const allowedSubjects = subjects.filter((s) => {
      if (plan.isNursery) return true;
      if (classRec.stage === StageType.HighSchool) return true;
      if (classRec.stage === StageType.MiddleSchool) return s.code !== 'BIO';
      return !['PHY', 'CHM', 'BIO', 'GEO', 'HIS'].includes(s.code);
    });
    const subjectCount = plan.isNursery ? 4 : classRec.stage === StageType.HighSchool ? 8 : 6;
    const subset = rng.pickMany(allowedSubjects, Math.min(subjectCount, allowedSubjects.length));
    subset.forEach((subject, idx) => {
      const teacher =
        teacherRecords[(idx + rng.int(0, teacherRecords.length - 1)) % teacherRecords.length];
      classSubjectRows.push({
        id: randomUUID(),
        classId: classRec.id,
        schoolId: school.id,
        subjectId: subject.id,
        teacherId: teacher.userId,
      });
      classSubjects.push({
        classId: classRec.id,
        subjectId: subject.id,
        teacherUserId: teacher.userId,
      });
      const tsKey = `${teacher.userId}:${subject.id}`;
      if (!teacherSubjectKeys.has(tsKey)) {
        teacherSubjectKeys.add(tsKey);
        teacherSubjectRows.push({
          id: randomUUID(),
          teacherId: teacher.userId,
          subjectId: subject.id,
          schoolId: school.id,
          qualificationLevel: rng.pick(['Senior', 'Mid', 'Associate']),
          yearsOfExperience: rng.int(2, 16),
          isActive: true,
          isDeleted: false,
        });
      }
      const termId = termRows[rng.int(0, 2)].id;
      for (let session = 0; session < 2; session++) {
        const period = session + 1 + (idx % 3);
        const startHour = 8 + (period - 1);
        const timetableId = randomUUID();
        timetableRows.push({
          id: timetableId,
          schoolId: school.id,
          academicYearId: activeYearId,
          classId: classRec.id,
          subjectId: subject.id,
          teacherId: teacher.userId,
          ...(hasTimetableTermId ? { termId } : {}),
          dayOfWeek: rng.pick(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']),
          startTime: new Date(0, 0, 0, startHour, session === 0 ? 0 : 10),
          endTime: new Date(0, 0, 0, startHour, session === 0 ? 45 : 55),
          periodNumber: period,
          location: `Room ${rng.int(101, 330)}`,
          status: 'active',
        });
        timetables.push({
          id: timetableId,
          classId: classRec.id,
          subjectId: subject.id,
          teacherUserId: teacher.userId,
          termId,
        });
      }
    });
  }
  await createManyChunked((data) => prisma.classSubjects.createMany({ data }), classSubjectRows);
  await createManyChunked(
    (data) => prisma.teacherSubjects.createMany({ data }),
    teacherSubjectRows,
  );
  await createManyChunked((data) => prisma.timetables.createMany({ data }), timetableRows);

  return {
    plan,
    schoolId: school.id,
    referenceDate,
    adminUsers: adminUsersRows.map((u) => u.id as string),
    driverUsers: driverUsersRows.map((u) => u.id as string),
    staffUsers: staffUsersRows.map((u) => u.id as string),
    teacherUsers: teacherRecords,
    studentUsers: [],
    parentUsers: [],
    gradeLevels: gradeRecords,
    classes: classRecords,
    subjects,
    classSubjects,
    timetables,
    activeYearId,
    previousYearId,
    termIds: termRows.map((t) => t.id),
    classStudents: new Map(),
  };
}

export async function seedStudentsAndParents(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
  roleIds: Record<RoleType, string>,
  passwordHash: string,
): Promise<void> {
  const studentUserRows: Array<Prisma.UsersCreateManyInput> = [];
  const studentRows: Array<Prisma.StudentsCreateManyInput> = [];
  const enrollmentRows: Array<Prisma.StudentAcademicYearsCreateManyInput> = [];
  const classStudents = new Map<string, StudentRecord[]>();
  let serial = 1;

  for (const classRec of school.classes) {
    const [minSize, maxSize] = school.plan.classCapacityRange;
    const studentCount = rng.int(minSize, maxSize);
    const studentsForClass: StudentRecord[] = [];
    for (let i = 0; i < studentCount; i++) {
      const userId = randomUUID();
      const studentId = randomUUID();
      const female = rng.chance(0.48);
      const fullName = makeArabicName(rng, female);
      const status = rng.chance(0.03)
        ? StudentStatus.Inactive
        : rng.chance(0.015)
          ? StudentStatus.Suspended
          : StudentStatus.Active;
      studentUserRows.push({
        id: userId,
        schoolId: school.schoolId,
        fullName,
        nameAr: fullName,
        email: emailFrom(school.plan.emailDomain, 'student', serial),
        phone: makeEgyptianMobile(rng),
        roleId: roleIds[RoleType.Student],
        passwordHash,
        status: status === StudentStatus.Active ? UserStatus.Active : UserStatus.Inactive,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
        backupCodes: [],
      });
      studentRows.push({
        id: studentId,
        schoolId: school.schoolId,
        userId,
        classId: classRec.id,
        gradeLevelId: classRec.gradeLevelId,
        status,
        admissionStatus: 'enrolled',
        isDeleted: false,
      });
      enrollmentRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        studentId,
        academicYearId: school.activeYearId,
        gradeLevelId: classRec.gradeLevelId,
        classId: classRec.id,
        status,
        placementStatus: 'assigned',
      });
      const rec: StudentRecord = {
        userId,
        studentId,
        classId: classRec.id,
        gradeLevelId: classRec.gradeLevelId,
        schoolId: school.schoolId,
      };
      studentsForClass.push(rec);
      school.studentUsers.push(rec);
      serial++;
    }
    classStudents.set(classRec.id, studentsForClass);
  }
  school.classStudents = classStudents;
  await createManyChunked((data) => prisma.users.createMany({ data }), studentUserRows, 800);
  await createManyChunked((data) => prisma.students.createMany({ data }), studentRows, 800);
  await createManyChunked((data) => prisma.studentAcademicYears.createMany({ data }), enrollmentRows, 800);

  const parentUserRows: Array<Prisma.UsersCreateManyInput> = [];
  const parentRows: Array<Prisma.ParentsCreateManyInput> = [];
  const parentStudentRows: Array<Prisma.ParentStudentsCreateManyInput> = [];
  const allStudents = [...school.studentUsers];
  let studentIndex = 0;
  let parentSerial = 1;

  while (studentIndex < allStudents.length) {
    const familySize = weightedIndex(rng, [0.68, 0.25, 0.07]) + 1;
    const familyStudents = allStudents.slice(studentIndex, studentIndex + familySize);
    studentIndex += familyStudents.length;
    const parentCount = rng.chance(0.82) ? 2 : 1;
    const parentUserIds: string[] = [];
    for (let p = 0; p < parentCount; p++) {
      const female = p === 1;
      const parentUserId = randomUUID();
      const parentName = makeArabicName(rng, female);
      parentUserIds.push(parentUserId);
      parentUserRows.push({
        id: parentUserId,
        schoolId: school.schoolId,
        fullName: parentName,
        nameAr: parentName,
        email: emailFrom(school.plan.emailDomain, 'parent', parentSerial),
        phone: makeEgyptianMobile(rng),
        roleId: roleIds[RoleType.Parent],
        passwordHash,
        status: rng.chance(0.025) ? UserStatus.Locked : UserStatus.Active,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
        backupCodes: [],
      });
      parentRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        userId: parentUserId,
        relationship: p === 0 ? 'Father' : 'Mother',
        isDeleted: false,
      });
      school.parentUsers.push({ userId: parentUserId, schoolId: school.schoolId });
      parentSerial++;
    }
    for (const student of familyStudents) {
      for (const parentUserId of parentUserIds) {
        parentStudentRows.push({
          id: randomUUID(),
          schoolId: school.schoolId,
          parentId: parentUserId,
          studentId: student.studentId,
          relationship: parentUserId === parentUserIds[0] ? 'Father' : 'Mother',
        });
      }
    }
  }

  await createManyChunked((data) => prisma.users.createMany({ data }), parentUserRows, 800);
  await createManyChunked((data) => prisma.parents.createMany({ data }), parentRows, 800);
  // The development database still contains a legacy parentStudents table
  // shape that makes Prisma createMany generate an invalid `existing.id`
  // reference. Individual inserts use the mapped `_id` column correctly and
  // keep this seed path safe without changing the production schema.
  for (const parentStudent of parentStudentRows) {
    await prisma.parentStudents.create({ data: parentStudent });
  }
}

export async function seedAllSchoolCores(
  prisma: PrismaClient,
  rng: Rng,
  roleIds: Record<RoleType, string>,
  passwordHash: string,
  referenceDate: Date,
): Promise<SchoolRuntime[]> {
  const contexts: SchoolRuntime[] = [];
  for (const plan of SCHOOL_PLANS) {
    const ctx = await seedSchoolCore(prisma, rng, plan, roleIds, passwordHash, referenceDate);
    await seedStudentsAndParents(prisma, rng, ctx, roleIds, passwordHash);
    contexts.push(ctx);
  }
  return contexts;
}
