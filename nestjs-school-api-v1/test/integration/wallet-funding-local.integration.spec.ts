import { createHmac, randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';
import { WalletFundingService } from '../../src/modules/operations/wallet-funding/wallet-funding.service';

const local = process.env.RUN_LOCAL_FINANCE_INTEGRATION === 'true' ? describe : describe.skip;
local('Wallet funding on the existing development database', () => {
  const prisma = new PrismaClient();
  const marker = `fund-${randomUUID()}`;
  const userIds: string[] = [];
  const studentIds: string[] = [];
  const intentIds: string[] = [];
  const fixtureSchoolIds: string[] = [];
  beforeAll(() => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname) || url.pathname !== '/smart_school_system') throw Error('Expected local development database');
  });
  afterAll(async () => {
    try {
      await prisma.gatewayWebhookLogs.deleteMany({ where: { walletTopUpIntentId: { in: intentIds } } });
      await prisma.gatewayWebhookLogs.deleteMany({ where: { externalEventId: { startsWith: marker } } });
      await prisma.walletGatewayTransactions.deleteMany({ where: { walletTopUpIntentId: { in: intentIds } } });
      await prisma.walletTopUpIntents.deleteMany({ where: { id: { in: intentIds } } });
      for (const studentId of studentIds) {
        const wallets = await prisma.studentWallets.findMany({ where: { studentId }, select: { id: true } });
        const transactions = await prisma.walletTransactions.findMany({ where: { walletId: { in: wallets.map((w) => w.id) } }, select: { id: true } });
        await prisma.ledgerJournal.deleteMany({ where: { sourceType: 'WalletTransaction', sourceId: { in: transactions.map((t) => t.id) } } });
      }
      await prisma.students.deleteMany({ where: { id: { in: studentIds }, userId: { in: userIds } } });
      await prisma.users.deleteMany({ where: { id: { in: userIds }, fullName: marker } });
      await prisma.schools.deleteMany({ where: { id: { in: fixtureSchoolIds }, name: marker } });
    } finally { await prisma.$disconnect(); }
  });
  it('creates and confirms each school payment once, with the school currency', async () => {
    const schools = await prisma.schoolSettings.findMany({ where: { financeMode: 'BillingOnly' }, take: 3 });
    expect(schools).toHaveLength(3);
    for (const currency of ['AED', 'SAR']) {
      const school = await prisma.schools.create({ data: { name: marker, currency } });
      fixtureSchoolIds.push(school.id);
      schools.push(await prisma.schoolSettings.create({ data: { schoolId: school.id, currency } }));
    }
    for (const settings of schools) {
      const parentLink = await prisma.parentStudents.findFirst({ where: { schoolId: settings.schoolId, parentId: { not: null } } });
      let parentId = parentLink?.parentId;
      if (!parentId) {
        const parent = await prisma.users.create({ data: { schoolId: settings.schoolId, fullName: marker, passwordHash: marker } });
        userIds.push(parent.id);
        parentId = parent.id;
      }
      const user = await prisma.users.create({ data: { schoolId: settings.schoolId, fullName: marker, passwordHash: marker } });
      userIds.push(user.id);
      const student = await prisma.students.create({ data: { schoolId: settings.schoolId, userId: user.id } });
      studentIds.push(student.id);
      await prisma.parentStudents.create({ data: { schoolId: settings.schoolId, parentId, studentId: student.id } });
      const ref = `${marker}-${student.id}`;
      const provider = { createCheckoutIntent: jest.fn().mockResolvedValue({ provider: 'Paymob', providerOrderId: ref, providerPaymentKey: 'fixture', providerReference: ref, checkoutUrl: 'https://example.invalid', rawRequest: {}, rawResponse: {} }) };
      const wallet = new WalletService(prisma as any, new LedgerService(prisma as any));
      const config = { get: (key: string) => key === 'PAYMOB_HMAC_SECRET' ? 'local-fixture-secret' : null };
      const service = new WalletFundingService(prisma as any, provider as any, wallet, config as any);
      const intent = await service.createTopUpIntent(settings.schoolId, parentId, { studentId: student.id, amount: 50, idempotencyKey: ref });
      intentIds.push(intent.id);
      expect(intent.currency).toBe(settings.currency);
      expect((await service.createTopUpIntent(settings.schoolId, parentId, { studentId: student.id, amount: 50, idempotencyKey: ref })).id).toBe(intent.id);
      await service.createTopUpPayment(settings.schoolId, parentId, intent.id);
      const obj = { id: ref, amount_cents: 5000, currency: settings.currency, order_id: ref, merchant_order_id: intent.id, reference: ref, success: true, pending: false };
      const canonical = Object.keys(obj).sort((a, b) => a.localeCompare(b)).map((key) => String(obj[key as keyof typeof obj])).join('');
      const hmac = createHmac('sha512', 'local-fixture-secret').update(canonical).digest('hex');
      const request = { body: { type: 'TRANSACTION', obj, hmac }, headers: { 'x-paymob-hmac': hmac }, query: {} };
      const declined = { ...obj, id: `${ref}-declined`, success: false };
      const declinedCanonical = Object.keys(declined).sort((a, b) => a.localeCompare(b)).map((key) => String(declined[key as keyof typeof declined])).join('');
      const declinedHmac = createHmac('sha512', 'local-fixture-secret').update(declinedCanonical).digest('hex');
      await expect(service.handlePaymobWalletTopUpWebhook({ body: { type: 'TRANSACTION', obj: declined, hmac: declinedHmac }, headers: { 'x-paymob-hmac': declinedHmac }, query: {} })).rejects.toThrow('Payment is not confirmed successful');
      const wrongCurrency = { ...obj, id: `${ref}-wrong`, currency: settings.currency === 'AED' ? 'SAR' : 'AED' };
      const wrongCanonical = Object.keys(wrongCurrency).sort((a, b) => a.localeCompare(b)).map((key) => String(wrongCurrency[key as keyof typeof wrongCurrency])).join('');
      const wrongHmac = createHmac('sha512', 'local-fixture-secret').update(wrongCanonical).digest('hex');
      await expect(service.handlePaymobWalletTopUpWebhook({ body: { type: 'TRANSACTION', obj: wrongCurrency, hmac: wrongHmac }, headers: { 'x-paymob-hmac': wrongHmac }, query: {} })).rejects.toThrow('Amount or currency mismatch');
      expect(await prisma.studentWallets.count({ where: { schoolId: settings.schoolId, studentId: student.id } })).toBe(0);
      expect((await service.handlePaymobWalletTopUpWebhook(request)).status).toBe('Confirmed');
      await service.handlePaymobWalletTopUpWebhook(request);
      const duplicateObj = { ...obj, id: `${ref}-retry` };
      const duplicateCanonical = Object.keys(duplicateObj).sort((a, b) => a.localeCompare(b)).map((key) => String(duplicateObj[key as keyof typeof duplicateObj])).join('');
      const duplicateHmac = createHmac('sha512', 'local-fixture-secret').update(duplicateCanonical).digest('hex');
      expect((await service.handlePaymobWalletTopUpWebhook({ body: { type: 'TRANSACTION', obj: duplicateObj, hmac: duplicateHmac }, headers: { 'x-paymob-hmac': duplicateHmac }, query: {} })).status).toBe('Confirmed');
      const stored = await prisma.studentWallets.findFirstOrThrow({ where: { schoolId: settings.schoolId, studentId: student.id } });
      expect(Number(stored.balance)).toBe(50);
      const transactions = await prisma.walletTransactions.findMany({ where: { schoolId: settings.schoolId, walletId: stored.id } });
      expect(transactions).toHaveLength(1);
      expect(transactions[0].currency).toBe(settings.currency);
    }
  });
});
