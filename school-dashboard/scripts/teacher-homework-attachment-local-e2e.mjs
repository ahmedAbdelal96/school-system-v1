import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== 'localhost' || target.pathname !== '/smart_school_system') throw Error('Expected local development database');
const { PrismaClient } = backend('@prisma/client');
const db = new PrismaClient();
const api = 'http://localhost:8000/api/v1';
const marker = `ملف واجب ${randomUUID()}`;
let homework, browser, teacherToken;
const uploads = [];
async function login(email) { const response = await fetch(`${api}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.${Math.floor(Math.random()*200)+1}.${Math.floor(Math.random()*200)+1}.${Math.floor(Math.random()*200)+1}` }, body: JSON.stringify({ email, password: process.env.SEED_PASSWORD || 'School@2026' }) }); if (!response.ok) throw Error(`login ${response.status}`); return response.json(); }
async function cookies(page, data, school, role) { await page.context().addCookies([{ name: 'school_access_token', value: data.accessToken, domain: 'localhost', path: '/' }, { name: 'school_refresh_token', value: data.refreshToken, domain: 'localhost', path: '/' }, { name: 'school_tenant_id', value: school, domain: 'localhost', path: '/' }, { name: 'school_user_role', value: role, domain: 'localhost', path: '/' }]); }
async function upload(token, name, type, buffer, expected = 201) { const form = new FormData(); form.append('file', new Blob([buffer], { type }), name); const response = await fetch(`${api}/homework/teacher/me/${homework.id}/attachment`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form }); const body = await response.text(); if (response.status !== expected) throw Error(`upload ${name}: ${response.status} ${body}`); if (response.ok) { const parsed = JSON.parse(body); uploads.push(parsed.data.id); return parsed.data.id; } }
try {
  const link = await db.parentStudents.findFirstOrThrow({ where: { schoolId: { not: null }, users: { email: { not: null }, status: 'Active', isDeleted: false }, students: { status: 'Active', isDeleted: false, users: { email: { not: null }, status: 'Active' }, studentAcademicYears: { some: { placementStatus: 'assigned' } } } }, include: { users: true, students: { include: { users: true } } } });
  const student = link.students, schoolId = student.schoolId;
  const sample = await db.homework.findFirstOrThrow({ where: { schoolId, classId: student.classId }, include: { teacher: { include: { users: true } } } });
  const otherStudent = await db.students.findFirstOrThrow({ where: { schoolId, classId: { not: student.classId }, status: 'Active', isDeleted: false, users: { email: { not: null }, status: 'Active' } }, include: { users: true } });
  const foreignStudent = await db.students.findFirstOrThrow({ where: { schoolId: { not: schoolId }, status: 'Active', isDeleted: false, users: { email: { not: null }, status: 'Active' } }, include: { users: true } });
  const otherTeacher = await db.teachers.findFirstOrThrow({ where: { schoolId, id: { not: sample.teacherId }, isDeleted: false, users: { email: { not: null }, status: 'Active' } }, include: { users: true } });
  homework = await db.homework.create({ data: { schoolId, classId: student.classId, subjectId: sample.subjectId, teacherId: sample.teacherId, title: marker, titleAr: marker, description: 'تدريب للطلاب', dueDate: new Date('2000-01-01T00:00:00.000Z'), totalMarks: 10 } });
  const [teacher, parent, studentLogin, other, foreign, wrongTeacher] = await Promise.all([login(sample.teacher.users.email), login(link.users.email), login(student.users.email), login(otherStudent.users.email), login(foreignStudent.users.email), login(otherTeacher.users.email)]); teacherToken = teacher.accessToken;
  const py = "import io,base64,json,tempfile,subprocess,pathlib;from docx import Document;d=Document();d.add_paragraph('School homework test');b=io.BytesIO();d.save(b);t=tempfile.TemporaryDirectory();p=pathlib.Path(t.name);(p/'homework.docx').write_bytes(b.getvalue());subprocess.run(['libreoffice','-env:UserInstallation=file://'+str(p/'profile'),'--headless','--convert-to','doc:MS Word 97','--outdir',str(p),str(p/'homework.docx')],check=True,stdout=subprocess.DEVNULL);print(json.dumps({'doc':base64.b64encode((p/'homework.doc').read_bytes()).decode(),'docx':base64.b64encode(b.getvalue()).decode()}))";
  const fixtures = JSON.parse(execFileSync('wsl.exe', ['-d', 'Ubuntu', '--', 'python3', '-c', py], { encoding: 'utf8' }).trim());
  const doc = Buffer.from(fixtures.doc, 'base64');
  const docx = Buffer.from(fixtures.docx, 'base64');
  const docId = await upload(teacher.accessToken, 'work.doc', 'application/msword', doc);
  for (const [label, token] of [['teacher', teacher.accessToken], ['student', studentLogin.accessToken], ['parent', parent.accessToken]]) { const response = await fetch(`${api}/uploads/${docId}/content`, { headers: { authorization: `Bearer ${token}` } }); if (!response.ok || !Buffer.from(await response.arrayBuffer()).equals(doc)) throw Error(`${label} DOC content mismatch`); }
  await upload(wrongTeacher.accessToken, 'work.doc', 'application/msword', doc, 403);
  const docxId = await upload(teacher.accessToken, 'work.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx);
  for (const [label, token, allowed] of [['teacher', teacher.accessToken, true], ['student', studentLogin.accessToken, true], ['parent', parent.accessToken, true], ['other-class', other.accessToken, false], ['other-school', foreign.accessToken, false]]) { const response = await fetch(`${api}/uploads/${docxId}/content`, { headers: { authorization: `Bearer ${token}` } }); if (allowed ? response.status !== 200 : ![403, 404].includes(response.status)) throw Error(`${label} attachment access ${response.status}`); if (allowed && !Buffer.from(await response.arrayBuffer()).equals(docx)) throw Error(`${label} content mismatch`); }
  const replaced = await fetch(`${api}/uploads/${docId}/content`, { headers: { authorization: `Bearer ${studentLogin.accessToken}` } }); if (![403,404].includes(replaced.status)) throw Error('Replaced attachment still accessible to student');
  const bad = await upload(teacher.accessToken, 'bad.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('not-a-document'), 400);
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); await cookies(page, studentLogin, schoolId, 'Student'); await page.goto(`http://localhost:3000/ar/student/homework/${homework.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await page.getByRole('button', { name: 'فتح مرفق الواجب' }).waitFor({ timeout: 90000 });
  const parentPage = await browser.newPage({ viewport: { width: 390, height: 844 } }); await cookies(parentPage, parent, schoolId, 'Parent'); await parentPage.goto(`http://localhost:3000/ar/parent/children/${student.id}/homework`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await parentPage.getByText(marker, { exact: true }).waitFor({ timeout: 90000 }); await parentPage.getByRole('button', { name: 'فتح مرفق الواجب' }).first().waitFor();
  const teacherPage = await browser.newPage({ viewport: { width: 1440, height: 900 } }); await cookies(teacherPage, teacher, schoolId, 'Teacher');
  await teacherPage.goto(`http://localhost:3000/ar/teacher/homework/${homework.id}/edit`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await teacherPage.locator('#homework-attachment').setInputFiles({ name: 'teacher.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx }, { timeout: 90000 });
  const future = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  await teacherPage.locator('input[type=date]').fill(future);
  const fileSaved = teacherPage.waitForResponse(response => response.url().includes(`/homework/teacher/me/${homework.id}/attachment`) && response.request().method() === 'POST', { timeout: 90000 });
  await teacherPage.locator('button[type=submit]').click();
  const fileResponse = await fileSaved; if (!fileResponse.ok()) throw Error(`Teacher UI upload ${fileResponse.status()}`);
  const uiUpload = await fileResponse.json(); uploads.push(uiUpload.data.id);
  console.log('PASS teacher edit browser upload');
  console.log('PASS valid DOC and DOCX upload, content, replacement, teacher ownership, student/parent and cross-class/school access, mobile UI');
} finally {
  if (browser) await browser.close();
  for (const id of uploads) if (teacherToken) await fetch(`${api}/uploads/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${teacherToken}` } });
  if (homework) await db.homework.delete({ where: { id: homework.id } });
  await db.$disconnect();
}
