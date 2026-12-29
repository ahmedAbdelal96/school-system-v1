import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const backendRequire = createRequire(new URL('../../nestjs-school-api-v1/package.json', import.meta.url));
backendRequire('dotenv').config({ path: fileURLToPath(new URL('../../nestjs-school-api-v1/.env', import.meta.url)) });
const { PrismaClient } = backendRequire('@prisma/client');
const target = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
  throw new Error('This test requires the existing local development database');
}
const email = process.env.REVERSAL_E2E_EMAIL;
const password = process.env.REVERSAL_E2E_PASSWORD;
if (!email || !password) throw new Error('Set REVERSAL_E2E_EMAIL and REVERSAL_E2E_PASSWORD');
const origin = process.env.REVERSAL_E2E_URL || 'http://localhost:3000';
const apiOrigin = process.env.REVERSAL_E2E_API_ORIGIN || 'http://localhost:8001';
const marker = `ui-reversal-${randomUUID()}`;
const prisma = new PrismaClient();
let browser;
let page;
let invoiceId;
let paymentId;
let schoolId;

try {
  const actor = await prisma.users.findUnique({ where: { email }, select: { id: true, schoolId: true } });
  if (!actor?.schoolId) throw new Error('Seeded administrator with a school is required');
  schoolId = actor.schoolId;
  const [student, settings] = await Promise.all([
    prisma.students.findFirst({ where: { schoolId, isDeleted: false }, select: { id: true } }),
    prisma.schoolSettings.findUnique({ where: { schoolId }, select: { currency: true, financeMode: true } }),
  ]);
  if (!student || !settings?.currency || settings.financeMode !== 'BillingOnly') throw new Error('A seeded BillingOnly school and student are required');
  const invoice = await prisma.feeInvoices.create({ data: {
    schoolId, studentId: student.id, invoiceNumber: marker, title: marker, currency: settings.currency,
    totalAmount: 100, paidAmount: 100, balanceAmount: 0, status: 'Paid', isClosed: true,
    issueDate: new Date(), dueDate: new Date(), financialIdentitySnapshot: { grossAmount: '100.00' },
  } });
  invoiceId = invoice.id;
  const payment = await prisma.feePayments.create({ data: {
    schoolId, studentId: student.id, invoiceId, receiptNumber: marker, paymentDate: new Date(),
    amount: 100, currency: settings.currency, method: 'Cash', idempotencyKey: marker,
  } });
  paymentId = payment.id;
  console.log('Fixture ready in the local seed database');

  browser = await chromium.launch({ headless: true, channel: process.env.REVERSAL_E2E_BROWSER || 'chrome' });
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${origin}/ar/signin`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /تسجيل الدخول|sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 45000 });
  console.log('Signed in as the seeded administrator');
  const key = `school:reversal:${schoolId}:${actor.id}`;
  const request = { id: paymentId, payload: { amount: 30, reason: 'تجربة استرجاع', idempotencyKey: randomUUID() } };
  await page.evaluate(({ key, request }) => sessionStorage.setItem(key, JSON.stringify(request)), { key, request });
  let attempts = 0;
  let firstAttemptFinished;
  const firstAttempt = new Promise((resolve) => { firstAttemptFinished = resolve; });
  await page.route('**/fees-finance/payments/*/reverse', async (route) => {
    attempts++;
    const original = new URL(route.request().url());
    const api = new URL(apiOrigin);
    original.protocol = api.protocol;
    original.host = api.host;
    const response = await route.fetch({ url: original.toString() });
    if (!response.ok()) throw new Error(`Reversal request failed: ${response.status()}`);
    if (attempts === 1) { await route.abort(); firstAttemptFinished(); }
    else await route.fulfill({ response });
  });
  await page.goto(`${origin}/ar/admin/fees-finance/adjustments`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const retry = page.getByRole('button', { name: 'إعادة محاولة عكس الدفعة' });
  await retry.waitFor({ timeout: 60000 });
  console.log('Recovered the pending reversal in the UI');
  await retry.click();
  let timeout;
  try {
    await Promise.race([firstAttempt, new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('First reversal attempt timed out')), 30000); })]);
  } finally {
    clearTimeout(timeout);
  }
  await page.getByText('تعذر التأكد من نتيجة عكس الدفعة. أعد المحاولة بنفس البيانات للتحقق دون تكرار العملية.').waitFor();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await retry.waitFor({ timeout: 60000 });
  await retry.click();
  await page.waitForFunction((key) => sessionStorage.getItem(key) === null, key, { timeout: 30000 });
  if (attempts !== 2) throw new Error(`Expected two HTTP attempts, got ${attempts}`);
  if (await prisma.feePaymentReversals.count({ where: { schoolId, paymentId } }) !== 1) throw new Error('Expected exactly one committed reversal');
  const actualInvoice = await prisma.feeInvoices.findUniqueOrThrow({ where: { id: invoiceId } });
  if (Number(actualInvoice.balanceAmount) !== 30) throw new Error('Unexpected invoice balance');
  console.log('PASS: lost response, reload and same-key retry produced one reversal and the correct balance');
} catch (error) {
  if (page) {
    console.error('Page on failure:', page.url());
    console.error('Visible headings:', await page.locator('h1, h2, h3').allTextContents().catch(() => []));
    console.error('Retry button count:', await page.getByRole('button', { name: 'إعادة محاولة عكس الدفعة' }).count().catch(() => 0));
  }
  throw error;
} finally {
  if (browser) await browser.close();
  if (paymentId && schoolId) {
    const reversals = await prisma.feePaymentReversals.findMany({ where: { schoolId, paymentId }, select: { id: true } });
    if (reversals.length) await prisma.ledgerJournal.deleteMany({ where: { schoolId, sourceType: 'FeePaymentReversal', sourceId: { in: reversals.map((row) => row.id) } } });
  }
  if (invoiceId && schoolId) await prisma.feeInvoices.deleteMany({ where: { id: invoiceId, schoolId, invoiceNumber: marker } });
  await prisma.$disconnect();
}
