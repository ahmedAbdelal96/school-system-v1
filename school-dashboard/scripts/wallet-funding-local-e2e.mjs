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
let browser, page, userId, studentId, schoolId, intentId;
try {
  const link = await prisma.parentStudents.findFirstOrThrow({ where: { parentId: { not: null }, users: { email: { not: null }, phone: { not: null }, isDeleted: false }, schoolId: { not: null } }, include: { users: true } });
  schoolId = link.schoolId;
  const user = await prisma.users.create({ data: { schoolId, fullName: marker, passwordHash: marker } });
  userId = user.id;
  const student = await prisma.students.create({ data: { schoolId, userId } });
  studentId = student.id;
  await prisma.parentStudents.create({ data: { parentId: link.parentId, studentId, schoolId } });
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
    const response = await route.fetch({ url: url.toString() });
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
  await page.addInitScript((id) => localStorage.setItem('parent-dashboard:selected-child-id', id), studentId);
  await page.goto('http://localhost:3000/ar/parent/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
  const topUpLink = page.getByRole('link', { name: 'شحن المحفظة' });
  await topUpLink.waitFor({ timeout: 60000 });
  if (!(await topUpLink.getAttribute('href'))?.includes(studentId)) throw Error('Dashboard top-up action did not target the selected child');
  await topUpLink.click();
  await page.waitForURL((url) => url.pathname.includes(`/children/${studentId}/wallet/top-up`), { timeout: 60000 });
  await page.waitForFunction(() => { const form = document.querySelector('input[type=number]')?.closest('form'); return form && Object.keys(form).some((key) => key.startsWith('__reactProps$')); }, { timeout: 60000 });
  await page.getByText(marker, { exact: true }).first().waitFor({ timeout: 45000 });
  await page.getByText('العملة', { exact: true }).waitFor({ timeout: 45000 });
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
  console.log('PASS: browser retry after lost response/reload, school currency summary, one ledgered credit after duplicate webhook, mismatched idempotency rejected, unrelated child denied');
} catch (error) {
  if (page) console.error('Page:', page.url(), 'headings:', await page.locator('h1,h2').allTextContents().catch(() => []), 'alerts:', await page.locator('[role=alert]').allTextContents().catch(() => []), 'body:', (await page.locator('body').innerText().catch(() => '')).slice(-1500));
  throw error;
} finally {
  if (page) await page.unrouteAll({ behavior: 'ignoreErrors' });
  if (browser) await browser.close();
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
  await prisma.$disconnect();
}
