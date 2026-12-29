import { chromium } from "playwright";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
const backend = createRequire(
  new URL("../../nestjs-school-api-v1/package.json", import.meta.url),
);
backend("dotenv").config({
  path: fileURLToPath(
    new URL("../../nestjs-school-api-v1/.env", import.meta.url),
  ),
});
const { PrismaClient } = backend("@prisma/client");
const db = new URL(process.env.DATABASE_URL);
if (db.hostname !== "localhost" || db.pathname !== "/smart_school_system")
  throw Error("Wrong database");
const p = new PrismaClient();
const marker = "wallet-cash-ui-" + randomUUID();
let browser, page, user, student, schoolId, recoveryKey;
try {
  const admin = await p.users.findFirstOrThrow({
    where: {
      email: { not: null },
      schoolId: { not: null },
      isDeleted: false,
      roles: { name: "Accountant" },
    },
  });
  schoolId = admin.schoolId;
  user = await p.users.create({
    data: { schoolId, fullName: marker, passwordHash: marker },
  });
  student = await p.students.create({ data: { schoolId, userId: user.id } });
  const loginResponse = await fetch("http://localhost:8000/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: admin.email,
      password: process.env.SEED_PASSWORD || "School@2026",
    }),
  });
  const login = await loginResponse.json();
  if (!loginResponse.ok)
    throw Error("Admin login failed " + loginResponse.status);
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.context().addCookies([
    {
      name: "school_access_token",
      value: login.accessToken,
      domain: "localhost",
      path: "/",
      sameSite: "Lax",
    },
    {
      name: "school_refresh_token",
      value: login.refreshToken,
      domain: "localhost",
      path: "/",
      sameSite: "Lax",
    },
    {
      name: "school_tenant_id",
      value: schoolId,
      domain: "localhost",
      path: "/",
      sameSite: "Lax",
    },
    {
      name: "school_user_role",
      value: "Accountant",
      domain: "localhost",
      path: "/",
      sameSite: "Lax",
    },
  ]);
  await page.goto("http://localhost:3000/ar/admin/fees-finance/wallet", {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await page.waitForFunction(
    () => {
      const b = [...document.querySelectorAll("button")].find(
        (x) => x.textContent?.trim() === "اختر الطالب",
      );
      return (
        b && Object.keys(b).some((x) => x.startsWith("__reactProps" + "$"))
      );
    },
    { timeout: 60000 },
  );
  await page
    .getByRole("button", { name: "اختر الطالب" })
    .click({ timeout: 60000 });
  await page.getByPlaceholder("ابحث باسم الطالب أو رقمه").fill(marker);
  await page
    .getByRole("button", { name: new RegExp(marker) })
    .click({ timeout: 45000 });
  await page
    .getByText(/الرصيد/)
    .first()
    .waitFor({ timeout: 45000 });
  await page.getByLabel("المبلغ").fill("100");
  await page.getByRole("button", { name: "شحن نقدي" }).click();
  await page
    .getByText(/100\.00/)
    .first()
    .waitFor({ timeout: 45000 });
  await page.getByRole('link', { name: 'عرض الإيصال' }).click();
  await page.getByText('إيصال شحن المحفظة').waitFor({ timeout: 45000 });
  await page.getByText(marker, { exact: false }).first().waitFor({ timeout: 45000 });
  await page.emulateMedia({ media: 'print' });
  if (await page.getByRole('button', { name: 'طباعة الإيصال' }).isVisible()) throw Error('Print action is visible on printed receipt');
  await page.emulateMedia({ media: 'screen' });
  await page.goBack();
  await page.getByRole('button', { name: 'اختر الطالب' }).click();
  await page.getByPlaceholder('ابحث باسم الطالب أو رقمه').fill(marker);
  await page.getByRole('button', { name: new RegExp(marker) }).click({ timeout: 45000 });
  await page.getByText(/الرصيد: 100\.00/).waitFor({ timeout: 45000 });
  await page.getByLabel("المبلغ").fill("30");
  await page.getByRole("button", { name: "خصم من المحفظة" }).click();
  await page
    .getByText(/70\.00/)
    .first()
    .waitFor({ timeout: 45000 });
  const debitCard = page
    .locator("div.rounded-xl")
    .filter({ hasText: "خصم" })
    .filter({ hasText: "30.00" })
    .last();
  await debitCard.getByRole("button", { name: "استرداد الحركة" }).click();
  await page.getByLabel("سبب الاسترداد").fill("تصحيح تجربة");
  await page.getByRole("button", { name: "تأكيد الاسترداد" }).click();
  await page.getByText(/الرصيد: 100\.00/).waitFor({ timeout: 45000 });
  await page.getByLabel('نوع الحركة').selectOption('Debit');
  await page.locator('span').filter({ hasText: /^خصم$/ }).waitFor({ timeout: 45000 });
  if (await page.locator('span').filter({ hasText: /^شحن$/ }).count()) throw Error('Movement type filter did not apply');
  await page.getByLabel('نوع الحركة').selectOption('');
  const wallet = await p.studentWallets.findFirstOrThrow({
    where: { schoolId, studentId: student.id },
  });
  const tx = await p.walletTransactions.findMany({
    where: { schoolId, walletId: wallet.id },
  });
  for (const movement of tx) {
    const response = await fetch(`http://localhost:8000/api/v1/wallet/transactions/${movement.id}/receipt`, { headers: { authorization: `Bearer ${login.accessToken}` } });
    const receipt = await response.json();
    if (!response.ok || receipt.transactionType !== movement.transactionType || Number(receipt.amount) !== Number(movement.amount)) throw Error(`Invalid receipt for ${movement.transactionType} (${response.status})`);
  }
  for (const kind of ['top-up', 'deduct']) {
    const missingKey = await fetch(`http://localhost:8000/api/v1/wallet/${wallet.id}/${kind}`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ amount: 1 }) });
    if (missingKey.status !== 400) throw Error(`${kind} accepted a request without an idempotency key (${missingKey.status})`);
  }
  const fakeOnline = await fetch(`http://localhost:8000/api/v1/wallet/${wallet.id}/top-up`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ amount: 1, paymentMethod: 'Online', idempotencyKey: randomUUID() }) });
  if (fakeOnline.status !== 400) throw Error(`Manual online credit was accepted (${fakeOnline.status})`);
  const bounded = await fetch(`http://localhost:8000/api/v1/wallet/${wallet.id}/transactions?limit=1`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  const boundedBody = await bounded.json();
  if (!bounded.ok || boundedBody.items.length !== 1 || boundedBody.total !== 3) throw Error('Legacy transaction endpoint was not paginated');
  if (
    Number(wallet.balance) !== 100 ||
    tx.length !== 3 ||
    tx.some((x) => !x.ledgerJournalId)
  )
    throw Error("Wallet/ledger mismatch");
  for (const x of tx) {
    const lines = await p.ledgerPosting.findMany({
      where: { schoolId, journalId: x.ledgerJournalId },
    });
    if (
      lines.length !== 2 ||
      lines.some((l) => Number(l.amount) !== Number(x.amount))
    )
      throw Error("Ledger postings mismatch");
  }
  const forbiddenAdminPage = await page.request.get("http://localhost:3000/ar/admin/students", { maxRedirects: 0 });
  if (forbiddenAdminPage.status() !== 403 && ![301, 302, 303, 307, 308].includes(forbiddenAdminPage.status()))
    throw Error(`Accountant accessed an unrelated admin route (${forbiddenAdminPage.status()})`);
  const parent = await p.users.findFirstOrThrow({ where: { email: { not: null }, schoolId, isDeleted: false, roles: { name: "Parent" } } });
  const parentResponse = await fetch("http://localhost:8000/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: parent.email, password: process.env.SEED_PASSWORD || "School@2026" }) });
  const parentLogin = await parentResponse.json();
  if (!parentResponse.ok) throw Error("Parent login failed");
  const denied = await fetch(`http://localhost:8000/api/v1/wallet/${wallet.id}/deduct`, { method: "POST", headers: { authorization: `Bearer ${parentLogin.accessToken}`, "content-type": "application/json" }, body: JSON.stringify({ amount: 1 }) });
  if (denied.status !== 403) throw Error(`Parent accessed cashier operation (${denied.status})`);
  const receiptDenied = await fetch(`http://localhost:8000/api/v1/wallet/transactions/${tx.find((item) => item.transactionType === 'Credit').id}/receipt`, { headers: { authorization: `Bearer ${parentLogin.accessToken}` } });
  if (receiptDenied.status !== 403) throw Error(`Parent accessed accountant receipt (${receiptDenied.status})`);
  const paged = await fetch(`http://localhost:8000/api/v1/wallet/${wallet.id}/movements?page=1&limit=1&type=Debit`, { headers: { authorization: `Bearer ${login.accessToken}` } });
  const pagedBody = await paged.json();
  if (!paged.ok || pagedBody.total !== 1 || pagedBody.items.length !== 1 || !pagedBody.items[0].isReversed) throw Error('Paged debit did not include reversal status');
  recoveryKey = randomUUID();
  const registered = await fetch('http://localhost:8000/api/v1/wallet/operation-requests', { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ walletId: wallet.id, kind: 'top-up', amount: 5, key: recoveryKey }) });
  if (!registered.ok) throw Error(`Operation registration failed (${registered.status})`);
  const conflict = await fetch('http://localhost:8000/api/v1/wallet/operation-requests', { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ walletId: wallet.id, kind: 'top-up', amount: 6, key: recoveryKey }) });
  if (conflict.status !== 409) throw Error(`Changed request reused operation key (${conflict.status})`);
  const parentExecute = await fetch(`http://localhost:8000/api/v1/wallet/operation-requests/${recoveryKey}/execute`, { method: 'POST', headers: { authorization: `Bearer ${parentLogin.accessToken}` } });
  if (parentExecute.status !== 403) throw Error(`Parent executed cashier operation (${parentExecute.status})`);
  const separate = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await separate.context().addCookies([
    { name: 'school_access_token', value: login.accessToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_refresh_token', value: login.refreshToken, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_tenant_id', value: schoolId, domain: 'localhost', path: '/', sameSite: 'Lax' },
    { name: 'school_user_role', value: 'Accountant', domain: 'localhost', path: '/', sameSite: 'Lax' },
  ]);
  await separate.goto('http://localhost:3000/ar/admin/fees-finance/wallet', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await separate.getByText(marker, { exact: false }).first().waitFor({ timeout: 45000 });
  await separate.getByText(/5 .*\S+/).first().waitFor({ timeout: 45000 });
  await separate.getByRole('button', { name: 'متابعة العملية' }).click({ timeout: 45000 });
  await separate.getByText('هناك عملية لم تصل نتيجتها.', { exact: false }).waitFor({ state: 'hidden', timeout: 45000 });
  const repeat = await fetch(`http://localhost:8000/api/v1/wallet/operation-requests/${recoveryKey}/execute`, { method: 'POST', headers: { authorization: `Bearer ${login.accessToken}` } });
  if (!repeat.ok || Number((await p.studentWallets.findUniqueOrThrow({ where: { id: wallet.id } })).balance) !== 105) throw Error('Cross-device recovery duplicated or failed to apply credit');
  const recovered = await p.walletTransactions.findMany({ where: { schoolId, walletId: wallet.id, idempotencyKey: recoveryKey } });
  if (recovered.length !== 1 || !recovered[0].ledgerJournalId) throw Error('Recovered movement or journal missing');
  await separate.close();
  console.log(
    "PASS accountant browser top-up, deduction, refund, ledger and role restrictions",
  );
} catch (e) {
  if (page)
    console.error(
      "Page:",
      page.url(),
      (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(-1200),
    );
  throw e;
} finally {
  if (browser) await browser.close();
  if (recoveryKey) await p.idempotencyKeys.deleteMany({ where: { idempotencyKey: recoveryKey, resourceType: 'WalletOperation' } });
  if (student) {
    const wallets = await p.studentWallets.findMany({
      where: { schoolId, studentId: student.id },
      select: { id: true },
    });
    const tx = await p.walletTransactions.findMany({
      where: { schoolId, walletId: { in: wallets.map((x) => x.id) } },
      select: { id: true, idempotencyKey: true },
    });
    await p.idempotencyKeys.deleteMany({ where: { resourceType: 'WalletOperation', idempotencyKey: { in: tx.map((item) => item.idempotencyKey).filter(Boolean) } } });
    await p.ledgerJournal.deleteMany({
      where: {
        schoolId,
        sourceType: "WalletTransaction",
        sourceId: { in: tx.map((x) => x.id) },
      },
    });
    await p.students.deleteMany({ where: { id: student.id, userId: user.id } });
  }
  if (user)
    await p.users.deleteMany({ where: { id: user.id, fullName: marker } });
  await p.$disconnect();
}
