import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const frontendOrigin = process.env.C5_FRONTEND_URL ?? 'http://localhost:3001';
const artifactDirectory = resolve(process.cwd(), 'artifacts/c5-responsive-e2e');
const adminEmail = process.env.C5_ADMIN_EMAIL;
const teacherEmail = process.env.C5_TEACHER_EMAIL;
const testPassword = process.env.C5_TEST_PASSWORD;

const viewports = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 1024, height: 800 },
  mobile: { width: 390, height: 844 },
};

const results = {
  status: 'RUNNING',
  checks: [],
  screenshots: [],
  environment: { frontendOrigin, viewports },
};

function record(name, passed, details = '') {
  results.checks.push({ name, passed, details });
  if (!passed) {
    throw new Error(`${name}: ${details || 'check failed'}`);
  }
}

async function screenshot(page, name) {
  const path = join(artifactDirectory, `${name}.png`);
  await page.screenshot({ path, fullPage: true });
  results.screenshots.push(path);
}

async function waitForDashboard(page) {
  await page.waitForTimeout(1200);
  await page.locator('body').waitFor({ state: 'visible', timeout: 10000 });
}

async function login(page, email, roleName) {
  await page.goto(`${frontendOrigin}/en/signin`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(testPassword);
  await page.getByRole('button', { name: /sign in|تسجيل الدخول/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 20000 });
  record(`${roleName} normal login`, !page.url().includes('/signin'), page.url());
}

async function verifyLocale(page, locale, label) {
  const metadata = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    bodyDirection: getComputedStyle(document.body).direction,
  }));
  const expectedDirection = locale === 'ar' ? 'rtl' : 'ltr';
  record(`${label} locale metadata`, metadata.lang === locale && metadata.dir === expectedDirection,
    JSON.stringify(metadata));
  record(`${label} body direction`, metadata.bodyDirection === expectedDirection, metadata.bodyDirection);
}

async function verifyOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  record(`${label} no horizontal overflow`, metrics.scrollWidth <= metrics.innerWidth && metrics.bodyScrollWidth <= metrics.innerWidth,
    JSON.stringify(metrics));
}

