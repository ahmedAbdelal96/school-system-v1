import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== 'localhost' || target.pathname !== '/smart_school_system') throw Error('Expected local development database');
const { PrismaClient } = backend('@prisma/client');
const db = new PrismaClient();
const marker = `واجب اختبار ${randomUUID()}`;
let homework, browser, testClass, createdHomework, teacherLogin;
try {
  const student = await db.students.findFirstOrThrow({ where: { isDeleted: false, status: 'Active', users: { email: { not: null }, roles: { name: 'Student' } }, studentAcademicYears: { some: { placementStatus: 'assigned' } } }, include: { users: true } });
  const sample = await db.homework.findFirstOrThrow({ where: { schoolId: student.schoolId, classId: student.classId } });
  homework = await db.homework.create({ data: { schoolId: student.schoolId, classId: student.classId, subjectId: sample.subjectId, teacherId: sample.teacherId, title: marker, titleAr: marker, description: 'أجب عن السؤال.', attachmentUrl: 'https://example.com/homework.pdf', dueDate: new Date('2000-01-01T00:00:00.000Z'), totalMarks: 10 } });
  const foreign = await db.homework.findFirstOrThrow({ where: { schoolId: { not: student.schoolId } }, select: { id: true } });
  const otherClass = await db.homework.findFirstOrThrow({ where: { schoolId: student.schoolId, classId: { not: student.classId } }, select: { id: true } });
  const loginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: student.users.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  const login = await loginResponse.json();
  if (!loginResponse.ok) throw Error(`Student login failed (${loginResponse.status})`);
  const headers = { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' };
  const teacher = await db.teachers.findUniqueOrThrow({ where: { id: sample.teacherId }, include: { users: true } });
  const teacherLoginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: teacher.users.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  if (!teacherLoginResponse.ok) throw Error(`Teacher login failed (${teacherLoginResponse.status})`);
  teacherLogin = await teacherLoginResponse.json();
  testClass = await db.classes.create({ data: { schoolId: student.schoolId, gradeLevelId: student.gradeLevelId, name: marker, maxStudents: 1 } });
  await db.classSubjects.create({ data: { schoolId: student.schoolId, classId: testClass.id, subjectId: sample.subjectId, teacherId: teacher.userId } });
  const createdResponse = await fetch('http://localhost:8000/api/v1/homework/teacher/me', { method: 'POST', headers: { authorization: 'Bearer ' + teacherLogin.accessToken, 'content-type': 'application/json' }, body: JSON.stringify({ title: marker, titleAr: marker, description: 'سؤال تجريبي', classId: testClass.id, subjectId: sample.subjectId, dueDate: new Date(Date.now() + 86400000).toISOString(), totalMarks: 0 }) });
  if (!createdResponse.ok) throw Error('Teacher could not create homework (' + createdResponse.status + '): ' + await createdResponse.text());
  createdHomework = await db.homework.findFirstOrThrow({ where: { schoolId: student.schoolId, classId: testClass.id, title: marker } });
  if (createdHomework.teacherId !== teacher.id || !createdHomework.totalMarks?.equals(0)) throw Error('Teacher identity or zero maximum mark was not saved correctly');
  const teacherList = await fetch('http://localhost:8000/api/v1/homework/teacher/me?search=' + encodeURIComponent(marker), { headers: { authorization: 'Bearer ' + teacherLogin.accessToken } });
  if (!teacherList.ok || !(await teacherList.text()).includes(createdHomework.id)) throw Error('Teacher homework list does not show the created assignment');
  const otherTeacher = await db.teachers.findFirstOrThrow({ where: { schoolId: student.schoolId, id: { not: teacher.id }, isDeleted: false, users: { email: { not: null }, status: 'Active' } }, include: { users: true } });
  const otherLoginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: otherTeacher.users.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  if (!otherLoginResponse.ok) throw Error(`Other teacher login failed (${otherLoginResponse.status})`);
  const otherLogin = await otherLoginResponse.json();
  for (const [method, path, data] of [['GET', `/students/me/homework/${foreign.id}`], ['POST', `/students/me/homework/${foreign.id}/submit`, { submittedText: 'test' }], ['GET', `/students/me/homework/${otherClass.id}`], ['POST', `/students/me/homework/${otherClass.id}/submit`, { submittedText: 'test' }]]) {
    const response = await fetch(`http://localhost:8000/api/v1${path}`, { method, headers, ...(data ? { body: JSON.stringify(data) } : {}) });
    if (![403, 404].includes(response.status)) throw Error(`Foreign school ${method} was not denied (${response.status})`);
  }
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.context().addCookies([
    { name: 'school_access_token', value: login.accessToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_refresh_token', value: login.refreshToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_tenant_id', value: student.schoolId, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_user_role', value: 'Student', domain: 'localhost', path: '/', sameSite: 'Lax' },
  ]);
  await page.goto('http://localhost:3000/ar/student/homework', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('link', { name: new RegExp(marker) }).click({ timeout: 90000 });
  if (await page.getByRole('link', { name: 'فتح مرفق الواجب' }).getAttribute('href') !== 'https://example.com/homework.pdf') throw Error('Homework attachment link is missing');
  await page.getByLabel('الإجابة', { exact: true }).fill('إجابة الطالب للاختبار');
  await page.getByLabel('أو رابط الإجابة').fill('https://example.com/answer.pdf');
  await page.getByRole('button', { name: 'تسليم الواجب', exact: true }).click();
  await page.getByText('إجابتك', { exact: true }).waitFor({ timeout: 60000 });
  await page.getByText('إجابة الطالب للاختبار', { exact: true }).waitFor({ timeout: 10000 });
  const submissions = await db.homeworkSubmissions.findMany({ where: { homeworkId: homework.id, studentId: student.id } });
  if (submissions.length !== 1 || (submissions[0].submittedText !== 'إجابة الطالب للاختبار' || submissions[0].submissionUrl !== 'https://example.com/answer.pdf')) throw Error('Submission was not persisted exactly once');
  if (await page.getByRole('link', { name: 'فتح رابط الإجابة' }).getAttribute('href') !== 'https://example.com/answer.pdf') throw Error('Submission link is missing');
  const duplicate = await fetch(`http://localhost:8000/api/v1/students/me/homework/${homework.id}/submit`, { method: 'POST', headers, body: JSON.stringify({ submittedText: 'duplicate' }) });
  if (duplicate.status !== 409) throw Error(`Duplicate submission returned ${duplicate.status}`);
  const forbiddenGrade = await fetch(`http://localhost:8000/api/v1/homework/teacher/me/submission/${submissions[0].id}/grade`, { method: 'POST', headers: { authorization: `Bearer ${otherLogin.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ marksObtained: 8 }) });
  if (![403, 404].includes(forbiddenGrade.status)) throw Error(`Other teacher grade was not denied (${forbiddenGrade.status})`);
  const grade = await fetch(`http://localhost:8000/api/v1/homework/teacher/me/submission/${submissions[0].id}/grade`, { method: 'POST', headers: { authorization: `Bearer ${teacherLogin.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ marksObtained: 8, feedback: 'إجابة جيدة' }) });
  if (!grade.ok) throw Error(`Teacher could not grade submission (${grade.status}): ${await grade.text()}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('إجابة جيدة', { exact: false }).waitFor({ timeout: 60000 });
  await page.getByText('8 / 10', { exact: false }).waitFor({ timeout: 10000 });
  await page.getByRole('link', { name: 'العودة لواجباتي' }).click();
  await page.getByRole('link', { name: new RegExp(marker) }).getByText('تم التسليم').waitFor({ timeout: 45000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/en/student/homework', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('link', { name: new RegExp(marker) }).getByText('Submitted', { exact: true }).waitFor({ timeout: 60000 });
  console.log('PASS mobile Arabic and desktop English homework, teacher creation, attachment and answer links, grade, persisted status, duplicate and class/school access');
} finally {
  if (browser) await browser.close();
  if (createdHomework && teacherLogin) {
    const removed = await fetch('http://localhost:8000/api/v1/homework/teacher/me/' + createdHomework.id, { method: 'DELETE', headers: { authorization: 'Bearer ' + teacherLogin.accessToken } });
    if (!removed.ok) throw Error('Teacher cleanup failed (' + removed.status + ')');
  }
  if (testClass) await db.classes.delete({ where: { id: testClass.id } });
  if (homework) await db.homework.delete({ where: { id: homework.id } });
  await db.userNotifications.deleteMany({ where: { body: { contains: marker } } });
  await db.$disconnect();
}
