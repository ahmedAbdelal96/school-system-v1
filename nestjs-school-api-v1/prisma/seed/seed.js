"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
const prisma = new client_1.PrismaClient();
const ROLES = {
    SUPER_ADMIN: 'Superadmin',
    ADMIN: 'Admin',
    PRINCIPAL: 'Manager',
    TEACHER: 'Teacher',
    STUDENT: 'Student',
    PARENT: 'Parent',
};
const PERMISSIONS = [
    { name: 'VIEW_SCHOOLS', description: 'View schools' },
    { name: 'CREATE_SCHOOLS', description: 'Create schools' },
    { name: 'UPDATE_SCHOOLS', description: 'Update schools' },
    { name: 'DELETE_SCHOOLS', description: 'Delete schools' },
    { name: 'VIEW_USERS', description: 'View users' },
    { name: 'CREATE_USERS', description: 'Create users' },
    { name: 'UPDATE_USERS', description: 'Update users' },
    { name: 'DELETE_USERS', description: 'Delete users' },
    { name: 'VIEW_STUDENTS', description: 'View students' },
    { name: 'CREATE_STUDENTS', description: 'Create students' },
    { name: 'UPDATE_STUDENTS', description: 'Update students' },
    { name: 'DELETE_STUDENTS', description: 'Delete students' },
    { name: 'VIEW_TEACHERS', description: 'View teachers' },
    { name: 'CREATE_TEACHERS', description: 'Create teachers' },
    { name: 'UPDATE_TEACHERS', description: 'Update teachers' },
    { name: 'DELETE_TEACHERS', description: 'Delete teachers' },
    { name: 'VIEW_CLASSES', description: 'View classes' },
    { name: 'CREATE_CLASSES', description: 'Create classes' },
    { name: 'UPDATE_CLASSES', description: 'Update classes' },
    { name: 'DELETE_CLASSES', description: 'Delete classes' },
    { name: 'VIEW_GRADES', description: 'View grades' },
    { name: 'CREATE_GRADES', description: 'Create grades' },
    { name: 'UPDATE_GRADES', description: 'Update grades' },
    { name: 'DELETE_GRADES', description: 'Delete grades' },
    { name: 'VIEW_ATTENDANCE', description: 'View attendance' },
    { name: 'MARK_ATTENDANCE', description: 'Mark attendance' },
    { name: 'VIEW_REPORTS', description: 'View reports' },
    { name: 'GENERATE_REPORTS', description: 'Generate reports' },
];
async function hashPassword(password) {
    return bcrypt.hash(password, 10);
}
function log(message, data) {
    console.log(`\n✅ ${message}`);
    if (data)
        console.log(data);
}
async function seedRolesAndPermissions() {
    log('🔐 Creating Roles & Permissions...');
    const createdPermissions = [];
    for (const perm of PERMISSIONS) {
        const permission = await prisma.permissions.upsert({
            where: { name: perm.name },
            update: {},
            create: perm,
        });
        createdPermissions.push(permission);
    }
    const roles = [
        {
            name: client_1.RoleType.Superadmin,
            description: 'Super Administrator - Full Access',
            isSystem: true,
        },
        {
            name: client_1.RoleType.Admin,
            description: 'School Administrator',
            isSystem: true,
        },
        {
            name: client_1.RoleType.Manager,
            description: 'School Principal/Manager',
            isSystem: true,
        },
        { name: client_1.RoleType.Teacher, description: 'Teacher', isSystem: true },
        { name: client_1.RoleType.Student, description: 'Student', isSystem: true },
        { name: client_1.RoleType.Parent, description: 'Parent/Guardian', isSystem: true },
    ];
    const createdRoles = {};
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
async function seedSuperAdmins(roles, permissions) {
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
            status: client_1.UserStatus.Active,
            emailVerified: true,
            emailVerifiedAt: new Date(),
        },
        {
            fullName: 'System Administrator',
            email: 'sysadmin@smartschool.com',
            phone: '+201000000002',
            roleId: superAdminRole.id,
            passwordHash,
            status: client_1.UserStatus.Active,
            emailVerified: true,
            emailVerifiedAt: new Date(),
        },
    ];
    const createdAdmins = [];
    for (const admin of superAdmins) {
        const user = await prisma.users.create({
            data: admin,
        });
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
    log('Created Super Admins:', createdAdmins.map((u) => u.email));
    return createdAdmins;
}
async function seedSchools() {
    log('🏫 Creating Schools...');
    const schools = [
        {
            name: 'International School of Cairo',
            nameAr: 'المدرسة الدولية بالقاهرة',
            code: 'ISC001',
            type: client_1.SchoolType.Private,
            address: '123 Nile St, Cairo, Egypt',
            phone: '+20212345678',
            email: 'info@iscairo.edu.eg',
            website: 'https://iscairo.edu.eg',
            status: client_1.SchoolStatus.Active,
            establishedDate: new Date('2010-09-01'),
        },
        {
            name: 'British International School',
            nameAr: 'المدرسة البريطانية الدولية',
            code: 'BIS002',
            type: client_1.SchoolType.Private,
            address: '456 Pyramids Rd, Giza, Egypt',
            phone: '+20212345679',
            email: 'info@bisgiza.edu.eg',
            website: 'https://bisgiza.edu.eg',
            status: client_1.SchoolStatus.Active,
            establishedDate: new Date('2008-09-01'),
        },
        {
            name: 'American Academy',
            nameAr: 'الأكاديمية الأمريكية',
            code: 'AA003',
            type: client_1.SchoolType.Private,
            address: '789 Alexandria Rd, Alex, Egypt',
            phone: '+20212345680',
            email: 'info@americanacademy.edu.eg',
            website: 'https://americanacademy.edu.eg',
            status: client_1.SchoolStatus.Active,
            establishedDate: new Date('2012-09-01'),
        },
    ];
    const createdSchools = [];
    for (const school of schools) {
        const created = await prisma.schools.create({
            data: school,
        });
        createdSchools.push(created);
    }
    log('Created Schools:', createdSchools.map((s) => s.name));
    return createdSchools;
}
async function seedAcademicYears(schools) {
    log('📅 Creating Academic Years...');
    const academicYears = [];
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
async function seedGradeLevels(schools) {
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
    const allGradeLevels = {};
    for (const school of schools) {
        allGradeLevels[school.id] = [];
        for (const grade of grades) {
            const created = await prisma.gradeLevels.create({
                data: {
                    name: grade.name,
                    nameAr: grade.nameAr,
                    code: grade.code,
                    stage: grade.stage,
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
async function seedSubjects(schools) {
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
    const allSubjects = {};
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
async function seedClasses(schools, gradeLevels, academicYears) {
    log('🏛️ Creating Classes...');
    const allClasses = {};
    for (let i = 0; i < schools.length; i++) {
        const school = schools[i];
        const schoolGrades = gradeLevels[school.id];
        const academicYear = academicYears[i];
        allClasses[school.id] = [];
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
async function seedSchoolAdmins(schools, roles) {
    log('👨‍💼 Creating School Admins & Principals...');
    const passwordHash = await hashPassword('admin123');
    const admins = [];
    for (const school of schools) {
        const principal = await prisma.users.create({
            data: {
                fullName: `${school.name} Principal`,
                email: `principal@${school.code.toLowerCase()}.edu.eg`,
                phone: `+2010${Math.floor(Math.random() * 10000000)}`,
                schoolId: school.id,
                roleId: roles['Manager'].id,
                passwordHash,
                status: client_1.UserStatus.Active,
                emailVerified: true,
            },
        });
        const admin = await prisma.users.create({
            data: {
                fullName: `${school.name} Admin`,
                email: `admin@${school.code.toLowerCase()}.edu.eg`,
                phone: `+2010${Math.floor(Math.random() * 10000000)}`,
                schoolId: school.id,
                roleId: roles['Admin'].id,
                passwordHash,
                status: client_1.UserStatus.Active,
                emailVerified: true,
            },
        });
        admins.push({ principal, admin });
    }
    log('Created Admins per school:', admins.length);
    return admins;
}
async function seedTeachers(schools, roles, subjects) {
    log('👨‍🏫 Creating Teachers...');
    const passwordHash = await hashPassword('teacher123');
    const allTeachers = {};
    const firstNames = ['Ahmed', 'Mohamed', 'Sara', 'Fatma', 'Ali', 'Nour', 'Hana', 'Omar'];
    const lastNames = ['Hassan', 'Ali', 'Ibrahim', 'Mohamed', 'Youssef', 'Mahmoud'];
    for (const school of schools) {
        allTeachers[school.id] = [];
        const schoolSubjects = subjects[school.id];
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
                        status: client_1.UserStatus.Active,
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
async function seedStudentsAndParents(schools, classes, roles) {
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
    const allStudents = {};
    for (const school of schools) {
        allStudents[school.id] = [];
        const schoolClasses = classes[school.id];
        for (const classObj of schoolClasses) {
            for (let i = 0; i < 15; i++) {
                const firstName = studentFirstNames[Math.floor(Math.random() * studentFirstNames.length)];
                const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
                const fullName = `${firstName} ${lastName}`;
                const studentEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.s${i}@${school.code.toLowerCase()}.edu.eg`;
                const studentUser = await prisma.users.create({
                    data: {
                        fullName,
                        email: studentEmail,
                        phone: `+2011${Math.floor(Math.random() * 10000000)}`,
                        schoolId: school.id,
                        roleId: roles['Student'].id,
                        passwordHash: studentPasswordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const student = await prisma.students.create({
                    data: {
                        userId: studentUser.id,
                        schoolId: school.id,
                        classId: classObj.id,
                        gradeLevelId: classObj.gradeLevelId,
                    },
                });
                const parentFullName = `${firstName} ${lastName} (Parent)`;
                const parentEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.p${i}@gmail.com`;
                const parentUser = await prisma.users.create({
                    data: {
                        fullName: parentFullName,
                        email: parentEmail,
                        phone: `+2012${Math.floor(Math.random() * 10000000)}`,
                        schoolId: school.id,
                        roleId: roles['Parent'].id,
                        passwordHash: parentPasswordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const parent = await prisma.parents.create({
                    data: {
                        userId: parentUser.id,
                        schoolId: school.id,
                    },
                });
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
async function main() {
    console.log('🌱 Starting Database Seeding...\n');
    try {
        const { roles, permissions } = await seedRolesAndPermissions();
        await seedSuperAdmins(roles, permissions);
        const schools = await seedSchools();
        const academicYears = await seedAcademicYears(schools);
        const gradeLevels = await seedGradeLevels(schools);
        const subjects = await seedSubjects(schools);
        const classes = await seedClasses(schools, gradeLevels, academicYears);
        await seedSchoolAdmins(schools, roles);
        await seedTeachers(schools, roles, subjects);
        await seedStudentsAndParents(schools, classes, roles);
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
    }
    catch (error) {
        console.error('❌ Error during seeding:', error);
        throw error;
    }
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map