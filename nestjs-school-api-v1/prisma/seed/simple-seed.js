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
async function hashPassword(password) {
    return bcrypt.hash(password, 10);
}
async function main() {
    console.log('🌱 Starting Comprehensive Database Seeding...\n');
    console.log('═══════════════════════════════════════════════════════\n');
    try {
        const passwordHash = await hashPassword('admin123');
        console.log('📝 Creating Permissions...');
        const permissions = [
            { name: 'VIEW_SCHOOLS', description: 'View schools' },
            { name: 'CREATE_SCHOOLS', description: 'Create schools' },
            { name: 'VIEW_USERS', description: 'View users' },
            { name: 'CREATE_USERS', description: 'Create users' },
            { name: 'MANAGE_CLASSES', description: 'Manage classes' },
            { name: 'MANAGE_SUBJECTS', description: 'Manage subjects' },
        ];
        for (const perm of permissions) {
            await prisma.permissions.upsert({
                where: { name: perm.name },
                update: {},
                create: perm,
            });
        }
        console.log(`✅ Created ${permissions.length} permissions\n`);
        console.log('🔐 Creating Roles...');
        const superAdminRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Superadmin },
            update: {},
            create: { name: client_1.RoleType.Superadmin, description: 'Super Administrator', isSystem: true },
        });
        const adminRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Admin },
            update: {},
            create: { name: client_1.RoleType.Admin, description: 'School Administrator', isSystem: true },
        });
        const teacherRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Teacher },
            update: {},
            create: { name: client_1.RoleType.Teacher, description: 'Teacher', isSystem: true },
        });
        const studentRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Student },
            update: {},
            create: { name: client_1.RoleType.Student, description: 'Student', isSystem: true },
        });
        const parentRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Parent },
            update: {},
            create: { name: client_1.RoleType.Parent, description: 'Parent', isSystem: true },
        });
        const staffRole = await prisma.roles.upsert({
            where: { name: client_1.RoleType.Staff },
            update: {},
            create: { name: client_1.RoleType.Staff, description: 'Staff Member', isSystem: true },
        });
        console.log('✅ Created 6 roles\n');
        console.log('👑 Creating Super Admin...');
        const superAdmin = await prisma.users.upsert({
            where: { email: 'superadmin@smartschool.com' },
            update: {},
            create: {
                fullName: 'Super Administrator',
                nameAr: 'المدير العام',
                email: 'superadmin@smartschool.com',
                phone: '+201000000001',
                roleId: superAdminRole.id,
                passwordHash,
                status: client_1.UserStatus.Active,
                emailVerified: true,
            },
        });
        console.log(`✅ Super Admin: ${superAdmin.email}\n`);
        const schools = [
            {
                name: 'International School of Cairo',
                nameAr: 'المدرسة الدولية بالقاهرة',
                type: client_1.SchoolType.International,
                address: '123 Nile Corniche, Maadi, Cairo',
                phone: '+20212345001',
                email: 'info@iscairo.edu.eg',
                code: 'ISC',
            },
            {
                name: 'Al Nile Private School',
                nameAr: 'مدرسة النيل الخاصة',
                type: client_1.SchoolType.Private,
                address: '45 Ahmed Zaki St, Mohandessin, Giza',
                phone: '+20212345002',
                email: 'info@alnile.edu.eg',
                code: 'NPS',
            },
            {
                name: 'Future Leaders Academy',
                nameAr: 'أكاديمية قادة المستقبل',
                type: client_1.SchoolType.Private,
                address: '78 Road 9, Maadi, Cairo',
                phone: '+20212345003',
                email: 'info@futureleaders.edu.eg',
                code: 'FLA',
            },
        ];
        console.log('🏫 Creating Schools with Complete Structure...\n');
        for (let schoolIndex = 0; schoolIndex < schools.length; schoolIndex++) {
            const schoolData = schools[schoolIndex];
            console.log(`\n${'═'.repeat(50)}`);
            console.log(`   SCHOOL ${schoolIndex + 1}: ${schoolData.name}`);
            console.log(`${'═'.repeat(50)}\n`);
            const school = await prisma.schools.create({
                data: {
                    name: schoolData.name,
                    nameAr: schoolData.nameAr,
                    type: schoolData.type,
                    address: schoolData.address,
                    phone: schoolData.phone,
                    email: schoolData.email,
                    status: client_1.SchoolStatus.Active,
                },
            });
            console.log(`✅ School Created: ${school.name}`);
            const academicYears = [];
            for (let year = 2024; year <= 2025; year++) {
                const academicYear = await prisma.academicYears.create({
                    data: {
                        schoolId: school.id,
                        name: `${year}-${year + 1}`,
                        nameAr: `${year}-${year + 1}`,
                        startDate: new Date(`${year}-09-01`),
                        endDate: new Date(`${year + 1}-06-30`),
                        status: year === 2024 ? 'closed' : 'active',
                    },
                });
                academicYears.push(academicYear);
            }
            console.log(`✅ Created ${academicYears.length} Academic Years`);
            const gradeLevelsData = [
                {
                    name: 'KG 1',
                    nameAr: 'الروضة الأولى',
                    code: 'KG1',
                    stage: client_1.StageType.Kindergarten,
                    order: 1,
                },
                {
                    name: 'KG 2',
                    nameAr: 'الروضة الثانية',
                    code: 'KG2',
                    stage: client_1.StageType.Kindergarten,
                    order: 2,
                },
                { name: 'Grade 1', nameAr: 'الصف الأول', code: 'G01', stage: client_1.StageType.Primary, order: 3 },
                { name: 'Grade 2', nameAr: 'الصف الثاني', code: 'G02', stage: client_1.StageType.Primary, order: 4 },
                { name: 'Grade 3', nameAr: 'الصف الثالث', code: 'G03', stage: client_1.StageType.Primary, order: 5 },
                {
                    name: 'Grade 7',
                    nameAr: 'الصف السابع',
                    code: 'G07',
                    stage: client_1.StageType.MiddleSchool,
                    order: 6,
                },
                {
                    name: 'Grade 10',
                    nameAr: 'الصف العاشر',
                    code: 'G10',
                    stage: client_1.StageType.HighSchool,
                    order: 7,
                },
            ];
            const gradeLevels = [];
            for (const gradeData of gradeLevelsData) {
                const gradeLevel = await prisma.gradeLevels.create({
                    data: {
                        schoolId: school.id,
                        name: gradeData.name,
                        nameAr: gradeData.nameAr,
                        code: `${schoolData.code}-${gradeData.code}`,
                        stage: gradeData.stage,
                        displayOrder: gradeData.order,
                    },
                });
                gradeLevels.push(gradeLevel);
            }
            console.log(`✅ Created ${gradeLevels.length} Grade Levels`);
            const classes = [];
            for (let i = 0; i < gradeLevels.length; i++) {
                const grade = gradeLevels[i];
                const classesPerGrade = i < 2 ? 2 : 3;
                for (let j = 0; j < classesPerGrade; j++) {
                    const className = String.fromCharCode(65 + j);
                    const classObj = await prisma.classes.create({
                        data: {
                            schoolId: school.id,
                            gradeLevelId: grade.id,
                            name: `${grade.name} - Class ${className}`,
                            nameAr: `${grade.nameAr} - فصل ${className}`,
                            maxStudents: 30,
                            minStudents: 15,
                        },
                    });
                    classes.push(classObj);
                }
            }
            console.log(`✅ Created ${classes.length} Classes`);
            const subjectsData = [
                { name: 'Mathematics', nameAr: 'الرياضيات', code: 'MATH' },
                { name: 'Science', nameAr: 'العلوم', code: 'SCI' },
                { name: 'English', nameAr: 'اللغة الإنجليزية', code: 'ENG' },
                { name: 'Arabic', nameAr: 'اللغة العربية', code: 'ARB' },
                { name: 'History', nameAr: 'التاريخ', code: 'HIST' },
                { name: 'Geography', nameAr: 'الجغرافيا', code: 'GEO' },
                { name: 'Physical Education', nameAr: 'التربية البدنية', code: 'PE' },
                { name: 'Art', nameAr: 'الفنون', code: 'ART' },
                { name: 'Music', nameAr: 'الموسيقى', code: 'MUS' },
                { name: 'Computer Science', nameAr: 'الحاسوب', code: 'CS' },
            ];
            const subjects = [];
            for (const subjectData of subjectsData) {
                const subject = await prisma.subjects.create({
                    data: {
                        schoolId: school.id,
                        name: subjectData.name,
                        nameAr: subjectData.nameAr,
                        code: `${schoolData.code}-${subjectData.code}`,
                        description: `${subjectData.name} course for all grades`,
                    },
                });
                subjects.push(subject);
            }
            console.log(`✅ Created ${subjects.length} Subjects`);
            console.log('\n👥 Creating Users...');
            const adminUser = await prisma.users.create({
                data: {
                    fullName: `${schoolData.name} Admin`,
                    nameAr: `مدير ${schoolData.nameAr}`,
                    email: `admin@${schoolData.code.toLowerCase()}.edu.eg`,
                    phone: `+20100000${100 + schoolIndex * 50 + 1}`,
                    schoolId: school.id,
                    roleId: adminRole.id,
                    passwordHash,
                    status: client_1.UserStatus.Active,
                    emailVerified: true,
                },
            });
            console.log(`  ✓ Admin: ${adminUser.email}`);
            const teachers = [];
            const teacherNames = [
                { name: 'Ahmed Hassan', nameAr: 'أحمد حسن' },
                { name: 'Fatima Ali', nameAr: 'فاطمة علي' },
                { name: 'Mohamed Ibrahim', nameAr: 'محمد إبراهيم' },
                { name: 'Layla Mahmoud', nameAr: 'ليلى محمود' },
                { name: 'Omar Khaled', nameAr: 'عمر خالد' },
                { name: 'Yasmin Samir', nameAr: 'ياسمين سمير' },
                { name: 'Karim Mostafa', nameAr: 'كريم مصطفى' },
                { name: 'Nour Ashraf', nameAr: 'نور أشرف' },
                { name: 'Hassan Tarek', nameAr: 'حسن طارق' },
                { name: 'Mariam Youssef', nameAr: 'مريم يوسف' },
            ];
            for (let i = 0; i < 10; i++) {
                const teacherUser = await prisma.users.create({
                    data: {
                        fullName: teacherNames[i].name,
                        nameAr: teacherNames[i].nameAr,
                        email: `teacher${i + 1}@${schoolData.code.toLowerCase()}.edu.eg`,
                        phone: `+20100000${100 + schoolIndex * 50 + 10 + i}`,
                        schoolId: school.id,
                        roleId: teacherRole.id,
                        passwordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const teacher = await prisma.teachers.create({
                    data: {
                        userId: teacherUser.id,
                        schoolId: school.id,
                    },
                });
                const subjectsToAssign = subjects.slice(i % subjects.length, (i % subjects.length) + 2);
                for (const subject of subjectsToAssign) {
                    await prisma.teacherSubjects.create({
                        data: {
                            teacherId: teacherUser.id,
                            subjectId: subject.id,
                            schoolId: school.id,
                            yearsOfExperience: Math.floor(Math.random() * 10) + 1,
                            isActive: true,
                        },
                    });
                }
                teachers.push({ user: teacherUser, teacher });
            }
            console.log(`  ✓ Created ${teachers.length} Teachers`);
            const students = [];
            const studentNames = [
                { name: 'Sara Mohamed', nameAr: 'سارة محمد' },
                { name: 'Ali Ahmed', nameAr: 'علي أحمد' },
                { name: 'Hana Khaled', nameAr: 'هناء خالد' },
                { name: 'Youssef Hassan', nameAr: 'يوسف حسن' },
                { name: 'Mona Ibrahim', nameAr: 'منى إبراهيم' },
                { name: 'Adam Samir', nameAr: 'آدم سمير' },
                { name: 'Nada Tarek', nameAr: 'ندى طارق' },
                { name: 'Zain Mostafa', nameAr: 'زين مصطفى' },
                { name: 'Salma Youssef', nameAr: 'سلمى يوسف' },
                { name: 'Omar Ali', nameAr: 'عمر علي' },
            ];
            for (let i = 0; i < 30; i++) {
                const studentName = studentNames[i % studentNames.length];
                const classObj = classes[i % classes.length];
                const gradeLevel = gradeLevels.find((g) => g.id === classObj.gradeLevelId);
                const studentUser = await prisma.users.create({
                    data: {
                        fullName: `${studentName.name} ${i + 1}`,
                        nameAr: `${studentName.nameAr} ${i + 1}`,
                        email: `student${i + 1}@${schoolData.code.toLowerCase()}.edu.eg`,
                        phone: `+20100000${100 + schoolIndex * 50 + 20 + i}`,
                        schoolId: school.id,
                        roleId: studentRole.id,
                        passwordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const student = await prisma.students.create({
                    data: {
                        userId: studentUser.id,
                        schoolId: school.id,
                        classId: classObj.id,
                        gradeLevelId: gradeLevel.id,
                        status: 'Active',
                    },
                });
                students.push({ user: studentUser, student });
            }
            console.log(`  ✓ Created ${students.length} Students`);
            const parents = [];
            const parentNames = [
                { name: 'Khaled Mohamed', nameAr: 'خالد محمد' },
                { name: 'Amira Hassan', nameAr: 'أميرة حسن' },
                { name: 'Tarek Ibrahim', nameAr: 'طارق إبراهيم' },
                { name: 'Huda Ali', nameAr: 'هدى علي' },
                { name: 'Samir Mahmoud', nameAr: 'سمير محمود' },
                { name: 'Rania Khaled', nameAr: 'رانيا خالد' },
                { name: 'Ibrahim Youssef', nameAr: 'إبراهيم يوسف' },
                { name: 'Noha Ahmed', nameAr: 'نهى أحمد' },
                { name: 'Ashraf Samir', nameAr: 'أشرف سمير' },
                { name: 'Dina Tarek', nameAr: 'دينا طارق' },
                { name: 'Walid Hassan', nameAr: 'وليد حسن' },
                { name: 'Heba Mohamed', nameAr: 'هبة محمد' },
                { name: 'Tamer Ali', nameAr: 'تامر علي' },
                { name: 'Eman Khaled', nameAr: 'إيمان خالد' },
                { name: 'Mahmoud Ibrahim', nameAr: 'محمود إبراهيم' },
            ];
            for (let i = 0; i < 15; i++) {
                const parentName = parentNames[i];
                const parentUser = await prisma.users.create({
                    data: {
                        fullName: parentName.name,
                        nameAr: parentName.nameAr,
                        email: `parent${i + 1}@${schoolData.code.toLowerCase()}.edu.eg`,
                        phone: `+20100000${150 + schoolIndex * 50 + i}`,
                        schoolId: school.id,
                        roleId: parentRole.id,
                        passwordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const parent = await prisma.parents.create({
                    data: {
                        userId: parentUser.id,
                        schoolId: school.id,
                        relationship: i % 2 === 0 ? 'Father' : 'Mother',
                    },
                });
                const student1 = students[i * 2];
                const student2 = students[Math.min(i * 2 + 1, students.length - 1)];
                await prisma.parentStudents.create({
                    data: {
                        parentId: parentUser.id,
                        studentId: student1.student.id,
                        schoolId: school.id,
                        relationship: i % 2 === 0 ? 'Father' : 'Mother',
                    },
                });
                if (student1.student.id !== student2.student.id) {
                    await prisma.parentStudents.create({
                        data: {
                            parentId: parentUser.id,
                            studentId: student2.student.id,
                            schoolId: school.id,
                            relationship: i % 2 === 0 ? 'Father' : 'Mother',
                        },
                    });
                }
                parents.push({ user: parentUser, parent });
            }
            console.log(`  ✓ Created ${parents.length} Parents`);
            const staffMembers = [];
            const staffData = [
                { name: 'Hany Sayed', nameAr: 'هاني سيد', position: 'IT Specialist' },
                { name: 'Maha Gamal', nameAr: 'مها جمال', position: 'Librarian' },
                { name: 'Sherif Nabil', nameAr: 'شريف نبيل', position: 'Accountant' },
                { name: 'Azza Farouk', nameAr: 'عزة فاروق', position: 'Nurse' },
                { name: 'Adel Hamed', nameAr: 'عادل حامد', position: 'Security' },
            ];
            for (let i = 0; i < 5; i++) {
                const staffInfo = staffData[i];
                const staffUser = await prisma.users.create({
                    data: {
                        fullName: staffInfo.name,
                        nameAr: staffInfo.nameAr,
                        email: `staff${i + 1}@${schoolData.code.toLowerCase()}.edu.eg`,
                        phone: `+20100000${200 + schoolIndex * 50 + i}`,
                        schoolId: school.id,
                        roleId: staffRole.id,
                        passwordHash,
                        status: client_1.UserStatus.Active,
                        emailVerified: true,
                    },
                });
                const staff = await prisma.staff.create({
                    data: {
                        userId: staffUser.id,
                        schoolId: school.id,
                        position: staffInfo.position,
                    },
                });
                staffMembers.push({ user: staffUser, staff });
            }
            console.log(`  ✓ Created ${staffMembers.length} Staff Members`);
            console.log('\n🔗 Linking Teachers to Classes and Subjects...');
            let classSubjectCount = 0;
            for (const classObj of classes) {
                const subjectsForClass = subjects.slice(0, 6);
                for (let i = 0; i < subjectsForClass.length; i++) {
                    const subject = subjectsForClass[i];
                    const teacher = teachers[i % teachers.length];
                    await prisma.classSubjects.create({
                        data: {
                            classId: classObj.id,
                            subjectId: subject.id,
                            teacherId: teacher.user.id,
                            schoolId: school.id,
                        },
                    });
                    classSubjectCount++;
                }
            }
            console.log(`  ✓ Created ${classSubjectCount} Class-Subject-Teacher assignments`);
            console.log('\n📢 Creating Announcements...');
            const announcementsData = [
                {
                    title: 'Welcome to New Academic Year',
                    titleAr: 'مرحباً بالعام الدراسي الجديد',
                    content: 'We are excited to welcome all students and parents to the new academic year 2024-2025!',
                    audience: 'All',
                },
                {
                    title: 'Parent-Teacher Meeting',
                    titleAr: 'اجتماع أولياء الأمور والمعلمين',
                    content: 'Monthly parent-teacher meeting scheduled for next week. Please check your emails for details.',
                    audience: 'Parents',
                },
                {
                    title: 'Sports Day Event',
                    titleAr: 'يوم الرياضة',
                    content: 'Annual sports day will be held next month. All students are encouraged to participate!',
                    audience: 'Students',
                },
            ];
            for (const announcement of announcementsData) {
                await prisma.announcements.create({
                    data: {
                        schoolId: school.id,
                        title: announcement.title,
                        titleAr: announcement.titleAr,
                        content: announcement.content,
                        audience: announcement.audience,
                        publishAt: new Date(),
                    },
                });
            }
            console.log(`  ✓ Created ${announcementsData.length} Announcements`);
            console.log('\n🎉 Creating Events...');
            const eventsData = [
                {
                    title: 'Science Fair 2025',
                    titleAr: 'معرض العلوم 2025',
                    description: 'Annual science fair showcasing student projects',
                    startTime: new Date('2025-03-15T09:00:00'),
                    endTime: new Date('2025-03-15T15:00:00'),
                    audience: 'All',
                },
                {
                    title: 'Cultural Festival',
                    titleAr: 'المهرجان الثقافي',
                    description: 'Celebrating diversity and culture',
                    startTime: new Date('2025-04-20T10:00:00'),
                    endTime: new Date('2025-04-20T16:00:00'),
                    audience: 'All',
                },
            ];
            for (const event of eventsData) {
                await prisma.events.create({
                    data: {
                        schoolId: school.id,
                        title: event.title,
                        titleAr: event.titleAr,
                        description: event.description,
                        startTime: event.startTime,
                        endTime: event.endTime,
                        audience: event.audience,
                    },
                });
            }
            console.log(`  ✓ Created ${eventsData.length} Events`);
            console.log('\n📅 Creating Timetables...');
            const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
            let timetableCount = 0;
            for (let i = 0; i < Math.min(3, classes.length); i++) {
                const classObj = classes[i];
                const classSubjectsForClass = subjects.slice(0, 5);
                for (let dayIndex = 0; dayIndex < daysOfWeek.length; dayIndex++) {
                    const day = daysOfWeek[dayIndex];
                    for (let period = 0; period < classSubjectsForClass.length; period++) {
                        const subject = classSubjectsForClass[period];
                        const teacher = teachers[period % teachers.length];
                        const startHour = 8 + period;
                        const startTime = new Date(`2024-01-01T${startHour.toString().padStart(2, '0')}:00:00`);
                        const endTime = new Date(`2024-01-01T${startHour.toString().padStart(2, '0')}:45:00`);
                        await prisma.timetables.create({
                            data: {
                                schoolId: school.id,
                                academicYearId: academicYears[0].id,
                                classId: classObj.id,
                                subjectId: subject.id,
                                teacherId: teacher.user.id,
                                dayOfWeek: day,
                                startTime: startTime,
                                endTime: endTime,
                                location: `Room ${i + 1}0${period + 1}`,
                            },
                        });
                        timetableCount++;
                    }
                }
            }
            console.log(`  ✓ Created ${timetableCount} Timetable entries`);
            console.log('\n💰 Creating Student Wallets...');
            for (const student of students) {
                const initialBalance = Math.floor(Math.random() * 500) + 100;
                await prisma.studentWallets.create({
                    data: {
                        schoolId: school.id,
                        studentId: student.student.id,
                        balance: initialBalance,
                    },
                });
            }
            console.log(`  ✓ Created ${students.length} Student Wallets`);
            console.log('\n📝 Creating Sample Grades...');
            let gradesCount = 0;
            for (let i = 0; i < Math.min(10, students.length); i++) {
                const student = students[i];
                const studentClass = classes.find((c) => c.id === student.student.classId);
                for (let j = 0; j < 3; j++) {
                    const subject = subjects[j];
                    const teacher = teachers[j % teachers.length];
                    const score = Math.floor(Math.random() * 30) + 70;
                    let gradeLabel = 'A';
                    let gradeLabelAr = 'ممتاز';
                    let gpaValue = 4.0;
                    if (score < 80) {
                        gradeLabel = 'B';
                        gradeLabelAr = 'جيد جداً';
                        gpaValue = 3.0;
                    }
                    if (score < 70) {
                        gradeLabel = 'C';
                        gradeLabelAr = 'جيد';
                        gpaValue = 2.0;
                    }
                    await prisma.grades.create({
                        data: {
                            schoolId: school.id,
                            studentId: student.student.id,
                            subjectId: subject.id,
                            classId: studentClass?.id,
                            academicYearId: academicYears[0].id,
                            teacherId: teacher.user.id,
                            gradeType: 'Midterm',
                            gradeTypeAr: 'منتصف الفصل',
                            score: score,
                            maxScore: 100,
                            gradeLabel: gradeLabel,
                            gradeLabelAr: gradeLabelAr,
                            gpaValue: gpaValue,
                            remarks: 'Good progress',
                            remarksAr: 'تقدم جيد',
                        },
                    });
                    gradesCount++;
                }
            }
            console.log(`  ✓ Created ${gradesCount} Grade records`);
            console.log(`\n✅ ${schoolData.name} Setup Complete!`);
            console.log(`   - Admin: 1`);
            console.log(`   - Teachers: ${teachers.length}`);
            console.log(`   - Students: ${students.length}`);
            console.log(`   - Parents: ${parents.length}`);
            console.log(`   - Staff: ${staffMembers.length}`);
            console.log(`   - Grade Levels: ${gradeLevels.length}`);
            console.log(`   - Classes: ${classes.length}`);
            console.log(`   - Subjects: ${subjects.length}`);
            console.log(`   - Academic Years: ${academicYears.length}`);
            console.log(`   - Announcements: ${announcementsData.length}`);
            console.log(`   - Events: ${eventsData.length}`);
            console.log(`   - Timetable Entries: ${timetableCount}`);
            console.log(`   - Student Wallets: ${students.length}`);
            console.log(`   - Grade Records: ${gradesCount}`);
        }
        console.log('\n\n' + '═'.repeat(50));
        console.log('✅ ✅ ✅ DATABASE SEEDING COMPLETED SUCCESSFULLY! ✅ ✅ ✅');
        console.log('═'.repeat(50) + '\n');
        console.log('📊 SUMMARY:');
        console.log('  - Schools: 3');
        console.log('  - Admins per school: 1');
        console.log('  - Teachers per school: 10');
        console.log('  - Students per school: 30');
        console.log('  - Parents per school: 15');
        console.log('  - Staff per school: 5');
        console.log('  - Grade Levels per school: 7');
        console.log('  - Classes per school: ~18');
        console.log('  - Subjects per school: 10');
        console.log('  - Academic Years per school: 2');
        console.log('  - Announcements per school: 3');
        console.log('  - Events per school: 2');
        console.log('  - Timetable entries per school: ~75');
        console.log('  - Student Wallets per school: 30');
        console.log('  - Grade Records per school: ~30');
        console.log('\n🔐 LOGIN CREDENTIALS:');
        console.log('\n  Super Admin:');
        console.log('    Email: superadmin@smartschool.com');
        console.log('    Password: admin123');
        console.log('\n  School 1 (ISC) Admin:');
        console.log('    Email: admin@isc.edu.eg');
        console.log('    Password: admin123');
        console.log('\n  School 2 (NPS) Admin:');
        console.log('    Email: admin@nps.edu.eg');
        console.log('    Password: admin123');
        console.log('\n  School 3 (FLA) Admin:');
        console.log('    Email: admin@fla.edu.eg');
        console.log('    Password: admin123');
        console.log('\n  Teachers: teacher1@[school].edu.eg to teacher10@[school].edu.eg');
        console.log('  Students: student1@[school].edu.eg to student30@[school].edu.eg');
        console.log('  Parents: parent1@[school].edu.eg to parent15@[school].edu.eg');
        console.log('  Staff: staff1@[school].edu.eg to staff5@[school].edu.eg');
        console.log('  (All passwords: admin123)');
        console.log('\n  Note: [school] = isc, nps, or fla\n');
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
//# sourceMappingURL=simple-seed.js.map
