import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = process.env.ADMISSION_E2E_URL || 'http://localhost:3000';
const email = process.env.ADMISSION_E2E_EMAIL;
const password = process.env.ADMISSION_E2E_PASSWORD;
if (!email || !password) throw new Error('Set ADMISSION_E2E_EMAIL and ADMISSION_E2E_PASSWORD for a local seeded admin.');

const screenshotDir = join(tmpdir(), 'school-admission-e2e');
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.ADMISSION_E2E_BROWSER || 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const checks = [];
function assert(condition, name) {
  checks.push({ name, passed: Boolean(condition) });
  if (!condition) throw new Error(`FAILED: ${name}`);
  console.log(`PASS: ${name}`);
}

try {
  await page.goto(`${origin}/ar/signin`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /تسجيل الدخول|sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 45000 });
  await page.goto(`${origin}/ar/admin/students/admission`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'تسجيل طالب جديد' }).waitFor({ timeout: 45000 });
  assert(await page.locator('html').getAttribute('dir') === 'rtl', 'Arabic RTL');
  await page.getByRole('button', { name: 'متابعة' }).click();
  assert(await page.getByRole('alert').filter({ hasText: 'أدخل اسم الطالب' }).isVisible(), 'Required name is explained on the current step');
  const marker = Date.now().toString();
  await page.getByLabel('اسم الطالب', { exact: false }).fill(`طالب تجربة ${marker}`);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await page.getByRole('button', { name: 'إنشاء ولي أمر جديد' }).click();
  await page.locator('#admission-guardianName').fill(`ولي أمر تجربة ${marker}`);
  await page.getByRole('button', { name: 'متابعة' }).click();
  assert(await page.getByRole('alert').filter({ hasText: 'أكمل اسم ولي الأمر' }).isVisible(), 'Incomplete guardian is not silently dropped');
  await page.getByLabel('بريد ولي الأمر', { exact: false }).fill(`admission${marker}@mostaqbal.edu.eg`);
  await page.getByRole('button', { name: 'متابعة' }).click();
  if (process.env.ADMISSION_E2E_ENROLL_NOW === 'true') {
    await page.waitForFunction(() => Boolean(document.querySelector('#admission-academicYear')?.value), { timeout: 30000 });
    assert(true, 'Current academic year is selected');
    await page.waitForFunction(() => document.querySelectorAll('#admission-gradeLevel option').length > 1, { timeout: 30000 });
    await page.locator('#admission-gradeLevel').selectOption({ index: 1 });
    await page.waitForFunction(() => document.querySelectorAll('#admission-class option').length > 1, { timeout: 30000 });
    await page.locator('#admission-class').selectOption({ index: 1 });
  } else {
    await page.getByRole('button', { name: 'إنشاء ملف الطالب فقط' }).click();
  }
  await page.getByRole('button', { name: 'متابعة' }).click();
  assert(await page.getByText(`ولي أمر تجربة ${marker}`, { exact: true }).isVisible(), 'Review includes guardian');
  await page.screenshot({ path: join(screenshotDir, 'admission-ar-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500); // allow the existing sidebar transition to finish
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile layout has no horizontal overflow');
  assert(await page.locator('.page-shell').evaluate((element) => element.getBoundingClientRect().width >= innerWidth * 0.9), 'Mobile content uses available width');
  await page.screenshot({ path: join(screenshotDir, 'admission-ar-mobile.png'), fullPage: true });
  if (process.env.ADMISSION_E2E_CREATE === 'true') {
    let firstRequest;
    let firstStudentId;
    if (process.env.ADMISSION_E2E_SIMULATE_UNKNOWN === 'true') {
      let attempts = 0;
      await page.route('**/student-admissions', async (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        attempts++;
        if (attempts === 1) {
          firstRequest = route.request().postDataJSON();
          const serverResponse = await route.fetch();
          if (!serverResponse.ok()) throw new Error(`Initial registration failed: ${serverResponse.status()}`);
          firstStudentId = (await serverResponse.json()).student.id;
        }
        await route.abort();
      });
      await page.getByRole('button', { name: 'تسجيل الطالب', exact: true }).click();
      await page.getByRole('alert').filter({ hasText: 'تعذر التأكد من نتيجة التسجيل' }).waitFor({ timeout: 45000 });
      assert(await page.getByRole('button', { name: 'رجوع', exact: true }).isDisabled(), 'Unknown result preserves the original request');
      await page.unroute('**/student-admissions');
    }
    const responsePromise = page.waitForResponse((response) => response.url().includes('/student-admissions') && response.request().method() === 'POST', { timeout: 45000 });
    await page.getByRole('button', { name: process.env.ADMISSION_E2E_SIMULATE_UNKNOWN === 'true' ? 'إعادة محاولة التسجيل نفسه' : 'تسجيل الطالب', exact: true }).click();
    const response = await responsePromise;
    assert(response.ok(), `Registration API succeeded (${response.status()})`);
    if (firstRequest) {
      assert(response.request().postDataJSON().admissionKey === firstRequest.admissionKey, 'Retry uses the original admission key');
      assert((await response.json()).student.id === firstStudentId, 'Retry returns the original student');
    }
    await page.waitForURL(/\/admin\/students\/[^/]+$/, { timeout: 30000 });
    assert(true, 'Redirected to the created student');
  } else {
    console.log('SKIP: Set ADMISSION_E2E_CREATE=true to submit one synthetic student and guardian.');
  }
  const englishPage = await context.newPage();
  await englishPage.setViewportSize({ width: 390, height: 844 });
  await englishPage.goto(`${origin}/en/admin/students/admission`, { waitUntil: 'domcontentloaded' });
  await englishPage.getByRole('heading', { name: 'Register a student' }).waitFor({ timeout: 45000 });
  assert(await englishPage.locator('html').getAttribute('dir') === 'ltr', 'English LTR');
  assert(await englishPage.locator('.page-shell').evaluate((element) => element.getBoundingClientRect().width >= innerWidth * 0.9), 'English mobile content uses available width');
  await englishPage.screenshot({ path: join(screenshotDir, 'admission-en-mobile.png'), fullPage: true });
  console.log(`Completed ${checks.length} browser checks. Screenshots: ${screenshotDir}`);
} finally {
  await context.close();
  await browser.close();
}
