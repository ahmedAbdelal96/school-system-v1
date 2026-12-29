import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== 'localhost' || target.pathname !== '/smart_school_system') throw Error('Expected local development database');
const { PrismaClient } = backend('@prisma/client');
const db = new PrismaClient();
const api = 'http://localhost:8000/api/v1';
let browser, schoolId, original, adminToken;
async function login(email) {
  const response = await fetch(`${api}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.${Math.ceil(Math.random()*200)}.${Math.ceil(Math.random()*200)}.${Math.ceil(Math.random()*200)}` }, body: JSON.stringify({ email, password: process.env.SEED_PASSWORD || 'School@2026' }) });
  if (!response.ok) throw Error(`Login failed: ${response.status}`);
  return response.json();
}
try {
  const admin = await db.users.findFirstOrThrow({ where: { schoolId: { not: null }, email: { not: null }, status: 'Active', isDeleted: false, roles: { name: 'Admin' } } });
  schoolId = admin.schoolId;
  original = await db.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
  const parent = await db.users.findFirstOrThrow({ where: { schoolId, email: { not: null }, status: 'Active', isDeleted: false, roles: { name: 'Parent' } } });
  const auth = await login(admin.email); adminToken = auth.accessToken;
  const parentAuth = await login(parent.email);
  const denied = await fetch(`${api}/notifications/channel-settings`, { headers: { authorization: `Bearer ${parentAuth.accessToken}` } });
  if (denied.status !== 403) throw Error(`Parent settings access returned ${denied.status}`);
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.context().addCookies([
    { name: 'school_access_token', value: auth.accessToken, domain: 'localhost', path: '/' },
    { name: 'school_refresh_token', value: auth.refreshToken, domain: 'localhost', path: '/' },
    { name: 'school_tenant_id', value: schoolId, domain: 'localhost', path: '/' },
    { name: 'school_user_role', value: 'Admin', domain: 'localhost', path: '/' },
  ]);
  await page.goto('http://localhost:3000/ar/admin/notifications', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 60000 });
  const settings = page.locator('section').filter({ has: page.getByRole('heading', { name: 'قنوات إرسال الإشعارات' }) });
  for (let attempt = 0; attempt < 5 && !(await settings.count()); attempt++) {
    await page.getByRole('button', { name: 'قنوات الإرسال' }).click({ timeout: 60000 });
    await page.waitForTimeout(1500);
  }
  if (!(await settings.count())) throw Error(`Settings did not appear: ${(await page.locator('body').innerText()).slice(-700)}`);
  await settings.waitFor({ timeout: 60000 });
  const email = settings.getByRole('checkbox', { name: /البريد الإلكتروني/ });
  await email.waitFor({ timeout: 60000 });
  const oldValue = await email.isChecked();
  const [savedResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/notifications/channel-settings') && response.request().method() === 'PATCH', { timeout: 30000 }),
    email.click({ timeout: 30000 }),
  ]);
  if (!savedResponse.ok()) throw Error(`Settings save failed: ${savedResponse.status()} ${await savedResponse.text()}`);
  const saved = await db.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
  if (saved.notificationEmailEnabled === oldValue) throw Error('Settings did not persist');
  const inApp = settings.getByRole('checkbox', { name: /داخل المنصة/ });
  const previousInApp = await inApp.isChecked();
  const [inAppResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/notifications/channel-settings') && response.request().method() === 'PATCH', { timeout: 30000 }),
    inApp.click({ timeout: 30000 }),
  ]);
  if (!inAppResponse.ok()) throw Error(`In-app settings save failed: ${inAppResponse.status()}`);
  const after = await db.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
  if (after.notificationInAppEnabled === previousInApp) throw Error('In-app setting did not persist');
  console.log('PASS: mobile school in-app and email settings persist; parent is denied settings access');
} finally {
  if (browser) await browser.close();
  if (schoolId && original && adminToken) {
    await fetch(`${api}/notifications/channel-settings`, { method: 'PATCH', headers: { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ notificationEmailEnabled: original.notificationEmailEnabled, notificationInAppEnabled: original.notificationInAppEnabled }) });
  }
  await db.$disconnect();
}
