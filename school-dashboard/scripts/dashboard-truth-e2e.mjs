import { chromium } from 'playwright';

const origin = process.env.DASHBOARD_E2E_URL || 'http://localhost:3000';
const apiOrigin = process.env.DASHBOARD_E2E_API_ORIGIN || 'http://localhost:8001';
const email = process.env.DASHBOARD_E2E_EMAIL;
const password = process.env.DASHBOARD_E2E_PASSWORD;
if (!email || !password) throw new Error('Set DASHBOARD_E2E_EMAIL and DASHBOARD_E2E_PASSWORD for a local seeded admin');
const browser = await chromium.launch({ headless: true, channel: process.env.DASHBOARD_E2E_BROWSER || 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

try {
  await page.goto(`${origin}/ar/signin`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /تسجيل الدخول|sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 45000 });

  // Keep all other traffic on the existing app; point these two reads at the tested API.
  await page.route(/\/dashboard\/(executive|intelligence)(\?.*)?$/, async (route) => {
    const original = new URL(route.request().url());
    const api = new URL(apiOrigin);
    original.protocol = api.protocol;
    original.host = api.host;
    const response = await route.fetch({ url: original.toString() });
    if (!response.ok()) throw new Error(`Dashboard API returned ${response.status()}`);
    const body = await response.json();
    const data = body.data || body;
    if (original.pathname.endsWith('/executive')) {
      data.kpis.attendance.todayAttendanceRate = null;
      data.kpis.academic.averageGrade = null;
      data.kpis.academic.passingRate = null;
      data.kpis.finance.collectionRate = null;
      data.financialIntelligence.billedVsCollectedMonthly = [];
      data.financialIntelligence.dayCloseStatus = null;
    }
    await route.fulfill({ response, json: body });
  });

  await page.goto(`${origin}/ar/admin`, { waitUntil: 'domcontentloaded' });
  await page.getByText('لم يُسجل الحضور اليوم بعد', { exact: true }).waitFor({ timeout: 60000 });
  await page.getByText('لا توجد درجات مسجلة بعد', { exact: true }).first().waitFor();
  console.log('PASS: main admin page loads real KPI data and missing-data states');
  await page.goto(`${origin}/ar/admin/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByText('لا توجد فواتير في الفترة المعروضة', { exact: true }).waitFor();
  await page.getByText('حالة المطابقة غير متاحة', { exact: true }).waitFor();
  if (await page.locator('html').getAttribute('dir') !== 'rtl') throw new Error('Arabic direction is not RTL');
  console.log('PASS: Arabic dashboard shows unavailable values without fabricated data');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  if (!await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) throw new Error('Mobile dashboard overflows horizontally');
  console.log('PASS: Arabic mobile dashboard has no horizontal overflow');

  await page.goto(`${origin}/en/admin/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByText('No attendance has been recorded today', { exact: true }).waitFor({ timeout: 60000 });
  await page.getByText('Reconciliation status unavailable', { exact: true }).waitFor();
  if (await page.locator('html').getAttribute('dir') !== 'ltr') throw new Error('English direction is not LTR');
  console.log('PASS: English dashboard shows unavailable values in LTR');
} finally {
  await browser.close();
}
