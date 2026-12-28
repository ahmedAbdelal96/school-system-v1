const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const ar = require('../messages/ar/common.json').systemErrors;
const en = require('../messages/en/common.json').systemErrors;

async function main() {
  const backend = process.env.ERROR_TEST_BACKEND ?? 'http://localhost:8000/api/v1';
  try {
    await fetch(backend, { signal: AbortSignal.timeout(3000) });
    throw new Error('Stop the local backend before running this outage test.');
  } catch (error) {
    if (error.message === 'Stop the local backend before running this outage test.') throw error;
  }
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.ERROR_TEST_BROWSER ? { executablePath: process.env.ERROR_TEST_BROWSER } : {}),
  });
  try {
    for (const [locale, messages] of [['ar', ar], ['en', en]]) {
      const page = await browser.newPage();
      page.setDefaultTimeout(90000);
      await page.goto(`${process.env.ERROR_TEST_FRONTEND ?? 'http://localhost:3000'}/${locale}/signin`, { waitUntil: 'networkidle', timeout: 120000 });
      // Confirm React has attached handlers before attempting the form.
      await page.locator('summary').click();
      const quickFill = page.getByRole('button', { name: /Super Admin/ });
      for (let attempt = 0; attempt < 30; attempt++) {
        await quickFill.click();
        if ((await page.locator('#email').inputValue()).includes('seeded-eg.local')) break;
        await page.waitForTimeout(1000);
      }
      assert.match(await page.locator('#email').inputValue(), /seeded-eg\.local/);
      await page.locator('#email').fill('test@example.com');
      await page.locator('#password').fill('test12345');
      await page.locator('form button[type=submit]').click();
      const alert = page.getByRole('alert').filter({ hasText: messages.connection });
      await alert.waitFor();
      assert.equal(await alert.innerText(), messages.connection);
      assert.equal(await page.locator('#email').inputValue(), 'test@example.com');
      assert.equal(await page.locator('#password').inputValue(), 'test12345');
      await page.close();
    }
    console.log('Login outage messages and preserved inputs passed in Arabic and English.');
  } finally {
    await browser.close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
