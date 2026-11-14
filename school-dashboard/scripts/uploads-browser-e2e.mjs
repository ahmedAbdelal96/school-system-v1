import { chromium } from 'playwright';

const frontendOrigin = process.env.UPLOADS_E2E_FRONTEND_URL ?? 'http://localhost:3001';
const email = process.env.UPLOADS_E2E_EMAIL ?? process.env.C5_ADMIN_EMAIL;
const password = process.env.UPLOADS_E2E_PASSWORD ?? process.env.C5_TEST_PASSWORD;

if (!email || !password) {
  console.error(
    'BLOCKED: set UPLOADS_E2E_EMAIL and UPLOADS_E2E_PASSWORD (or the existing C5 credentials) to run the real browser workflow.',
  );
  process.exit(2);
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.UPLOADS_E2E_BROWSER_EXECUTABLE
    ? { executablePath: process.env.UPLOADS_E2E_BROWSER_EXECUTABLE }
    : {}),
});
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();

await page.addInitScript(() => {
  window.__uploadUrlState = { created: [], revoked: [] };
  const createObjectUrl = URL.createObjectURL.bind(URL);
  const revokeObjectUrl = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (blob) => {
    const url = createObjectUrl(blob);
    window.__uploadUrlState.created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    window.__uploadUrlState.revoked.push(url);
    return revokeObjectUrl(url);
  };
  const nativeSetTimeout = window.setTimeout.bind(window);
  window.setTimeout = (handler, timeout, ...args) =>
    nativeSetTimeout(handler, timeout === 60_000 ? 250 : timeout, ...args);
});

async function login(locale) {
  await page.goto(`${frontendOrigin}/${locale}/signin`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /sign in|تسجيل الدخول/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 20_000 });
}

async function assertLocale(locale, direction) {
  const metadata = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    bodyDirection: getComputedStyle(document.body).direction,
  }));
  if (metadata.lang !== locale || metadata.dir !== direction || metadata.bodyDirection !== direction) {
    throw new Error(`Locale contract failed for ${locale}: ${JSON.stringify(metadata)}`);
  }
}

try {
  await login('en');
  await page.goto(`${frontendOrigin}/en/admin/uploads-storage`, { waitUntil: 'domcontentloaded' });
  await page.getByText(/Uploads & Storage/i).waitFor({ state: 'visible', timeout: 20_000 });
  await page.waitForTimeout(5_000);
  await assertLocale('en', 'ltr');

  let viewButton = page.locator('button[title="View"], button[title="عرض"]').first();
  if (!(await viewButton.count())) {
    await page.locator('#uploads-storage-file-input').setInputFiles({
      name: 'browser-proof.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nbrowser-proof'),
    });
    await page.getByRole('button', { name: /^Upload$|^رفع$/i }).click();
    await page.waitForTimeout(800);
    viewButton = page.locator('button[title="View"], button[title="عرض"]').first();
  }
  await viewButton.waitFor({ state: 'visible', timeout: 20_000 });
  const popupPromise = page.waitForEvent('popup');
  await viewButton.click();
  const popup = await popupPromise;
  await popup.waitForTimeout(500);
  if (!popup.url().startsWith('blob:')) throw new Error(`Preview did not open a blob URL: ${popup.url()}`);
  await popup.close();

  const downloadPromise = page.waitForEvent('download');
  await page.locator('button[title="Download"], button[title="تحميل"]').first().click();
  const download = await downloadPromise;
  if (!download.suggestedFilename()) throw new Error('Authenticated download did not provide a filename');

  await page.waitForTimeout(350);
  const urlState = await page.evaluate(() => window.__uploadUrlState);
  if (!urlState.created.length || !urlState.revoked.includes(urlState.created[0])) {
    throw new Error(`Object URL revocation was not observed: ${JSON.stringify(urlState)}`);
  }

  await page.route('**/uploads/*/content**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'Content-Disposition': 'inline' },
      body: '<!doctype html><script>window.__dashboardUploadPwned=true</script>',
    });
  });
  const activePagesBefore = context.pages().length;
  const activeDownloadPromise = page.waitForEvent('download');
  await page.locator('button[title="View"], button[title="عرض"]').first().click();
  const activeDownload = await activeDownloadPromise;
  if (!activeDownload.suggestedFilename()) throw new Error('Active content did not fall back to download');
  await page.waitForTimeout(250);
  if (context.pages().length !== activePagesBefore) throw new Error('Active content opened a preview tab');
  if (await page.evaluate(() => Boolean(window.__dashboardUploadPwned))) {
    throw new Error('Active content executed under the dashboard origin');
  }
  await page.unroute('**/uploads/*/content**');

  await page.route('**/uploads/*/content**', async (route) => {
    await route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'Forbidden' }) });
  });
  const pagesBeforeError = context.pages().length;
  await page.locator('button[title="View"], button[title="عرض"]').first().click();
  await page.getByText(/Failed to open file|تعذر فتح الملف/i).waitFor({ state: 'visible', timeout: 10_000 });
  if (context.pages().length !== pagesBeforeError) throw new Error('Authorization failure left a blank preview tab open');

  await page.unroute('**/uploads/*/content**');
  await page.goto(`${frontendOrigin}/ar/admin/uploads-storage`, { waitUntil: 'domcontentloaded' });
  await page.getByText(/الرفع والتخزين/).waitFor({ state: 'visible', timeout: 20_000 });
  await assertLocale('ar', 'rtl');

  console.log(
    JSON.stringify({
      status: 'PASS',
      checks: [
        'preview-new-tab',
        'download',
        'object-url-revocation',
        'active-content-download-no-execution',
        'error-tab-cleanup',
        'en-ltr',
        'ar-rtl',
      ],
    }),
  );
} finally {
  await browser.close();
}
