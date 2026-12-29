import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const url = new URL(process.env.DATABASE_URL || '');
if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw Error('Expected local development database');
const { PrismaClient } = backend('@prisma/client');
const db = new PrismaClient();
let browser;
try {
  const admin = await db.users.findFirstOrThrow({ where: { email: { not: null }, schoolId: { not: null }, isDeleted: false, roles: { name: 'Admin' } } });
  const student = await db.students.findFirstOrThrow({ where: { schoolId: admin.schoolId, isDeleted: false }, select: { id: true } });
  const loginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: admin.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  const login = await loginResponse.json();
  if (!loginResponse.ok) throw Error(`Admin login failed (${loginResponse.status})`);
  const response = await fetch(`http://localhost:8000/api/v1/students/${student.id}/intelligence`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  if (!response.ok) throw Error(`Student intelligence unavailable (${response.status})`);
  const body = await response.json();
  const intelligence = body.data;
  if (intelligence.radar.academicScore !== null || intelligence.radar.behavioralScore !== null || intelligence.radar.overallHealthScore !== null) throw Error('Unverified scores must not be presented as facts');
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.context().addCookies([
    { name: 'school_access_token', value: login.accessToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_refresh_token', value: login.refreshToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_tenant_id', value: admin.schoolId, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_user_role', value: 'Admin', domain: 'localhost', path: '/', sameSite: 'Lax' },
  ]);
  await page.goto(`http://localhost:3000/ar/admin/students/${student.id}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByText('ملخص الطالب', { exact: true }).first().waitFor({ timeout: 60000 });
  const behavior = page.locator('div').filter({ hasText: /^السلوك والانضباط/ }).filter({ hasText: '—' });
  if (!(await behavior.count())) throw Error('Unavailable behavior score was not presented as unknown');
  console.log('PASS student 360 mobile shows unverified scores as unavailable');
} finally {
  if (browser) await browser.close();
  await db.$disconnect();
}
