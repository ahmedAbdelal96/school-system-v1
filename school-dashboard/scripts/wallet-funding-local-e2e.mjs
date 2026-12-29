import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { createHmac, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const backend = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backend('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const { PrismaClient } = backend('@prisma/client');
const db = new URL(process.env.DATABASE_URL || '');
if (db.hostname !== 'localhost' || db.pathname !== '/smart_school_system') throw Error('Expected local development database');
const password = process.env.SEED_PASSWORD || 'School@2026';
const prisma = new PrismaClient();
const apiBase = process.env.WALLET_TEST_API || 'http://localhost:8000';
const marker = `wallet-ui-${randomUUID()}`;
let browser, page, userId, studentId, schoolId, intentId, secondStudentId, secondUserId, unlinkedStudentId, unlinkedUserId, fixtureSchoolId, fixtureParentId, fixtureAdminId;
try {
  let link = await prisma.parentStudents.findFirstOrThrow({ where: { parentId: { not: null }, users: { email: { not: null }, phone: { not: null }, isDeleted: false }, schoolId: { not: null } }, include: { users: true } });
  if (process.env.WALLET_TEST_CURRENCY) {
    const currency = process.env.WALLET_TEST_CURRENCY;
    const school = await prisma.schools.create({ data: { name: marker, currency } });
    fixtureSchoolId = school.id;
    await prisma.schoolSettings.create({ data: { schoolId: school.id, currency } });
    await prisma.ledgerAccount.createMany({ data: [
      { schoolId: school.id, code: '1300', name: 'Payment clearing', type: 'ASSET', normalBalance: 'DEBIT' },
      { schoolId: school.id, code: '2100', name: 'Student wallet', type: 'LIABILITY', normalBalance: 'CREDIT' },
    ] });
    const parent = await prisma.users.create({ data: { schoolId: school.id, fullName: marker, email: `${marker}@example.invalid`, phone: link.users.phone, passwordHash: link.users.passwordHash, roleId: link.users.roleId } });
    fixtureParentId = parent.id;
    link = { ...link, schoolId: school.id, parentId: parent.id, users: parent };
  }
  schoolId = link.schoolId;
  const user = await prisma.users.create({ data: { schoolId, fullName: marker, passwordHash: marker } });
  userId = user.id;
  const student = await prisma.students.create({ data: { schoolId, userId } });
  studentId = student.id;
  await prisma.parentStudents.create({ data: { parentId: link.parentId, studentId, schoolId } });
  const secondUser = await prisma.users.create({ data: { schoolId, fullName: `${marker}-second`, passwordHash: marker } });
  secondUserId = secondUser.id;
  const secondStudent = await prisma.students.create({ data: { schoolId, userId: secondUserId } });
  secondStudentId = secondStudent.id;
  await prisma.parentStudents.create({ data: { parentId: link.parentId, studentId: secondStudentId, schoolId } });
  const unlinkedUser = await prisma.users.create({ data: { schoolId, fullName: `${marker}-unlinked`, passwordHash: marker } });
  unlinkedUserId = unlinkedUser.id;
  unlinkedStudentId = (await prisma.students.create({ data: { schoolId, userId: unlinkedUserId } })).id;
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  page = await browser.newPage({ viewport: process.env.WALLET_TEST_MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
  page.on('pageerror', (error) => console.error('Page error:', error.message));
  page.on('requestfailed', (request) => console.error('Request failed:', request.method(), request.url(), request.failure()?.errorText));
  let lost = false, attempts = 0, concurrentPaymentTested = false;
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const target = new URL(apiBase); url.host = target.host; url.protocol = target.protocol;
    if (!concurrentPaymentTested && url.pathname.endsWith('/create-payment') && route.request().method() === 'POST') {
      concurrentPaymentTested = true;
      const responses = await Promise.all([route.fetch({ url: url.toString() }), route.fetch({ url: url.toString() })]);
      const statuses = responses.map((item) => item.status()).sort();
      if (statuses.join(',') !== '201,409') throw Error(`Concurrent payment responses: ${statuses}`);
      await route.fulfill({ response: responses.find((item) => item.status() === 201) });
      return;
    }
    const response = await route.fetch({ url: url.toString() }).catch(() => null);
    if (!response) { await route.abort().catch(() => {}); return; }
    if (url.pathname.endsWith('/wallet/top-up-intents') && route.request().method() === 'POST') {
      attempts++;
      console.log('Top-up API response:', response.status());
      if (!lost && response.ok()) { lost = true; await route.abort(); return; }
    }
    await route.fulfill({ response });
  });
  const loginResponse = await fetch(`${apiBase}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: link.users.email, password }) });
  const login = await loginResponse.json();
  if (!loginResponse.ok || !login.accessToken) throw Error(`Seed parent authentication failed (${loginResponse.status})`);
  await page.context().addCookies([
    { name: 'school_access_token', value: login.accessToken, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
    { name: 'school_refresh_token', value: login.refreshToken, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
    { name: 'school_tenant_id', value: schoolId, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
    { name: 'school_user_role', value: 'Parent', domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
  ]);
  await page.addInitScript((id) => { if (!sessionStorage.getItem('wallet-test-initialized')) { localStorage.setItem('parent-dashboard:selected-child-id', id); sessionStorage.setItem('wallet-test-initialized', '1'); } }, studentId);
  await page.goto('http://localhost:3000/ar/parent/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
  const topUpLink = page.getByRole('link', { name: 'شحن المحفظة' });
  await topUpLink.waitFor({ timeout: 60000 });
  await topUpLink.evaluate(async (element) => { for (let i = 0; i < 200 && !Object.keys(element).some((key) => key.startsWith('__reactProps$')); i++) await new Promise((resolve) => setTimeout(resolve, 100)); });
  if (!(await topUpLink.getAttribute('href'))?.includes(studentId)) throw Error('Dashboard top-up action did not target the selected child');
  await topUpLink.click();
  await page.waitForURL((url) => url.pathname.includes(`/children/${studentId}/wallet/top-up`), { timeout: 60000 });
  await page.waitForFunction(() => { const form = document.querySelector('input[type=number]')?.closest('form'); return form && Object.keys(form).some((key) => key.startsWith('__reactProps$')); }, { timeout: 60000 });
  await page.getByText(marker, { exact: true }).first().waitFor({ timeout: 45000 });
  await page.getByText('العملة', { exact: true }).waitFor({ timeout: 45000 });
  const schoolCurrency = (await prisma.schoolSettings.findUniqueOrThrow({ where: { schoolId }, select: { currency: true } })).currency;
  if (process.env.WALLET_TEST_CURRENCY && schoolCurrency !== process.env.WALLET_TEST_CURRENCY) throw Error('Wrong fixture school currency');
  await page.getByText(schoolCurrency, { exact: true }).first().waitFor({ timeout: 45000 });
  await page.locator('input[type=number]').fill('50');
  await page.waitForFunction(() => document.querySelector('input[type=number]')?.value === '50', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'إنشاء الطلب' }).click();
  console.log('Submitted top-up form');
  await page.getByRole('button', { name: 'متابعة طلب الشحن' }).waitFor({ timeout: 45000 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByRole('button', { name: 'متابعة طلب الشحن' }).click({ timeout: 45000 });
  await page.getByText('رابط الدفع جاهز').waitFor({ timeout: 45000 });
  const intents = await prisma.walletTopUpIntents.findMany({ where: { schoolId, studentId } });
  if (intents.length !== 1 || attempts !== 2 || !concurrentPaymentTested) throw Error('Lost-response retry or concurrent payment check failed');
  const intent = intents[0]; intentId = intent.id;
  const conflictingRetry = await fetch(`${apiBase}/api/v1/wallet/top-up-intents`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json', 'idempotency-key': intent.idempotencyKey }, body: JSON.stringify({ studentId, amount: 51, idempotencyKey: intent.idempotencyKey }) });
  if (conflictingRetry.status !== 409) throw Error(`Changed idempotency payload was not rejected (${conflictingRetry.status})`);
  const wrongCurrency = schoolCurrency === 'EGP' ? 'SAR' : 'EGP';
  const currencyMismatch = await fetch(`${apiBase}/api/v1/wallet/top-up-intents`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ studentId, amount: 50, currency: wrongCurrency, idempotencyKey: randomUUID() }) });
  if (currencyMismatch.status !== 400) throw Error(`Different currency should be rejected (${currencyMismatch.status})`);
  const otherSchoolStudent = await prisma.students.findFirstOrThrow({ where: { schoolId: { not: schoolId }, isDeleted: false }, select: { id: true } });
  const crossSchool = await fetch(`${apiBase}/api/v1/wallet/top-up-intents`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ studentId: otherSchoolStudent.id, amount: 50, idempotencyKey: randomUUID() }) });
  if (crossSchool.status !== 404 && crossSchool.status !== 403) throw Error(`Cross-school top-up should be denied (${crossSchool.status})`);
  const unlinkedSummary = await fetch(`${apiBase}/api/v1/wallet/students/${unlinkedStudentId}/summary`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  const unlinkedTopUp = await fetch(`${apiBase}/api/v1/wallet/top-up-intents`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ studentId: unlinkedStudentId, amount: 50, idempotencyKey: randomUUID() }) });
  if (unlinkedSummary.status !== 403 || unlinkedTopUp.status !== 403) throw Error(`Unlinked child access was not denied (${unlinkedSummary.status}, ${unlinkedTopUp.status})`);
  const unrelatedLink = await prisma.parentStudents.findFirst({ where: { schoolId, parentId: { not: link.parentId }, studentId: { not: null }, students: { isDeleted: false, parentStudents: { none: { parentId: link.parentId } } } }, select: { studentId: true } });
  if (unrelatedLink) {
    const unrelatedSummary = await fetch(`${apiBase}/api/v1/wallet/students/${unrelatedLink.studentId}/summary`, { headers: { authorization: `Bearer ${login.accessToken}` } });
    if (unrelatedSummary.status !== 403) throw Error(`Unlinked wallet summary should be forbidden (${unrelatedSummary.status})`);
    const unauthorized = await fetch(`${apiBase}/api/v1/wallet/top-up-intents`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ studentId: unrelatedLink.studentId, amount: 50, idempotencyKey: randomUUID() }) });
    if (unauthorized.status !== 403) throw Error(`Unlinked student top-up should be forbidden (${unauthorized.status})`);
  }
  const obj = { id: marker, amount_cents: 5000, created_at: '2026-01-01T00:00:00Z', currency: intent.currency, error_occured: false, has_parent_transaction: false, integration_id: 123, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: intent.id }, owner: 42, pending: false, source_data: { pan: '1234', sub_type: 'card', type: 'card' }, success: true };
  const canonical = [obj.amount_cents, obj.created_at, obj.currency, obj.error_occured, obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure, obj.is_auth, obj.is_capture, obj.is_refunded, obj.is_standalone_payment, obj.is_voided, obj.order.id, obj.owner, obj.pending, obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success].map(String).join('');
  const hmac = createHmac('sha512', 'wallet-ui-local-only').update(canonical).digest('hex');
  const payload = JSON.stringify({ type: 'TRANSACTION', obj, hmac });
  for (let i = 0; i < 2; i++) {
    const response = await fetch(`${apiBase}/api/v1/webhooks/paymob/wallet-topups`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-paymob-hmac': hmac }, body: payload });
    if (!response.ok) throw Error(`Webhook returned ${response.status}`);
  }
  const wallet = await prisma.studentWallets.findFirstOrThrow({ where: { schoolId, studentId } });
  const walletTransactions = await prisma.walletTransactions.findMany({ where: { schoolId, walletId: wallet.id }, select: { id: true } });
  if (Number(wallet.balance) !== 50 || walletTransactions.length !== 1) throw Error('Incorrect or duplicated wallet credit');
  const [ledgerEntries, gatewayTransactions] = await Promise.all([
    prisma.ledgerJournal.count({ where: { schoolId, sourceType: 'WalletTransaction', sourceId: walletTransactions[0].id } }),
    prisma.walletGatewayTransactions.count({ where: { schoolId, walletTopUpIntentId: intentId } }),
  ]);
  if (ledgerEntries !== 1 || gatewayTransactions !== 2) throw Error(`Duplicate or missing wallet ledger/gateway records (ledger ${ledgerEntries}, gateway ${gatewayTransactions})`);
  const summaryResponse = await fetch(`${apiBase}/api/v1/wallet/students/${studentId}/summary`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  const summary = await summaryResponse.json();
  if (!summaryResponse.ok || summary.currency !== intent.currency || summary.balance !== '50.00' || summary.totalTransactions !== 1) throw Error(`Parent wallet summary mismatch (${summaryResponse.status}): ${JSON.stringify(summary)}`);
  await page.goto(`http://localhost:3000/ar/parent/children/${studentId}/wallet`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByText(/50\.00/).first().waitFor({ timeout: 45000 });
  await page.goto('http://localhost:3000/ar/parent/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByRole('combobox').first().click({ timeout: 45000 });
  if (await page.getByRole('option').filter({ hasText: `${marker}-unlinked` }).count()) throw Error('Unlinked child appeared in parent selector');
  await page.getByRole('option').filter({ hasText: marker }).first().waitFor({ timeout: 45000 });
  await page.getByRole('option').filter({ hasText: `${marker}-second` }).click({ timeout: 45000 });
  const secondLink = page.getByRole('link', { name: 'شحن المحفظة' });
  await page.waitForFunction((id) => [...document.querySelectorAll('a')].some((a) => a.textContent?.includes('شحن المحفظة') && a.getAttribute('href')?.includes(id)), secondStudentId, { timeout: 45000 });
  await secondLink.click();
  await page.waitForURL((url) => url.pathname.includes(`/children/${secondStudentId}/wallet/top-up`), { timeout: 60000 });
  await page.getByText(`${marker}-second`, { exact: true }).first().waitFor({ timeout: 45000 });
  await page.locator('input[type=number]').fill('50');
  await page.getByRole('button', { name: 'إنشاء الطلب' }).click();
  await page.getByText('رابط الدفع جاهز').waitFor({ timeout: 45000 });
  const secondIntents = await prisma.walletTopUpIntents.findMany({ where: { schoolId, studentId: secondStudentId } });
  if (secondIntents.length !== 1 || secondIntents[0].currency !== intent.currency) throw Error('Second child request or school currency mismatch');
  const secondObj = { ...obj, id: `${marker}-second`, order: { id: secondIntents[0].id } };
  const secondCanonical = [secondObj.amount_cents, secondObj.created_at, secondObj.currency, secondObj.error_occured, secondObj.has_parent_transaction, secondObj.id, secondObj.integration_id, secondObj.is_3d_secure, secondObj.is_auth, secondObj.is_capture, secondObj.is_refunded, secondObj.is_standalone_payment, secondObj.is_voided, secondObj.order.id, secondObj.owner, secondObj.pending, secondObj.source_data.pan, secondObj.source_data.sub_type, secondObj.source_data.type, secondObj.success].map(String).join('');
  const secondHmac = createHmac('sha512', 'wallet-ui-local-only').update(secondCanonical).digest('hex');
  for (let attempt = 0; attempt < 2; attempt++) {
    const secondResponse = await fetch(`${apiBase}/api/v1/webhooks/paymob/wallet-topups`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-paymob-hmac': secondHmac }, body: JSON.stringify({ type: 'TRANSACTION', obj: secondObj }) });
    if (!secondResponse.ok) throw Error(`Second child confirmation failed (${secondResponse.status})`);
  }
  const secondWallet = await prisma.studentWallets.findFirstOrThrow({ where: { schoolId, studentId: secondStudentId } });
  if (Number(secondWallet.balance) !== 50 || Number((await prisma.studentWallets.findUniqueOrThrow({ where: { id: wallet.id } })).balance) !== 50) throw Error('Child wallet balances are not isolated');
  const secondTransactions = await prisma.walletTransactions.findMany({ where: { schoolId, walletId: secondWallet.id }, select: { id: true, currency: true } });
  if (secondTransactions.length !== 1 || secondTransactions[0].currency !== schoolCurrency || await prisma.ledgerJournal.count({ where: { schoolId, sourceType: 'WalletTransaction', sourceId: secondTransactions[0].id } }) !== 1) throw Error('Second child has duplicate or incorrect wallet/ledger entries');
  if (fixtureSchoolId) {
    const pendingIntent = await prisma.walletTopUpIntents.create({ data: { schoolId, studentId, parentUserId: link.parentId, amount: 17, currency: schoolCurrency, status: 'PaymentPending', provider: 'Paymob', providerOrderId: randomUUID(), idempotencyKey: randomUUID() } });
    const pendingObj = { ...obj, id: `${marker}-review`, amount_cents: 1700, order: { id: pendingIntent.providerOrderId } };
    const pendingFields = [pendingObj.amount_cents, pendingObj.created_at, pendingObj.currency, pendingObj.error_occured, pendingObj.has_parent_transaction, pendingObj.id, pendingObj.integration_id, pendingObj.is_3d_secure, pendingObj.is_auth, pendingObj.is_capture, pendingObj.is_refunded, pendingObj.is_standalone_payment, pendingObj.is_voided, pendingObj.order.id, pendingObj.owner, pendingObj.pending, pendingObj.source_data.pan, pendingObj.source_data.sub_type, pendingObj.source_data.type, pendingObj.success].map(String).join('');
    const pendingHmac = createHmac('sha512', 'wallet-ui-local-only').update(pendingFields).digest('hex');
    await prisma.ledgerAccount.updateMany({ where: { schoolId, code: '1300' }, data: { isActive: false } });
    const failedPosting = await fetch(`${apiBase}/api/v1/webhooks/paymob/wallet-topups?hmac=${pendingHmac}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'TRANSACTION', obj: pendingObj }) });
    if (failedPosting.ok) throw Error('Missing accounting account did not stop settlement');
    if (Number((await prisma.studentWallets.findUniqueOrThrow({ where: { id: wallet.id } })).balance) !== 50) throw Error('Failed ledger posting changed balance');
    await prisma.ledgerAccount.updateMany({ where: { schoolId, code: '1300' }, data: { isActive: true } });
    await page.goto(`http://localhost:3000/ar/parent/wallet/top-up/${pendingIntent.id}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByText('طلب الشحن قيد المراجعة.', { exact: false }).first().waitFor({ timeout: 45000 });
    if (await page.getByRole('button', { name: 'إعادة المحاولة' }).count()) throw Error('Parent can retry an ambiguous payment');
    const denied = await fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents?status=PaymentPending`, { headers: { authorization: `Bearer ${login.accessToken}` } });
    if (denied.status !== 403) throw Error(`Parent was not denied school review access (${denied.status})`);
    const deniedWrite = await fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents/${pendingIntent.id}/review`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ note: 'Not authorized' }) });
    if (deniedWrite.status !== 403) throw Error(`Parent was not denied school review write (${deniedWrite.status})`);
    const adminTemplate = await prisma.users.findFirstOrThrow({ where: { email: { not: null }, isDeleted: false, roles: { name: 'Admin' } } });
    const otherAdminResponse = await fetch(`${apiBase}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: adminTemplate.email, password }) });
    const otherAdmin = await otherAdminResponse.json();
    if (!otherAdminResponse.ok) throw Error(`Other-school admin authentication failed (${otherAdminResponse.status})`);
    const crossSchoolReview = await fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents/${pendingIntent.id}/review`, { method: 'POST', headers: { authorization: `Bearer ${otherAdmin.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ note: 'Other school review' }) });
    if (crossSchoolReview.status !== 404) throw Error(`Cross-school review should be denied (${crossSchoolReview.status})`);
    const admin = await prisma.users.create({ data: { schoolId, fullName: `${marker}-admin`, email: `admin-${marker}@example.invalid`, passwordHash: adminTemplate.passwordHash, roleId: adminTemplate.roleId } });
    fixtureAdminId = admin.id;
    const adminResponse = await fetch(`${apiBase}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: admin.email, password }) });
    const adminLogin = await adminResponse.json();
    if (!adminResponse.ok) throw Error(`Admin authentication failed (${adminResponse.status})`);
    await page.context().addCookies([
      { name: 'school_access_token', value: adminLogin.accessToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
      { name: 'school_refresh_token', value: adminLogin.refreshToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
      { name: 'school_user_role', value: 'Admin', domain: 'localhost', path: '/', sameSite: 'Lax' },
    ]);
    await page.goto('http://localhost:3000/ar/admin/fees-finance/wallet-review', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByText(marker, { exact: false }).first().waitFor({ timeout: 45000 });
    await page.getByText(new RegExp(`17(?:\\.00)?\\s+${schoolCurrency}`)).first().waitFor({ timeout: 45000 });
    await page.getByLabel('ملاحظات المراجعة').fill('في انتظار تأكيد البوابة');
    await page.getByRole('button', { name: 'حفظ الملاحظة' }).click();
    await page.getByText('تم حفظ الملاحظة. حالة الدفع لم تتغير.').waitFor({ timeout: 45000 });
    const reviewed = await prisma.walletTopUpIntents.findUniqueOrThrow({ where: { id: pendingIntent.id } });
    if (reviewed.status !== 'PaymentPending' || reviewed.metadata?.schoolReview?.note !== 'في انتظار تأكيد البوابة') throw Error('Review incorrectly changed payment or did not save note');
    if (await prisma.auditLogs.count({ where: { userId: admin.id, action: 'WALLET_TOPUP_REVIEW_RECORDED', resourceId: pendingIntent.id } }) !== 1) throw Error('Review audit record missing');
    const forbiddenSettle = await fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents/${pendingIntent.id}/settle`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}` } });
    if (forbiddenSettle.status !== 403) throw Error(`Parent settlement should be denied (${forbiddenSettle.status})`);
    const crossSettle = await fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents/${pendingIntent.id}/settle`, { method: 'POST', headers: { authorization: `Bearer ${otherAdmin.accessToken}` } });
    if (crossSettle.status !== 404 && crossSettle.status !== 403) throw Error(`Cross-school settlement should be denied (${crossSettle.status})`);
    await page.getByRole('button', { name: 'إعادة معالجة الدفع المؤكد' }).click();
    await page.getByText('لا توجد طلبات شحن تحتاج مراجعة حاليًا.').waitFor({ timeout: 45000 });
    const repeat = await Promise.all([1,2].map(() => fetch(`${apiBase}/api/v1/wallet-funding/admin/top-up-intents/${pendingIntent.id}/settle`, { method: 'POST', headers: { authorization: `Bearer ${adminLogin.accessToken}` } })));
    if (repeat.some((response) => !response.ok)) throw Error(`Repeated settlements returned ${repeat.map((x) => x.status)}`);
    const settlementTransactions = await prisma.walletTransactions.findMany({ where: { schoolId, walletId: wallet.id, referenceId: pendingIntent.id } });
    if (settlementTransactions.length !== 1 || !settlementTransactions[0].ledgerJournalId || Number((await prisma.studentWallets.findUniqueOrThrow({ where: { id: wallet.id } })).balance) !== 67) throw Error('Settlement duplicated or missed wallet/ledger');
    const postings = await prisma.ledgerPosting.findMany({ where: { journalId: settlementTransactions[0].ledgerJournalId } });
    if (postings.length !== 2 || postings.some((posting) => Number(posting.amount) !== 17) || new Set(postings.map((posting) => posting.direction)).size !== 2) throw Error('Ledger postings do not balance');
    await prisma.auditLogs.deleteMany({ where: { userId: admin.id, action: 'WALLET_TOPUP_SETTLEMENT_RETRIED', resourceId: pendingIntent.id } });
    await prisma.auditLogs.deleteMany({ where: { userId: admin.id, action: 'WALLET_TOPUP_REVIEW_RECORDED', resourceId: pendingIntent.id } });
  }
  console.log(`PASS: switched between two children and credited each once in ${schoolCurrency}; cross-school access and duplicate requests denied`);
} catch (error) {
  if (page) console.error('Page:', page.url(), 'headings:', await page.locator('h1,h2').allTextContents().catch(() => []), 'alerts:', await page.locator('[role=alert]').allTextContents().catch(() => []), 'body:', (await page.locator('body').innerText().catch(() => '')).slice(-1500));
  throw error;
} finally {
  if (page) await page.unrouteAll({ behavior: 'ignoreErrors' });
  if (browser) await browser.close();
  if (unlinkedStudentId) await prisma.students.deleteMany({ where: { id: unlinkedStudentId, userId: unlinkedUserId } });
  if (unlinkedUserId) await prisma.users.deleteMany({ where: { id: unlinkedUserId, fullName: `${marker}-unlinked` } });
  if (secondStudentId) {
    const intents = await prisma.walletTopUpIntents.findMany({ where: { schoolId, studentId: secondStudentId }, select: { id: true } });
    const ids = intents.map((item) => item.id);
    await prisma.gatewayWebhookLogs.deleteMany({ where: { walletTopUpIntentId: { in: ids } } });
    await prisma.walletGatewayTransactions.deleteMany({ where: { walletTopUpIntentId: { in: ids } } });
    await prisma.walletTopUpIntents.deleteMany({ where: { id: { in: ids } } });
    const wallets = await prisma.studentWallets.findMany({ where: { schoolId, studentId: secondStudentId }, select: { id: true } });
    const transactions = await prisma.walletTransactions.findMany({ where: { schoolId, walletId: { in: wallets.map((item) => item.id) } }, select: { id: true } });
    await prisma.ledgerJournal.deleteMany({ where: { schoolId, sourceType: 'WalletTransaction', sourceId: { in: transactions.map((item) => item.id) } } });
    await prisma.students.deleteMany({ where: { id: secondStudentId, userId: secondUserId } });
    await prisma.users.deleteMany({ where: { id: secondUserId, fullName: `${marker}-second` } });
  }
  if (studentId) {
    const intents = await prisma.walletTopUpIntents.findMany({ where: { schoolId, studentId }, select: { id: true } });
    const ids = intents.map((item) => item.id);
    await prisma.gatewayWebhookLogs.deleteMany({ where: { walletTopUpIntentId: { in: ids } } });
    await prisma.walletGatewayTransactions.deleteMany({ where: { walletTopUpIntentId: { in: ids } } });
    await prisma.walletTopUpIntents.deleteMany({ where: { id: { in: ids } } });
    const wallets = await prisma.studentWallets.findMany({ where: { schoolId, studentId }, select: { id: true } });
    const transactions = await prisma.walletTransactions.findMany({ where: { schoolId, walletId: { in: wallets.map((item) => item.id) } }, select: { id: true } });
    await prisma.ledgerJournal.deleteMany({ where: { schoolId, sourceType: 'WalletTransaction', sourceId: { in: transactions.map((item) => item.id) } } });
    await prisma.students.deleteMany({ where: { id: studentId, userId } });
  }
  if (userId) await prisma.users.deleteMany({ where: { id: userId, fullName: marker } });
  if (fixtureSchoolId) {
    await prisma.ledgerAccount.deleteMany({ where: { schoolId: fixtureSchoolId } });
    if (fixtureAdminId) await prisma.users.deleteMany({ where: { id: fixtureAdminId, schoolId: fixtureSchoolId } });
    if (fixtureParentId) await prisma.users.deleteMany({ where: { id: fixtureParentId, schoolId: fixtureSchoolId } });
    await prisma.schools.deleteMany({ where: { id: fixtureSchoolId, name: marker } });
  }
  await prisma.$disconnect();
}
