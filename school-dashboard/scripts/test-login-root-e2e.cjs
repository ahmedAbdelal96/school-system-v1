const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const origin = process.env.LOGIN_TEST_ORIGIN || 'http://localhost:3000';
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.LOGIN_TEST_BROWSER ? { executablePath: process.env.LOGIN_TEST_BROWSER } : {}),
  });
  try {
    const scenarios = [
      { path: '/', account: /IT Support/, destination: /\/ar\/super-admin\/dashboard(?:\?|$)/, denied: '/ar/admin/dashboard', target: '/ar/super-admin/dashboard' },
      { path: '/ar/signin?callbackUrl=%252F', account: /IT Support/, destination: /\/ar\/super-admin\/dashboard(?:\?|$)/, denied: '/ar/admin/dashboard', target: '/ar/super-admin/dashboard' },
      { path: '/', account: /Giza School Admin/, destination: /\/ar\/admin\/dashboard(?:\?|$)/, denied: '/ar/super-admin/dashboard', target: '/ar/admin/dashboard' },
      { path: '/ar/signin?callbackUrl=%252F', account: /Giza School Admin/, destination: /\/ar\/admin\/dashboard(?:\?|$)/, denied: '/ar/super-admin/dashboard', target: '/ar/admin/dashboard' },
    ];
    for (const { path, account: accountName, destination, denied, target } of scenarios) {
      const page = await browser.newPage();
      page.setDefaultTimeout(120000);
      await page.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 120000 });
      await page.locator('summary').click();
      const account = page.getByRole('button', { name: accountName });
      for (let attempt = 0; attempt < 30; attempt++) {
        await account.click();
        if ((await page.locator('#email').inputValue()).includes('@')) break;
        await page.waitForTimeout(1000);
      }
      assert.match(await page.locator('#email').inputValue(), /@/);
      await page.locator('form button[type="submit"]').click();
      await page.waitForURL(destination, { timeout: 120000 });
      const blocked = await page.request.get(`${origin}${denied}`, { maxRedirects: 0 });
      assert.equal(blocked.status(), 307);
      assert.equal(new URL(blocked.headers().location, origin).pathname, target);
      await page.close();
    }
    console.log('Root and legacy callback login passed for IT Support and school Admin.');
  } finally {
    await browser.close();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
