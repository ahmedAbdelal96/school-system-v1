import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const url = new URL(process.env.DATABASE_URL || '');
if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw Error('Expected local development database');
const { PrismaClient } = backend('@prisma/client');
const db = new PrismaClient();
const marker = `medical-ui-${randomUUID()}`;
let browser;
try {
  const link = await db.parentStudents.findFirstOrThrow({ where: { parentId: { not: null }, studentId: { not: null }, schoolId: { not: null }, users: { email: { not: null }, isDeleted: false } }, include: { users: true } });
  const { schoolId, studentId, parentId } = link;
  for (let i = 0; i < 11; i++) await db.medicalRecords.create({ data: { schoolId, studentId, diagnosis: `${marker}-${i}`, treatment: 'daily treatment', date: new Date('2100-01-01') } });
  const loginResponse = await fetch('http://localhost:8000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: link.users.email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  const login = await loginResponse.json();
  if (!loginResponse.ok) throw Error(`Parent login failed (${loginResponse.status})`);
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.context().addCookies([
    { name: 'school_access_token', value: login.accessToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_refresh_token', value: login.refreshToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_tenant_id', value: schoolId, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_user_role', value: 'Parent', domain: 'localhost', path: '/', sameSite: 'Lax' },
  ]);
  await page.goto(`http://localhost:3000/ar/parent/children/${studentId}/medical`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByText('البيانات غير متاحة حاليًا').first().waitFor({ timeout: 60000 });
  if (await page.getByText('البيانات غير متاحة حاليًا').count() !== 2) throw Error('Unconfirmed medical facts must both be unavailable');
  await page.getByText(marker, { exact: false }).first().waitFor({ timeout: 45000 });
  const firstPage = await page.getByText(marker, { exact: false }).allTextContents();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByText('2 /', { exact: false }).first().waitFor({ timeout: 45000 });
  await page.waitForFunction((items) => [...document.querySelectorAll('p')].some((element) => element.textContent?.includes('medical-ui-') && !items.includes(element.textContent)), firstPage, { timeout: 45000 });
  const unrelated = await db.students.findFirstOrThrow({ where: { schoolId, isDeleted: false, parentStudents: { none: { parentId } } }, select: { id: true } });
  const denied = await fetch(`http://localhost:8000/api/v1/medical/my-children/${unrelated.id}/summary`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  if (![403, 404].includes(denied.status)) throw Error(`Parent accessed unrelated student (${denied.status})`);
  console.log('PASS parent medical mobile history, pagination, unavailable facts, ownership');
} finally {
  if (browser) await browser.close();
  await db.medicalRecords.deleteMany({ where: { diagnosis: { startsWith: marker } } });
  await db.$disconnect();
}
