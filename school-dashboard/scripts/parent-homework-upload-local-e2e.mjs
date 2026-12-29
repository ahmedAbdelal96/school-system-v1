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
const marker = `واجب ملف ${randomUUID()}`;
let homework, browser, uploadId, studentToken;
const api = 'http://localhost:8000/api/v1';
async function login(email) { const r = await fetch(`${api}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.${Math.floor(Math.random()*200)+1}.${Math.floor(Math.random()*200)+1}.${Math.floor(Math.random()*200)+1}` }, body: JSON.stringify({ email, password: process.env.SEED_PASSWORD || 'School@2026' }) }); if (!r.ok) throw Error(`login ${r.status}`); return r.json(); }
async function cookies(page, loginData, schoolId, role) { await page.context().addCookies([{ name: 'school_access_token', value: loginData.accessToken, domain: 'localhost', path: '/' }, { name: 'school_refresh_token', value: loginData.refreshToken, domain: 'localhost', path: '/' }, { name: 'school_tenant_id', value: schoolId, domain: 'localhost', path: '/' }, { name: 'school_user_role', value: role, domain: 'localhost', path: '/' }]); }
try {
  const link = await db.parentStudents.findFirstOrThrow({ where: { schoolId: { not: null }, users: { email: { not: null }, status: 'Active', isDeleted: false }, students: { status: 'Active', isDeleted: false, users: { email: { not: null }, status: 'Active' }, studentAcademicYears: { some: { placementStatus: 'assigned' } } } }, include: { users: true, students: { include: { users: true } } } });
  const student = link.students; const schoolId = student.schoolId;
  const sample = await db.homework.findFirstOrThrow({ where: { schoolId, classId: student.classId }, include: { teacher: { include: { users: true } } } });
  const other = await db.students.findFirstOrThrow({ where: { schoolId, isDeleted: false, status: 'Active', id: { not: student.id }, users: { email: { not: null }, status: 'Active' }, parentStudents: { none: { parentId: link.parentId } } }, include: { users: true } });
  homework = await db.homework.create({ data: { schoolId, classId: student.classId, subjectId: sample.subjectId, teacherId: sample.teacherId, title: marker, titleAr: marker, description: 'ارفع إجابتك', dueDate: new Date('2000-01-01T00:00:00.000Z'), totalMarks: 10 } });
  const foreignStudent = await db.students.findFirstOrThrow({ where: { schoolId: { not: schoolId }, isDeleted: false, status: 'Active', users: { email: { not: null }, status: 'Active' } }, include: { users: true } });
  const foreignLogin = await login(foreignStudent.users.email);
  const studentLogin = await login(student.users.email); studentToken = studentLogin.accessToken;
  const parentLogin = await login(link.users.email); const teacherLogin = await login(sample.teacher.users.email); const otherLogin = await login(other.users.email);
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); await cookies(page, studentLogin, schoolId, 'Student');
  await page.goto(`http://localhost:3000/ar/student/homework/${homework.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.locator('#answer-file').setInputFiles({ name: 'answer.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% test homework file\n%%EOF') });
  await page.getByRole('button', { name: 'تسليم الواجب', exact: true }).click();
  await page.getByRole('button', { name: 'فتح ملف الإجابة' }).waitFor({ timeout: 60000 });
  const submission = await db.homeworkSubmissions.findFirstOrThrow({ where: { schoolId, homeworkId: homework.id, studentId: student.id } });
  if (!submission.submissionUrl?.startsWith('upload:')) throw Error('Answer was not linked to uploaded file');
  uploadId = submission.submissionUrl.slice(7);
  for (const [name, token, allowed] of [['student', studentLogin.accessToken, true], ['parent', parentLogin.accessToken, true], ['teacher', teacherLogin.accessToken, true], ['other-student', otherLogin.accessToken, false], ['foreign-school', foreignLogin.accessToken, false]]) {
    const response = await fetch(`${api}/uploads/${uploadId}/content`, { headers: { authorization: `Bearer ${token}` } });
    if (allowed ? response.status !== 200 : ![403, 404].includes(response.status)) throw Error(`${name} file access ${response.status}`);
  }
  const parentPage = await browser.newPage({ viewport: { width: 390, height: 844 } }); await cookies(parentPage, parentLogin, schoolId, 'Parent');
  await parentPage.goto(`http://localhost:3000/ar/parent/children/${student.id}/homework`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await parentPage.getByText(marker, { exact: true }).waitFor({ timeout: 60000 });
  await parentPage.getByRole('button', { name: 'فتح ملف الإجابة' }).first().waitFor();
  const denied = await fetch(`${api}/parents/dashboard/children/${other.id}/homework`, { headers: { authorization: `Bearer ${parentLogin.accessToken}` } });
  if (![403, 404].includes(denied.status)) throw Error(`unlinked child access ${denied.status}`);
  console.log('PASS student PDF upload, parent browser homework, teacher/parent file access and unrelated student/child and foreign-school denial');
} finally {
  if (browser) await browser.close();
  if (uploadId && studentToken) await fetch(`${api}/uploads/${uploadId}`, { method: 'DELETE', headers: { authorization: `Bearer ${studentToken}` } });
  if (homework) await db.homework.delete({ where: { id: homework.id } });
  await db.$disconnect();
}
