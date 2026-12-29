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
let homework, browser;
try {
  const student = await db.students.findFirstOrThrow({ where: { isDeleted: false, status: 'Active', users: { email: { not: null }, roles: { name: 'Student' } }, studentAcademicYears: { some: { placementStatus: 'assigned' } } }, include: { users: true } });
  const sample = await db.homework.findFirstOrThrow({ where: { schoolId: student.schoolId, classId: student.classId } });
  homework = await db.homework.create({ data: { schoolId: student.schoolId, classId: student.classId, subjectId: sample.subjectId, teacherId: sample.teacherId, title: marker, titleAr: marker, description: 'أجب عن السؤال.', dueDate: new Date('2000-01-01T00:00:00.000Z'), totalMarks: 10 } });
  const foreign = await db.homework.findFirstOrThrow({ where: { schoolId: { not: student.schoolId } }, select: { id: true } });
  const otherClass = await db.homework.findFirstOrThrow({ where: { schoolId: student.schoolId, classId: { not: student.classId } }, select: { id: true } });
  const loginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: student.users.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  const login = await loginResponse.json();
  if (!loginResponse.ok) throw Error(`Student login failed (${loginResponse.status})`);
  const headers = { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' };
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
  await page.getByLabel('الإجابة', { exact: true }).fill('إجابة الطالب للاختبار');
  await page.getByRole('button', { name: 'تسليم الواجب', exact: true }).click();
  await page.getByText('إجابتك', { exact: true }).waitFor({ timeout: 60000 });
  await page.getByText('إجابة الطالب للاختبار', { exact: true }).waitFor({ timeout: 10000 });
  const submissions = await db.homeworkSubmissions.findMany({ where: { homeworkId: homework.id, studentId: student.id } });
  if (submissions.length !== 1 || submissions[0].submittedText !== 'إجابة الطالب للاختبار') throw Error('Submission was not persisted exactly once');
  const duplicate = await fetch(`http://localhost:8000/api/v1/students/me/homework/${homework.id}/submit`, { method: 'POST', headers, body: JSON.stringify({ submittedText: 'duplicate' }) });
  if (duplicate.status !== 409) throw Error(`Duplicate submission returned ${duplicate.status}`);
  await page.getByRole('link', { name: 'العودة لواجباتي' }).click();
  await page.getByRole('link', { name: new RegExp(marker) }).getByText('تم التسليم').waitFor({ timeout: 45000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/en/student/homework', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('link', { name: new RegExp(marker) }).getByText('Submitted', { exact: true }).waitFor({ timeout: 60000 });
  console.log('PASS mobile Arabic and desktop English homework, persisted status, duplicate and class/school access');
} finally {
  if (browser) await browser.close();
  if (homework) await db.homework.delete({ where: { id: homework.id } });
  await db.$disconnect();
}
