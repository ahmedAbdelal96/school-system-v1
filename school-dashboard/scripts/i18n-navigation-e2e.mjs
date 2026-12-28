import { chromium } from 'playwright';

const origin = process.env.I18N_E2E_ORIGIN ?? 'http://localhost:3000';
const email = process.env.I18N_E2E_TEACHER_EMAIL;
const password = process.env.I18N_E2E_TEACHER_PASSWORD;

if (!email || !password) {
  console.error('Set I18N_E2E_TEACHER_EMAIL and I18N_E2E_TEACHER_PASSWORD.');
  process.exit(2);
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.I18N_E2E_BROWSER ? { executablePath: process.env.I18N_E2E_BROWSER } : {}),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.setDefaultTimeout(120000);
page.on('console', (message) => {
  if (/MISSING_MESSAGE|Missing translation|Could not resolve/i.test(message.text())) {
    errors.push(message.text());
  }
});
page.on('pageerror', (error) => errors.push(error.message));

try {
  await page.goto(`${origin}/ar/signin`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('form button[type=submit]').click();
  await page.waitForURL(/\/ar\/teacher\//, { timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.lang === 'ar' && document.documentElement.dir === 'rtl');

  // The sidebar item can be inside a collapsed group; activating the real link
  // still exercises Next's client navigation and its persistent layouts.
  await page.locator('a[href="/ar/teacher/grades"]').first().evaluate((link) => link.click());
  await page.waitForURL(/\/ar\/teacher\/grades$/, { timeout: 120000 });

  const dropdown = page.getByRole('button', { name: 'تغيير اللغة' });
  if (await dropdown.count()) {
    await dropdown.click();
    await page.getByRole('button', { name: /English/ }).last().click();
  } else {
    await page.getByRole('button', { name: 'Switch to English' }).click();
  }
  await page.waitForURL(/\/en\/teacher\/grades$/, { timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr');
  await page.waitForTimeout(2000);
  if (errors.length) throw new Error(`Translation or browser errors: ${errors.join('; ')}`);
  console.log('Arabic and English teacher navigation passed.');
} finally {
  await browser.close();
}
