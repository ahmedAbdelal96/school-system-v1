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
const browserErrors = [];
let passwordMutationRequests = 0;

page.on('pageerror', (error) => browserErrors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
});
page.on('request', (request) => {
  if (
    request.method() === 'PATCH' &&
    request.url().includes('/users/me/password')
  ) {
    passwordMutationRequests += 1;
  }
});

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const loginStatus = async (password) => {
  const response = await api.post('auth/login', {
    data: { email, password, ipAddress: 'password-self-service-browser-e2e' },
    failOnStatusCode: false,
  });
  return response;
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
  await page.waitForURL((url) => !url.pathname.includes('/signin') && !url.pathname.includes('/force-change-password'), {
    timeout: 20_000,
  });

  const oldAccessToken = await context.cookies().then((cookies) =>
    cookies.find((cookie) => cookie.name === 'school_access_token')?.value,
  );
  assert(oldAccessToken, 'The ordinary login flow did not create an access-token cookie');

  await page.goto(`${frontendOrigin}/en/profile`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /account settings/i }).waitFor({ state: 'visible', timeout: 10_000 });
  await page.getByLabel(/current password/i).fill('WrongPassword123!');
  await page.getByLabel(/new password/i).fill(newPassword);
  await page.getByLabel(/confirm password/i).fill(newPassword);
  await page.getByRole('button', { name: /save|change password/i }).click();
  await page.getByText(/current password is incorrect/i).waitFor({ state: 'visible', timeout: 10_000 });
  assert(passwordMutationRequests === 1, `Wrong-current submission was duplicated: ${passwordMutationRequests}`);

  const wrongPasswordSession = await api.get('auth/me', {
    headers: { Authorization: `Bearer ${oldAccessToken}` },
    failOnStatusCode: false,
  });
  assert(wrongPasswordSession.status() === 200, `Wrong-current form lost the session: ${wrongPasswordSession.status()}`);
  assert((await loginStatus(currentPassword)).status() === 200, 'Wrong-current form changed the existing password');

  await page.getByLabel(/current password/i).fill(currentPassword);
  await page.getByLabel(/new password/i).fill(newPassword);
  await page.getByLabel(/confirm password/i).fill('DifferentPassword123!');
  await page.getByRole('button', { name: /save|change password/i }).click();
  await page.getByText(/passwords do not match/i).waitFor({ state: 'visible', timeout: 10_000 });
  assert(passwordMutationRequests === 1, 'Client-side mismatch unexpectedly called the password API');
  assert((await loginStatus(currentPassword)).status() === 200, 'Mismatched confirmation changed the password');

  await page.getByLabel(/confirm password/i).fill(newPassword);
  await page.getByRole('button', { name: /save|change password/i }).click();
  await page.waitForURL((url) => url.pathname.includes('/signin'), { timeout: 20_000 });
  await page.getByText(/your password changed/i).waitFor({ state: 'visible', timeout: 10_000 });
  assert(passwordMutationRequests === 2, `Successful submission count was ${passwordMutationRequests}, expected 2 total`);

  const staleResponse = await api.get('auth/me', {
    headers: { Authorization: `Bearer ${oldAccessToken}` },
    failOnStatusCode: false,
  });
  assert(staleResponse.status() === 401, `Old session was not revoked: ${staleResponse.status()}`);
  assert((await loginStatus(currentPassword)).status() === 401, 'The old password still authenticates');

  const freshLogin = await loginStatus(newPassword);
  assert(freshLogin.status() === 200, `New password reauthentication failed: ${freshLogin.status()}`);
  const freshBody = await freshLogin.json();
  const freshData = freshBody.data ?? freshBody;
  const freshAccessToken = freshData.accessToken;
  assert(freshAccessToken, 'Fresh login did not return an access token');

  await context.addCookies([
    { name: 'school_access_token', value: freshAccessToken, url: frontendOrigin },
    {
      name: 'school_user_role',
      value: freshData.user?.roles?.[0] ?? freshData.user?.role ?? 'Superadmin',
      url: frontendOrigin,
    },
  ]);
  await page.goto(`${frontendOrigin}/en/profile`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /account settings/i }).waitFor({ state: 'visible', timeout: 10_000 });

  const responsiveMetrics = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(
    responsiveMetrics.scrollWidth <= responsiveMetrics.width,
    `Password workflow overflowed the viewport: ${JSON.stringify(responsiveMetrics)}`,
  );
  const formAccessibility = await page.evaluate(() => {
    const form = document.querySelector('form');
    const inputs = Array.from(form?.querySelectorAll('input') ?? []);
    return {
      labelledInputs: inputs.length === 3 && inputs.every((input) => Boolean(input.id && input.autocomplete)),
      submitButton: Boolean(form?.querySelector('button[type="submit"]')),
    };
  });
  assert(formAccessibility.labelledInputs && formAccessibility.submitButton, 'Password form accessibility contract failed');
  assert(browserErrors.length === 0, `Browser console errors: ${browserErrors.join(' | ')}`);

  console.log(JSON.stringify({
    status: 'PASS',
    checks: [
      'ordinary-login-not-forced',
      'profile-entrypoint',
      'ar-rtl',
      'en-ltr',
      'wrong-current-password-keeps-session',
      'mismatched-confirmation-keeps-password',
      'successful-change-redirects-to-reauthentication',
      'old-session-401',
      'old-password-401',
      'new-password-login-200',
      'new-session-profile-access',
      'mobile-no-overflow',
      'labelled-keyboard-form',
      'no-browser-errors',
    ],
  }));
} finally {
  await api.dispose();
  await browser.close();
}
