import { chromium, request as playwrightRequest } from 'playwright';

const frontendOrigin = process.env.PASSWORD_E2E_FRONTEND_URL ?? 'http://localhost:3001';
const backendOrigin = `${process.env.PASSWORD_E2E_BACKEND_URL ?? 'http://localhost:8000/api/v1'}`.replace(
  /\/+$/,
  '',
) + '/';
const email = process.env.PASSWORD_E2E_EMAIL;
const currentPassword = process.env.PASSWORD_E2E_CURRENT_PASSWORD;
const newPassword = process.env.PASSWORD_E2E_NEW_PASSWORD ?? 'NewPassword123!';

if (!email || !currentPassword) {
  console.error(
    'BLOCKED: set PASSWORD_E2E_EMAIL and PASSWORD_E2E_CURRENT_PASSWORD for the synthetic browser fixture.',
  );
  process.exit(2);
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PASSWORD_E2E_BROWSER_EXECUTABLE
    ? { executablePath: process.env.PASSWORD_E2E_BROWSER_EXECUTABLE }
    : {}),
});
const context = await browser.newContext();
const page = await context.newPage();
const api = await playwrightRequest.newContext({ baseURL: backendOrigin });

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

try {
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto(`${frontendOrigin}/ar/signin`, { waitUntil: 'domcontentloaded' });
  const arabicMetadata = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    bodyDirection: getComputedStyle(document.body).direction,
  }));
  assert(
    arabicMetadata.lang === 'ar' && arabicMetadata.dir === 'rtl' && arabicMetadata.bodyDirection === 'rtl',
    `Arabic RTL contract failed: ${JSON.stringify(arabicMetadata)}`,
  );

  await page.goto(`${frontendOrigin}/en/signin`, { waitUntil: 'domcontentloaded' });
  const englishMetadata = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    bodyDirection: getComputedStyle(document.body).direction,
  }));
  assert(
    englishMetadata.lang === 'en' && englishMetadata.dir === 'ltr' && englishMetadata.bodyDirection === 'ltr',
    `English LTR contract failed: ${JSON.stringify(englishMetadata)}`,
  );

  await page.getByLabel(/email|البريد الإلكتروني/i).fill(email);
  await page.getByLabel(/^password$|كلمة السر|كلمة المرور/i).fill(currentPassword);
  await page.getByRole('button', { name: /sign in|تسجيل الدخول/i }).click();
  await page.waitForURL((url) => url.pathname.includes('/force-change-password'), { timeout: 20_000 });

  const oldAccessToken = await context.cookies().then((cookies) =>
    cookies.find((cookie) => cookie.name === 'school_access_token')?.value,
  );
  assert(oldAccessToken, 'The login flow did not create an access-token cookie');

  await page.getByLabel(/current password|كلمة المرور الحالية/i).fill('WrongPassword123!');
  await page.getByLabel(/new password|كلمة السر الجديدة/i).fill(newPassword);
  await page.getByLabel(/confirm password|تأكيد كلمة السر/i).fill(newPassword);
  await page.getByRole('button', { name: /save|حفظ/i }).click();
  await page.getByText(/current password is incorrect|كلمة المرور الحالية غير صحيحة/i)
    .waitFor({ state: 'visible', timeout: 10_000 });

  await page.getByLabel(/current password|كلمة المرور الحالية/i).fill(currentPassword);
  await page.getByLabel(/new password|كلمة السر الجديدة/i).fill(newPassword);
  await page.getByLabel(/confirm password|تأكيد كلمة السر/i).fill('DifferentPassword123!');
  await page.getByRole('button', { name: /save|حفظ/i }).click();
  await page.getByText(/passwords do not match|كلمتا المرور غير متطابقتين/i)
    .waitFor({ state: 'visible', timeout: 10_000 });

  await page.getByLabel(/confirm password|تأكيد كلمة السر/i).fill(newPassword);
  await page.getByRole('button', { name: /save|حفظ/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/force-change-password'), { timeout: 20_000 });

  const staleResponse = await api.get('auth/me', {
    headers: { Authorization: `Bearer ${oldAccessToken}` },
    failOnStatusCode: false,
  });
  assert(staleResponse.status() === 401, `Old session was not revoked: ${staleResponse.status()}`);

  const freshLogin = await api.post('auth/login', {
    data: { email, password: newPassword, ipAddress: 'password-browser-e2e' },
    failOnStatusCode: false,
  });
  assert(freshLogin.status() === 200, `New password reauthentication failed: ${freshLogin.status()}`);

  const responsiveMetrics = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(
    responsiveMetrics.scrollWidth <= responsiveMetrics.width,
    `Password workflow overflowed the viewport: ${JSON.stringify(responsiveMetrics)}`,
  );

  console.log(JSON.stringify({
    status: 'PASS',
    checks: ['ar-rtl', 'en-ltr', 'wrong-current-password', 'mismatched-confirmation', 'successful-change', 'old-session-401', 'new-password-login-200', 'mobile-no-overflow'],
  }));
} finally {
  await api.dispose();
  await browser.close();
}
