const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const origin = process.env.PORTAL_TEST_FRONTEND || 'http://localhost:3000';
  const email = process.env.PORTAL_TEST_SCHOOL_EMAIL;
  const password = process.env.PORTAL_TEST_PASSWORD;
  if (!email || !password) throw new Error('Set the school fixture credentials.');
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PORTAL_TEST_BROWSER ? { executablePath: process.env.PORTAL_TEST_BROWSER } : {}),
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(120000);
    await page.goto(`${origin}/ar/signin?callbackUrl=%252F`, { waitUntil: 'networkidle', timeout: 120000 });
    await page.locator('summary').click();
    const button = page.getByRole('button', { name: /Giza School Admin/ });
    for (let attempt = 0; attempt < 30; attempt++) {
      await button.click();
      if ((await page.locator('#email').inputValue()).includes('@')) break;
      await page.waitForTimeout(1000);
    }
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(/\/ar\/admin\/dashboard(?:\?|$)/, { timeout: 120000 });
    await page.getByText(email, { exact: true }).first().waitFor({ state: 'visible', timeout: 120000 });
    assert.equal(await page.getByText('Platform Management Dashboard', { exact: true }).count(), 0);
    await page.goto(`${origin}/ar/super-admin/dashboard`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForURL(/\/ar\/admin\/dashboard(?:\?|$)/, { timeout: 120000 });
    assert.equal(await page.getByText('Platform Management Dashboard', { exact: true }).count(), 0);
    console.log('School admin login, visible identity, and platform-page denial passed.');
  } finally {
    await browser.close();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