async function verifyDashboardSurface(page, locale, label) {
  const labels = locale === 'ar'
    ? ['ذكاء الإدارة', 'مركز إدارة المخاطر والإجراءات الفورية', 'التقويم الأكاديمي']
    : ['Management Intelligence', 'Executive Risk & Action Center', 'Academic Calendar'];
  await page.getByText(labels[0], { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
  const text = await page.locator('body').innerText();
  for (const surface of labels) {
    record(`${label} surface: ${surface}`, text.includes(surface));
  }
  const actionPattern = locale === 'ar' ? /تسجيل طالب|إصدار فاتورة/ : /Enroll Student|Issue Invoice/i;
  record(`${label} primary actions`, await page.getByRole('link', { name: actionPattern }).count() > 0);
  const rawTranslationKey = /(?:dashboard|executive|navigation|finance)\.[A-Za-z][A-Za-z0-9_.-]*/.test(text);
  record(`${label} no raw translation keys`, !rawTranslationKey);
  await verifyLocale(page, locale, label);
  await verifyOverflow(page, label);
  const mainBox = await page.locator('.page-shell').first().boundingBox();
  record(`${label} main content fits viewport`, Boolean(mainBox && mainBox.x >= 0 && mainBox.x + mainBox.width <= page.viewportSize().width + 1),
    JSON.stringify(mainBox));
  const headerBox = await page.locator('header').first().boundingBox();
  record(`${label} header fits viewport`, Boolean(headerBox && headerBox.x >= 0 && headerBox.x + headerBox.width <= page.viewportSize().width + 1),
    JSON.stringify(headerBox));
  const drillDown = locale === 'ar'
    ? page.getByRole('link', { name: /مراجعة الشكاوى/ }).first()
    : page.getByRole('link', { name: /Open complaint management/i }).first();
  record(`${label} Management Intelligence drill-down exists`, await drillDown.count() > 0);
  await drillDown.scrollIntoViewIfNeeded();
  await drillDown.click();
  await page.waitForTimeout(500);
  record(`${label} Management Intelligence drill-down opens`, new URL(page.url()).pathname.includes('/admin/complaints/manage'), page.url());
  await page.goto(`${frontendOrigin}/${locale}/admin/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByText(labels[0], { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
}

async function verifyAdminDashboard(page, locale, viewportName) {
  const label = `Admin ${locale} ${viewportName}`;
  await page.setViewportSize(viewports[viewportName]);
  await page.goto(`${frontendOrigin}/${locale}/admin/dashboard`, { waitUntil: 'domcontentloaded' });
  await waitForDashboard(page);
  record(`${label} route`, new URL(page.url()).pathname === `/${locale}/admin/dashboard`, page.url());
  await verifyDashboardSurface(page, locale, label);
  if (viewportName === 'mobile') {
    await verifyResponsiveKeyboard(page, label, locale);
    await screenshot(page, `${locale}-admin-dashboard-${viewports[viewportName].width}x${viewports[viewportName].height}`);
  } else {
    await screenshot(page, `${locale}-admin-dashboard-${viewports[viewportName].width}x${viewports[viewportName].height}`);
  }
}

async function verifyFinance(page, locale, viewportName) {
  const label = `Admin finance ${locale} ${viewportName}`;
  await page.setViewportSize(viewports[viewportName]);
  await page.goto(`${frontendOrigin}/${locale}/admin/fees-finance`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const expectedPath = `/${locale}/admin/fees-finance`;
  record(`${label} authorized route`, new URL(page.url()).pathname === expectedPath, page.url());
  const text = await page.locator('body').innerText();
  const title = locale === 'ar' ? 'الرسوم والمالية' : 'Fees & Finance';
  record(`${label} finance shell`, text.includes(title));
  await verifyLocale(page, locale, label);
  await verifyOverflow(page, label);
}

async function verifyTeacherRoutes(page, locale, viewportName) {
  const label = `Teacher ${locale} ${viewportName}`;
  await page.setViewportSize(viewports[viewportName]);
  for (const route of ['dashboard', 'fees-finance']) {
    await page.goto(`${frontendOrigin}/${locale}/admin/${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    const expectedPath = `/${locale}/teacher/homework`;
    record(`${label} ${route} redirect`, new URL(page.url()).pathname === expectedPath, page.url());
    const links = await page.locator('a[href*="/admin/"]').count();
    const body = await page.locator('body').innerText();
    record(`${label} ${route} has no admin links`, links === 0, `${links} links`);
    record(`${label} ${route} has no finance shell`, !body.includes('Fees & Finance') && !body.includes('الرسوم والمالية'));
    await verifyLocale(page, locale, `${label} ${route}`);
    await verifyOverflow(page, `${label} ${route}`);
    if (locale === 'ar' && viewportName === 'mobile' && route === 'fees-finance') {
      await screenshot(page, 'teacher-restricted-390x844');
    }
  }
}

async function verifyResponsiveKeyboard(page, label, locale) {
  const menuName = locale === 'ar' ? /فتح قائمة التطبيق/ : /open application menu/i;
  const languageName = locale === 'ar' ? /تغيير اللغة/ : /change language/i;
  const notificationsName = locale === 'ar' ? /الإشعارات/ : /notifications/i;
  const themeName = locale === 'ar' ? /تبديل المظهر/ : /toggle theme/i;

  const trigger = page.getByRole('button', { name: menuName }).first();
  record(`${label} mobile menu trigger`, await trigger.count() === 1);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  record(`${label} mobile menu focus restored`, await page.evaluate(() => document.activeElement?.tagName === 'BUTTON'));

  const language = page.getByRole('button', { name: languageName }).first();
  record(`${label} language trigger`, await language.count() === 1);
  await language.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  record(`${label} language focus restored`, await page.evaluate(() => document.activeElement?.tagName === 'BUTTON'));

  const notifications = page.getByRole('button', { name: notificationsName }).first();
  record(`${label} notification trigger`, await notifications.count() === 1);
  await notifications.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  record(`${label} notification focus restored`, await page.evaluate(() => document.activeElement?.tagName === 'BUTTON'));

  const theme = page.getByRole('button', { name: themeName }).first();
  record(`${label} theme trigger`, await theme.count() === 1);
  await theme.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');

  await page.keyboard.press('Tab');
  const focusBox = await page.evaluate(() => {
    const element = document.activeElement;
    const rect = element?.getBoundingClientRect();
    return rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null;
  });
  record(`${label} visible keyboard focus`, Boolean(focusBox && focusBox.width > 0 && focusBox.height > 0 && focusBox.x >= 0), JSON.stringify(focusBox));
  await page.keyboard.press('Shift+Tab');
  record(`${label} shift-tab returned focus`, await page.evaluate(() => document.activeElement?.tagName !== 'BODY'));
  const intelligenceLinks = await page.locator('a[href*="/admin/"]').count();
  record(`${label} admin dashboard has reachable links`, intelligenceLinks > 0, `${intelligenceLinks} links`);
}

async function verifyFailureRecovery(context, kind, endpoint, retryName, screenshotName) {
  const page = await context.newPage();
  await page.setViewportSize(viewports.mobile);
  let intercepted = 0;
  let recovered = 0;
  const responseHandler = (response) => {
    if (response.url().includes(endpoint) && response.status() === 200) recovered += 1;
  };
  await page.route(`**${endpoint}**`, async (route) => {
    intercepted += 1;
    await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'C5 controlled failure' }) });
  });
  page.on('response', responseHandler);
  await page.goto(`${frontendOrigin}/en/admin/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByText(/Try again|حاول مرة أخرى|temporarily unavailable|غير متاح/i).first()
    .waitFor({ state: 'visible', timeout: 10000 });
  const body = await page.locator('body').innerText();
  const retry = page.getByRole('button', { name: retryName }).first();
  record(`${kind} localized failure state`, body.includes('Try again') || body.includes('حاول مرة أخرى') || body.includes('unavailable') || body.includes('غير متاح'));
  record(`${kind} retry visible`, await retry.count() === 1 && await retry.isVisible());
  if (kind === 'Primary dashboard failure') {
    record(`${kind} no stale executive values`, !body.includes('1,061,502') && !body.includes('870,678'));
  }
  await screenshot(page, screenshotName);
  await page.unroute(`**${endpoint}**`);
  await retry.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2800);
  record(`${kind} retry recovered with HTTP 200`, recovered > 0, `intercepted=${intercepted}, recovered=${recovered}`);
  const retryAfter = page.getByRole('button', { name: retryName }).first();
  record(`${kind} error cleared`, await retryAfter.count() === 0 || !(await retryAfter.isVisible().catch(() => false)));
  await page.close();
}

async function logout(page) {
  const appMenu = page.getByRole('button', { name: /open application menu|فتح قائمة التطبيق/i }).first();
  if (await appMenu.isVisible().catch(() => false)) {
    await appMenu.click();
  }
  const account = page.getByRole('button', { name: /G Guest/i }).first();
  await account.click();
  await page.getByRole('button', { name: /logout|تسجيل الخروج/i }).click();
  await page.waitForURL((url) => url.pathname.includes('/signin'), { timeout: 15000 });
}

async function run() {
  if (!adminEmail || !teacherEmail || !testPassword) {
    throw new Error('Set C5_ADMIN_EMAIL, C5_TEACHER_EMAIL, and C5_TEST_PASSWORD for normal UI authentication.');
  }
  await mkdir(artifactDirectory, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const adminContext = await browser.newContext({ viewport: viewports.desktop });
  const teacherContext = await browser.newContext({ viewport: viewports.desktop });
  const identityContext = await browser.newContext({ viewport: viewports.desktop });
  try {
    const adminPage = await adminContext.newPage();
    await login(adminPage, adminEmail, 'Admin');
    for (const locale of ['ar', 'en']) {
      for (const viewportName of Object.keys(viewports)) {
        await verifyAdminDashboard(adminPage, locale, viewportName);
      }
      for (const viewportName of Object.keys(viewports)) {
        await verifyFinance(adminPage, locale, viewportName);
      }
    }
    await verifyFailureRecovery(adminContext, 'Secondary calendar failure', '/api/v1/academic-calendar', /try again|حاول مرة أخرى/i, 'secondary-failure');
    await verifyFailureRecovery(adminContext, 'Primary dashboard failure', '/api/v1/dashboard/executive', /try again|حاول مرة أخرى/i, 'primary-failure');

    const teacherPage = await teacherContext.newPage();
    await login(teacherPage, teacherEmail, 'Teacher');
    for (const locale of ['ar', 'en']) {
      for (const viewportName of Object.keys(viewports)) {
        await verifyTeacherRoutes(teacherPage, locale, viewportName);
      }
    }

    const identityPage = await identityContext.newPage();
    await login(identityPage, adminEmail, 'Identity Admin');
    await identityPage.goto(`${frontendOrigin}/en/admin/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitForDashboard(identityPage);
    await logout(identityPage);
    await login(identityPage, teacherEmail, 'Identity Teacher');
    await identityPage.goto(`${frontendOrigin}/en/admin/dashboard`, { waitUntil: 'domcontentloaded' });
    await identityPage.waitForTimeout(900);
    record('Admin to Teacher identity switch is protected', new URL(identityPage.url()).pathname === '/en/teacher/homework', identityPage.url());
    await logout(identityPage);
    await login(identityPage, adminEmail, 'Identity Admin return');
    await identityPage.goto(`${frontendOrigin}/en/admin/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitForDashboard(identityPage);
    record('Teacher to Admin identity switch restores access', new URL(identityPage.url()).pathname === '/en/admin/dashboard', identityPage.url());
  } finally {
    await adminContext.close();
    await teacherContext.close();
    await identityContext.close();
    await browser.close();
  }
}

try {
  await run();
  results.status = 'PASS';
} catch (error) {
  results.status = 'BLOCKED';
  results.error = error instanceof Error ? error.message : String(error);
}

await writeFile(join(artifactDirectory, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify({ status: results.status, checks: results.checks.length, screenshots: results.screenshots, error: results.error }, null, 2));
if (results.status !== 'PASS') process.exitCode = 1;
