import {
  EmailDomainPolicy,
  PrismaClient,
  RoleType,
  UserStatus,
  SchoolStatus,
  SchoolType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Seed Script - بيانات كاملة للتجربة
 * - Super Admins (مش مربوطين بمدارس)
 * - 3 مدارس مع schemas منفصلة
 * - فصول، طلاب، معلمين، أولياء أمور لكل مدرسة
 */

// ===============================================
// 1. ENUMS & CONSTANTS
// ===============================================

const ROLES = {
  SUPER_ADMIN: 'Superadmin',
  ADMIN: 'Admin',
  PRINCIPAL: 'Manager',
  TEACHER: 'Teacher',
  STUDENT: 'Student',
  PARENT: 'Parent',
};

const PERMISSIONS = [
  // Schools
  { name: 'VIEW_SCHOOLS', description: 'View schools' },
  { name: 'CREATE_SCHOOLS', description: 'Create schools' },
  { name: 'UPDATE_SCHOOLS', description: 'Update schools' },
  { name: 'DELETE_SCHOOLS', description: 'Delete schools' },

  // Users
  { name: 'VIEW_USERS', description: 'View users' },
  { name: 'CREATE_USERS', description: 'Create users' },
  { name: 'UPDATE_USERS', description: 'Update users' },
  { name: 'DELETE_USERS', description: 'Delete users' },

  // Uploads
  { name: 'uploads:read', description: 'Read authorized upload metadata and content' },
  { name: 'uploads:upload', description: 'Upload files within the active school scope' },
  { name: 'uploads:manage', description: 'Manage uploads within the active school scope' },
  { name: 'uploads:restore', description: 'Restore deleted uploads' },
  { name: 'uploads:hard-delete', description: 'Permanently delete uploads and storage objects' },

  // Students
  { name: 'VIEW_STUDENTS', description: 'View students' },
  { name: 'CREATE_STUDENTS', description: 'Create students' },
  { name: 'UPDATE_STUDENTS', description: 'Update students' },
  { name: 'DELETE_STUDENTS', description: 'Delete students' },

  // Teachers
  { name: 'VIEW_TEACHERS', description: 'View teachers' },
  { name: 'CREATE_TEACHERS', description: 'Create teachers' },
  { name: 'UPDATE_TEACHERS', description: 'Update teachers' },
  { name: 'DELETE_TEACHERS', description: 'Delete teachers' },

  // Classes
  { name: 'VIEW_CLASSES', description: 'View classes' },
  { name: 'CREATE_CLASSES', description: 'Create classes' },
  { name: 'UPDATE_CLASSES', description: 'Update classes' },
  { name: 'DELETE_CLASSES', description: 'Delete classes' },

  // Grades
  { name: 'VIEW_GRADES', description: 'View grades' },
  { name: 'CREATE_GRADES', description: 'Create grades' },
  { name: 'UPDATE_GRADES', description: 'Update grades' },
  { name: 'DELETE_GRADES', description: 'Delete grades' },

  // Attendance
  { name: 'VIEW_ATTENDANCE', description: 'View attendance' },
  { name: 'MARK_ATTENDANCE', description: 'Mark attendance' },

  // Reports
  { name: 'VIEW_REPORTS', description: 'View reports' },
  { name: 'GENERATE_REPORTS', description: 'Generate reports' },

  // Complaints
  { name: 'complaints:create', description: 'Submit complaints' },
  { name: 'complaints:view-own', description: 'View own complaints' },
  { name: 'complaints:view', description: 'View school complaints' },
  { name: 'complaints:manage', description: 'Manage complaint workflow' },
  { name: 'complaints:respond', description: 'Post public complaint responses' },
  { name: 'complaints:internal-note', description: 'Add internal complaint notes' },

  // Partner management
  { name: 'partners:create', description: 'Create partners' },
  { name: 'partners:view', description: 'View partners' },
  { name: 'partners:manage', description: 'Manage partner lifecycle' },
  { name: 'partners:approve', description: 'Approve partners' },
  { name: 'partners:documents:view', description: 'View partner documents' },
  { name: 'partners:documents:manage', description: 'Manage partner documents' },
  { name: 'partners:offers:view', description: 'View partner offers' },
  { name: 'partners:offers:manage', description: 'Manage partner offers' },
  { name: 'partners:offers:approve', description: 'Approve partner offers' },
  { name: 'partners:redemptions:view', description: 'View partner redemptions' },
  { name: 'partners:redemptions:validate', description: 'Validate partner redemptions' },
  { name: 'partners:redemptions:reverse', description: 'Reverse partner redemptions' },
  { name: 'partners:history:view', description: 'View partner history' },
  { name: 'partners:settlements:view', description: 'View partner settlements' },
  { name: 'partners:settlements:calculate', description: 'Calculate partner settlements' },
  { name: 'partners:settlements:approve', description: 'Approve partner settlements' },
  { name: 'partners:settlements:pay', description: 'Pay partner settlements' },
  { name: 'partners:settlements:reverse', description: 'Reverse partner settlements' },
  { name: 'partners:self:view', description: 'View own Partner profile' },
  { name: 'partners:self:dashboard:view', description: 'View own Partner dashboard' },
  { name: 'partners:self:offers:view', description: 'View own Partner offers' },
  { name: 'partners:self:redemptions:view', description: 'View own Partner redemptions' },
  { name: 'partners:self:redemptions:validate', description: 'Validate own Partner redemptions' },
  { name: 'partners:self:settlements:view', description: 'View own Partner settlements' },

  // Finance foundation
  { name: 'finance:accounts:read', description: 'View the school chart of accounts' },
  { name: 'finance:accounts:manage', description: 'Manage the school chart of accounts' },
  { name: 'finance:periods:read', description: 'View financial periods' },
  { name: 'finance:periods:manage', description: 'Open and close financial periods' },
  { name: 'finance:periods:reopen', description: 'Reopen closed financial periods' },
  { name: 'finance:mappings:read', description: 'View finance account mappings' },
  { name: 'finance:mappings:manage', description: 'Manage finance account mappings' },
  { name: 'finance:readiness:read', description: 'View finance readiness and health' },
  { name: 'finance:manual-journals:post', description: 'Post manual accounting journals' },
  { name: 'finance:opening-balances:post', description: 'Post opening balance journals' },
  { name: 'finance:reports:read', description: 'View ledger-backed financial reports' },
  { name: 'finance:journals:read', description: 'View posted journals' },
  { name: 'finance:reconciliation:read', description: 'View finance reconciliation findings' },
  { name: 'finance:reconciliation:apply', description: 'Apply safe deterministic reconciliation repairs' },
  { name: 'finance:currency-resolution:read', description: 'View historical finance currency findings' },
  { name: 'finance:currency-resolution:manage', description: 'Resolve historical finance currency findings' },
];

// ===============================================
// 2. HELPER FUNCTIONS
// ===============================================

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

function log(message: string, data?: any) {
  console.log(`\n✅ ${message}`);
  if (data) console.log(data);
}

// ===============================================
// 3. SEED ROLES & PERMISSIONS
// ===============================================

async function seedRolesAndPermissions() {
  log('🔐 Creating Roles & Permissions...');

  // Create Permissions
  const createdPermissions: any[] = [];
  for (const perm of PERMISSIONS) {
    const permission = await prisma.permissions.upsert({
      where: { name: perm.name },
      update: {},
      create: perm,
    });
    createdPermissions.push(permission);
  }
  for (const category of [
    ['Academic', 'أكاديمي'],
    ['Behavior', 'سلوك وانضباط'],
    ['Fees', 'مصروفات وحسابات'],
    ['Transport', 'النقل'],
    ['Other', 'أخرى'],
  ]) {
    const exists = await prisma.complaintCategories.findFirst({
      where: { schoolId: null, name: category[0] },
    });
    if (!exists)
      await prisma.complaintCategories.create({
        data: { schoolId: null, name: category[0], nameAr: category[1] },
      });
  }

  // Create Roles
  const roles: Array<{
    name: RoleType;
    description: string;
    isSystem: boolean;
  }> = [
    {
      name: RoleType.Superadmin,
      description: 'Super Administrator - Full Access',
      isSystem: true,
    },
    {
      name: RoleType.Admin,
      description: 'School Administrator',
      isSystem: true,
    },
    {
      name: RoleType.Manager,
      description: 'School Principal/Manager',
      isSystem: true,
    },
    { name: RoleType.Teacher, description: 'Teacher', isSystem: true },
    { name: RoleType.Student, description: 'Student', isSystem: true },
    { name: RoleType.Parent, description: 'Parent/Guardian', isSystem: true },
    { name: RoleType.Partner, description: 'Partner account', isSystem: true },
    { name: RoleType.ITSupport, description: 'IT Support', isSystem: true },
    { name: RoleType.ITSchool, description: 'School IT', isSystem: true },
    { name: RoleType.HR, description: 'Human Resources', isSystem: true },
    { name: RoleType.Staff, description: 'Staff', isSystem: true },
    { name: RoleType.Guest, description: 'Guest', isSystem: true },
    { name: RoleType.Librarian, description: 'Librarian', isSystem: true },
    { name: RoleType.Accountant, description: 'Accountant', isSystem: true },
    { name: RoleType.Nurse, description: 'Nurse', isSystem: true },
    { name: RoleType.CafeteriaStaff, description: 'Cafeteria Staff', isSystem: true },
    { name: RoleType.BusDriver, description: 'Bus Driver', isSystem: true },
    { name: RoleType.Counselor, description: 'Counselor', isSystem: true },
    { name: RoleType.Receptionist, description: 'Receptionist', isSystem: true },
    { name: RoleType.Security, description: 'Security', isSystem: true },
    { name: RoleType.Auditor, description: 'Auditor', isSystem: true },
    { name: RoleType.Developer, description: 'Developer', isSystem: true },
    { name: RoleType.Other, description: 'Other', isSystem: true },
  ];

  const createdRoles: Record<string, any> = {};
  for (const role of roles) {
    const createdRole = await prisma.roles.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
    createdRoles[role.name] = createdRole;
  }

  log('Created Roles:', Object.keys(createdRoles));
  log('Created Permissions:', createdPermissions.length);

  return { roles: createdRoles, permissions: createdPermissions };
}

// ===============================================
// 4. SEED SUPER ADMINS
// ===============================================

async function seedSuperAdmins(roles: any, permissions: any[]) {
  log('👑 Creating Super Admins (No School)...');

  const superAdminRole = roles['Superadmin'];
  const passwordHash = await hashPassword('admin123');

  const superAdmins = [
    {
      fullName: 'Super Admin',
      email: 'superadmin@smartschool.com',
      phone: '+201000000001',
      roleId: superAdminRole.id,
      passwordHash,
      status: UserStatus.Active,
      mustChangePassword: false,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
    {
      fullName: 'System Administrator',
      email: 'sysadmin@smartschool.com',
      phone: '+201000000002',
      roleId: superAdminRole.id,
      passwordHash,
      status: UserStatus.Active,
      mustChangePassword: false,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
  ];

  const createdAdmins: any[] = [];
  for (const admin of superAdmins) {
    const user = await prisma.users.create({
      data: admin,
    });

    // Grant all permissions
    for (const perm of permissions) {
      await prisma.userPermissions.create({
        data: {
          userId: user.id,
          permissionId: perm.id,
          granted: true,
        },
      });
    }

    createdAdmins.push(user);
  }

  log(
    'Created Super Admins:',
    createdAdmins.map((u) => u.email),
  );
  return createdAdmins;
}

async function grantPermissionsToUser(userId: string, permissions: Array<{ id: string }>) {
  for (const perm of permissions) {
    await prisma.userPermissions.create({
      data: {
        userId,
        permissionId: perm.id,
        granted: true,
      },
    });
  }
}

// ===============================================
// 5. SEED SCHOOLS
// ===============================================

async function seedSchools() {
  log('🏫 Creating Schools...');

  const schools = [
    {
      name: 'International School of Cairo',
      nameAr: 'المدرسة الدولية بالقاهرة',
      code: 'ISC001',
      currency: 'EGP',
      type: SchoolType.Private,
      address: '123 Nile St, Cairo, Egypt',
      phone: '+20212345678',
      email: 'info@iscairo.edu.eg',
      website: 'https://iscairo.edu.eg',
      status: SchoolStatus.Active,
      establishedDate: new Date('2010-09-01'),
    },
    {
      name: 'British International School',
      nameAr: 'المدرسة البريطانية الدولية',
      code: 'BIS002',
      currency: 'EGP',
      type: SchoolType.Private,
      address: '456 Pyramids Rd, Giza, Egypt',
      phone: '+20212345679',
      email: 'info@bisgiza.edu.eg',
      website: 'https://bisgiza.edu.eg',
      status: SchoolStatus.Active,
      establishedDate: new Date('2008-09-01'),
    },
    {
      name: 'American Academy',
      nameAr: 'الأكاديمية الأمريكية',
      code: 'AA003',
      currency: 'EGP',
      type: SchoolType.Private,
      address: '789 Alexandria Rd, Alex, Egypt',
      phone: '+20212345680',
      email: 'info@americanacademy.edu.eg',
      website: 'https://americanacademy.edu.eg',
      status: SchoolStatus.Active,
      establishedDate: new Date('2012-09-01'),
    },
  ];

  const createdSchools: any[] = [];
  for (const school of schools) {
    // Destructure code out to avoid sending it to Prisma
    const { code, ...schoolData } = school;
    const created = await prisma.schools.create({
      data: schoolData,
    });
    const domain = schoolData.email?.split('@')[1]?.toLowerCase();
    await prisma.schoolSettings.upsert({
      where: { schoolId: created.id },
      update: {
        emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
        enforceForSchoolUsers: true,
      },
      create: {
        schoolId: created.id,
        currency: created.currency,
        emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
        enforceForSchoolUsers: true,
      },
    });
    if (domain) {
      await prisma.schoolEmailDomains.upsert({
        where: {
          schoolId_domain: {
            schoolId: created.id,
            domain,
          },
        },
        update: { isPrimary: true, isActive: true },
        create: {
          schoolId: created.id,
          domain,
          isPrimary: true,
          isActive: true,
        },
      });
    }
    // Add code back to the object for subsequent seed functions
    createdSchools.push({ ...created, code });
  }

  log(
    'Created Schools:',
    createdSchools.map((s) => s.name),
  );
  return createdSchools;
}

// ===============================================
// 6. SEED ACADEMIC YEARS
// ===============================================

async function seedAcademicYears(schools: any[]) {
  log('📅 Creating Academic Years...');

  const academicYears: any[] = [];
  for (const school of schools) {
    const year = await prisma.academicYears.create({
      data: {
        schoolId: school.id,
        name: '2024-2025',
        startDate: new Date('2024-09-01'),
        endDate: new Date('2025-06-30'),
      },
    });
    academicYears.push(year);
  }

  log('Created Academic Years:', academicYears.length);
  return academicYears;
}

// ===============================================
// 7. SEED GRADE LEVELS
// ===============================================

async function seedGradeLevels(schools: any[]) {
  log('🎓 Creating Grade Levels...');

  const grades = [
    { name: 'Grade 1', nameAr: 'الصف الأول', code: 'G01', stage: 'Primary', order: 1 },
    { name: 'Grade 2', nameAr: 'الصف الثاني', code: 'G02', stage: 'Primary', order: 2 },
    { name: 'Grade 3', nameAr: 'الصف الثالث', code: 'G03', stage: 'Primary', order: 3 },
    { name: 'Grade 4', nameAr: 'الصف الرابع', code: 'G04', stage: 'Primary', order: 4 },
    { name: 'Grade 5', nameAr: 'الصف الخامس', code: 'G05', stage: 'Primary', order: 5 },
    { name: 'Grade 6', nameAr: 'الصف السادس', code: 'G06', stage: 'Primary', order: 6 },
    { name: 'Grade 7', nameAr: 'الصف السابع', code: 'G07', stage: 'Middle', order: 7 },
    { name: 'Grade 8', nameAr: 'الصف الثامن', code: 'G08', stage: 'Middle', order: 8 },
    { name: 'Grade 9', nameAr: 'الصف التاسع', code: 'G09', stage: 'Middle', order: 9 },
    { name: 'Grade 10', nameAr: 'الصف العاشر', code: 'G10', stage: 'High', order: 10 },
    { name: 'Grade 11', nameAr: 'الصف الحادي عشر', code: 'G11', stage: 'High', order: 11 },
    { name: 'Grade 12', nameAr: 'الصف الثاني عشر', code: 'G12', stage: 'High', order: 12 },
  ];

  const allGradeLevels: any = {};
  for (const school of schools) {
    allGradeLevels[school.id] = [];
    for (const grade of grades) {
      const created = await prisma.gradeLevels.create({
        data: {
          name: grade.name,
          nameAr: grade.nameAr,
          code: grade.code,
          stage: grade.stage as any, // Type assertion for seed data
          displayOrder: grade.order,
          schoolId: school.id,
        },
      });
      allGradeLevels[school.id].push(created);
    }
  }

  log('Created Grade Levels per school:', grades.length);
  return allGradeLevels;
}

// ===============================================
// 8. SEED SUBJECTS
// ===============================================

async function seedSubjects(schools: any[]) {
  log('📚 Creating Subjects...');

  const subjects = [
    { name: 'Mathematics', nameAr: 'الرياضيات', code: 'MATH' },
    { name: 'English', nameAr: 'اللغة الإنجليزية', code: 'ENG' },
    { name: 'Arabic', nameAr: 'اللغة العربية', code: 'AR' },
    { name: 'Science', nameAr: 'العلوم', code: 'SCI' },
    { name: 'History', nameAr: 'التاريخ', code: 'HIST' },
    { name: 'Geography', nameAr: 'الجغرافيا', code: 'GEO' },
    { name: 'Physics', nameAr: 'الفيزياء', code: 'PHY' },
    { name: 'Chemistry', nameAr: 'الكيمياء', code: 'CHEM' },
    { name: 'Biology', nameAr: 'الأحياء', code: 'BIO' },
    { name: 'Computer Science', nameAr: 'الحاسب الآلي', code: 'CS' },
  ];

  const allSubjects: any = {};
  for (const school of schools) {
    allSubjects[school.id] = [];
    for (const subject of subjects) {
      const created = await prisma.subjects.create({
        data: {
          ...subject,
          schoolId: school.id,
        },
      });
      allSubjects[school.id].push(created);
    }
  }

  log('Created Subjects per school:', subjects.length);
  return allSubjects;
}

// ===============================================
// 9. SEED CLASSES
// ===============================================

async function seedClasses(schools: any[], gradeLevels: any, academicYears: any[]) {
  log('🏛️ Creating Classes...');

  const allClasses: any = {};

  for (let i = 0; i < schools.length; i++) {
    const school = schools[i];
    const schoolGrades = gradeLevels[school.id];
    const academicYear = academicYears[i];

    allClasses[school.id] = [];

    // Create 2 classes per grade
    for (const grade of schoolGrades) {
      for (let classNum = 1; classNum <= 2; classNum++) {
        const className = `${grade.name} - Class ${classNum}`;
        const created = await prisma.classes.create({
          data: {
            name: className,
            schoolId: school.id,
            gradeLevelId: grade.id,
          },
        });
        allClasses[school.id].push(created);
      }
    }
  }

  log('Created Classes per school:', allClasses[schools[0].id].length);
  return allClasses;
}

// ===============================================
// 10. SEED SCHOOL ADMINS & PRINCIPALS
// ===============================================

async function seedSchoolAdmins(schools: any[], roles: any, permissions: any[]) {
  log('👨‍💼 Creating School Admins & Principals...');

  const passwordHash = await hashPassword('admin123');
  const admins: any[] = [];

  for (const school of schools) {
    // Principal
    const principal = await prisma.users.create({
      data: {
        fullName: `${school.name} Principal`,
        email: `principal@${school.code.toLowerCase()}.edu.eg`,
        phone: `+2010${Math.floor(Math.random() * 10000000)}`,
        schoolId: school.id,
        roleId: roles['Manager'].id,
        passwordHash,
        status: UserStatus.Active,
        mustChangePassword: false,
        emailVerified: true,
      },
    });

    await grantPermissionsToUser(principal.id, permissions);

    // Admin
    const admin = await prisma.users.create({
      data: {
        fullName: `${school.name} Admin`,
        email: `admin@${school.code.toLowerCase()}.edu.eg`,
        phone: `+2010${Math.floor(Math.random() * 10000000)}`,
        schoolId: school.id,
        roleId: roles['Admin'].id,
        passwordHash,
        status: UserStatus.Active,
        mustChangePassword: false,
        emailVerified: true,
      },
    });

    await grantPermissionsToUser(admin.id, permissions);

    admins.push({ principal, admin });
  }

  log('Created Admins per school:', admins.length);
  return admins;
}

// ===============================================
// 11. SEED TEACHERS
// ===============================================

async function seedTeachers(schools: any[], roles: any, subjects: any) {
  log('👨‍🏫 Creating Teachers...');

  const passwordHash = await hashPassword('teacher123');
  const allTeachers: any = {};

  const firstNames = ['Ahmed', 'Mohamed', 'Sara', 'Fatma', 'Ali', 'Nour', 'Hana', 'Omar'];
  const lastNames = ['Hassan', 'Ali', 'Ibrahim', 'Mohamed', 'Youssef', 'Mahmoud'];

  for (const school of schools) {
    allTeachers[school.id] = [];
    const schoolSubjects = subjects[school.id];

    // Create 2 teachers per subject
    for (const subject of schoolSubjects) {
      for (let i = 0; i < 2; i++) {
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const fullName = `${firstName} ${lastName}`;

        const user = await prisma.users.create({
          data: {
            fullName,
            email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${school.code.toLowerCase()}.edu.eg`,
            phone: `+2010${Math.floor(Math.random() * 10000000)}`,
            schoolId: school.id,
            roleId: roles['Teacher'].id,
            passwordHash,
            mustChangePassword: false,
            status: UserStatus.Active,
            emailVerified: true,
          },
        });

        const teacher = await prisma.teachers.create({
          data: {
            userId: user.id,
            schoolId: school.id,
          },
        });

        allTeachers[school.id].push({ user, teacher, subject });
      }
    }
  }

  log('Created Teachers per school:', allTeachers[schools[0].id].length);
  return allTeachers;
}

// ===============================================
// 12. SEED STUDENTS & PARENTS
// ===============================================

async function seedStudentsAndParents(schools: any[], classes: any, roles: any, academicYears: any[]) {
  log('👨‍🎓 Creating Students & Parents...');

  const studentPasswordHash = await hashPassword('student123');
  const parentPasswordHash = await hashPassword('parent123');

  const studentFirstNames = [
    'Ahmed',
    'Mohamed',
    'Ali',
    'Omar',
    'Youssef',
    'Sara',
    'Fatma',
    'Nour',
    'Hana',
    'Malak',
    'Hassan',
    'Khaled',
    'Amr',
    'Dina',
    'Aya',
  ];

  const lastNames = ['Hassan', 'Ali', 'Ibrahim', 'Mohamed', 'Youssef', 'Mahmoud', 'Samy', 'Farid'];

  const allStudents: any = {};

  for (const school of schools) {
    allStudents[school.id] = [];
    const schoolClasses = classes[school.id];
    const academicYear = academicYears.find((year) => year.schoolId === school.id);
    if (!academicYear) throw new Error(`Missing academic year for school ${school.id}`);

    // Create 15 students per class
    for (const classObj of schoolClasses) {
      for (let i = 0; i < 15; i++) {
        const firstName = studentFirstNames[Math.floor(Math.random() * studentFirstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const fullName = `${firstName} ${lastName}`;
        const studentEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.s${i}@${school.code.toLowerCase()}.edu.eg`;

        // Create Student User
        const studentUser = await prisma.users.create({
          data: {
            fullName,
            email: studentEmail,
            phone: `+2011${Math.floor(Math.random() * 10000000)}`,
            schoolId: school.id,
            roleId: roles['Student'].id,
            passwordHash: studentPasswordHash,
            mustChangePassword: false,
            status: UserStatus.Active,
            emailVerified: true,
          },
        });

        // Create Student Profile
        const student = await prisma.students.create({
          data: {
            userId: studentUser.id,
            schoolId: school.id,
            classId: classObj.id,
            gradeLevelId: classObj.gradeLevelId,
            admissionStatus: 'enrolled',
          },
        });
        await prisma.studentAcademicYears.create({
          data: { studentId: student.id, schoolId: school.id, academicYearId: academicYear.id, gradeLevelId: classObj.gradeLevelId, classId: classObj.id, status: 'Active', placementStatus: 'assigned' },
        });

        // Create Parent User
        const parentFullName = `${firstName} ${lastName} (Parent)`;
        const parentEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.p${i}@${school.code.toLowerCase()}.edu.eg`;

        const parentUser = await prisma.users.create({
          data: {
            fullName: parentFullName,
            email: parentEmail,
            phone: `+2012${Math.floor(Math.random() * 10000000)}`,
            schoolId: school.id,
            roleId: roles['Parent'].id,
            passwordHash: parentPasswordHash,
            mustChangePassword: false,
            status: UserStatus.Active,
            emailVerified: true,
          },
        });

        // Create Parent Profile
        const parent = await prisma.parents.create({
          data: {
            userId: parentUser.id,
            schoolId: school.id,
          },
        });

        // Link Parent to Student
        await prisma.parentStudents.create({
          data: {
            parentId: parent.id,
            studentId: student.id,
            relationship: 'Father',
          },
        });

        allStudents[school.id].push({
          student,
          parent,
          studentUser,
          parentUser,
        });
      }
    }
  }

  log('Created Students per school:', allStudents[schools[0].id].length);
  return allStudents;
}

// ===============================================
// MAIN SEED FUNCTION
// ===============================================

async function main() {
  console.log('🌱 Starting Database Seeding...\n');

  try {
    // 0. Cleanup Existing Data
    console.log('🗑️ Cleaning up existing data...');
    // Order matters due to FK constraints
    await prisma.timetables.deleteMany();
    await prisma.gradeLevels.deleteMany(); // gradeLevels is used by students
    await prisma.parentStudents.deleteMany();
    await prisma.parents.deleteMany();
    await prisma.students.deleteMany();
    await prisma.teachers.deleteMany();
    await prisma.classes.deleteMany();
    await prisma.subjects.deleteMany();
    await prisma.academicYears.deleteMany();
    // Delete non-system users
    await prisma.users.deleteMany({
      where: {
        email: {
          notIn: ['superadmin@smartschool.com', 'sysadmin@smartschool.com'],
        },
      },
    });
    // System users check (if we want to clear them too, uncomment both lines below)
    await prisma.userPermissions.deleteMany();
    await prisma.users.deleteMany();

    await prisma.schools.deleteMany();
    console.log('✅ Cleanup complete\n');

    // 1. Roles & Permissions
    const { roles, permissions } = await seedRolesAndPermissions();

    // 2. Super Admins
    await seedSuperAdmins(roles, permissions);

    // 3. Schools
    const schools = await seedSchools();

    // 4. Academic Years
    const academicYears = await seedAcademicYears(schools);

    // 5. Grade Levels
    const gradeLevels = await seedGradeLevels(schools);

    // 6. Subjects
    const subjects = await seedSubjects(schools);

    // 7. Classes
    const classes = await seedClasses(schools, gradeLevels, academicYears);

    // 8. School Admins
    await seedSchoolAdmins(schools, roles, permissions);

    // 9. Teachers
    await seedTeachers(schools, roles, subjects);

    // 10. Students & Parents
    await seedStudentsAndParents(schools, classes, roles, academicYears);

    console.log('\n\n✅ ✅ ✅ Database Seeding Completed Successfully! ✅ ✅ ✅\n');
    console.log('📊 Summary:');
    console.log('  - Super Admins: 2');
    console.log('  - Schools: 3');
    console.log('  - Classes per school: ~24');
    console.log('  - Teachers per school: ~20');
    console.log('  - Students per school: ~360');
    console.log('  - Parents per school: ~360');
    console.log('\n🔐 Login Credentials:');
    console.log('  Super Admin:');
    console.log('    Email: superadmin@smartschool.com');
    console.log('    Password: admin123');
    console.log('\n  School Admin (ISC001):');
    console.log('    Email: admin@isc001.edu.eg');
    console.log('    Password: admin123');
    console.log('\n  Teacher:');
    console.log('    Check database for teacher emails');
    console.log('    Password: teacher123');
    console.log('\n  Student:');
    console.log('    Check database for student emails');
    console.log('    Password: student123');
    console.log('\n  Parent:');
    console.log('    Check database for parent emails');
    console.log('    Password: parent123\n');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  }
}

// ===============================================
// RUN SEED
// ===============================================

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
