import { PrismaClient, FeePaymentIntentStatus, PaymentMethod } from '@prisma/client';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { DigitalTuitionCheckoutService } from '../../src/modules/operations/fees-finance/services/digital-tuition-checkout.service';

/**
 * Fee-payment security proof on a real local database:
 * - invoice numbers are unique per school, not globally (two schools may
 *   hold the same daily number; a duplicate inside one school is rejected)
 * - a forged / unsigned / wrong-amount gateway webhook settles nothing
 * - a validly signed webhook settles exactly once, replays included
 * - parents cannot confirm their own payment intent
 *
 *   RUN_FEE_PAYMENT_SECURITY_TEST=true DATABASE_URL=postgresql://.../school_fee_test
 */
const run = process.env.RUN_FEE_PAYMENT_SECURITY_TEST === 'true' ? describe : describe.skip;
const HMAC_SECRET = 'integration-test-hmac-secret';

function sign(obj: any): string {
  const concatenated = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order?.id,
    obj.owner,
    obj.pending,
    obj.source_data?.pan,
    obj.source_data?.sub_type,
    obj.source_data?.type,
    obj.success,
  ].join('');
  return createHmac('sha512', HMAC_SECRET).update(concatenated).digest('hex');
}

run('Fee payment security (webhook fail-closed + per-school invoice numbers)', () => {
  const raw = new PrismaClient();
  const logger: any = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const fees = new FeesFinanceService(raw as any, logger, null as any, null as any, null as any, null as any);
  const configValues: Record<string, string | null> = {
    PAYMOB_SECRET_KEY: 'sk_test',
    PAYMOB_PUBLIC_KEY: 'pk_test',
    PAYMOB_INTEGRATION_ID: '123',
    PAYMOB_BASE_URL: 'https://accept.paymob.example',
    PAYMOB_HMAC_SECRET: HMAC_SECRET,
  };
  const checkout = new DigitalTuitionCheckoutService(
    raw as any,
    fees,
    { get: (key: string) => configValues[key] ?? null } as any,
    { createCheckoutIntent: jest.fn() } as any,
  );

  let schoolA: string;
  let schoolB: string;
  let studentA: string;
  let parentA: string;
  let invoiceA: string;
  let intentId: string;
  const invoiceNumber = 'INV-20261230-000001';

  const invoiceData = (schoolId: string, studentId: string) => ({
    schoolId,
    studentId,
    invoiceNumber,
    title: 'رسوم دراسية',
    totalAmount: 1000,
    balanceAmount: 1000,
    currency: 'EGP',
    issueDate: new Date(),
    dueDate: new Date(Date.now() + 86400000),
  });

  function webhookPayload(overrides: Record<string, any> = {}) {
    const obj = {
      amount_cents: 100000,
      created_at: '2026-12-30T00:00:00.000000',
      currency: 'EGP',
      error_occured: false,
      has_parent_transaction: false,
      id: 987654321,
      integration_id: 123,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: { id: 424242, merchant_order_id: intentId },
      owner: 1,
      pending: false,
      source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' },
      success: true,
      data: { message: 'Approved' },
      ...overrides,
    };
    return { type: 'TRANSACTION', obj };
  }

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Fee payment security test requires a local test database');
    }
    const suffix = Date.now().toString(36);
    const a = await raw.schools.create({ data: { name: `Fee A ${suffix}`, currency: 'EGP' } });
    const b = await raw.schools.create({ data: { name: `Fee B ${suffix}`, currency: 'EGP' } });
    schoolA = a.id;
    schoolB = b.id;
    await raw.schoolSettings.create({ data: { schoolId: schoolA, currency: 'EGP' } });
    await raw.schoolSettings.create({ data: { schoolId: schoolB, currency: 'EGP' } });

    const parent = await raw.users.create({
      data: {
        schoolId: schoolA,
        fullName: 'Parent A',
        email: `fee-parent-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    parentA = parent.id;
    const studentUser = await raw.users.create({
      data: {
        schoolId: schoolA,
        fullName: 'Student A',
        email: `fee-student-a-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    const studentBUser = await raw.users.create({
      data: {
        schoolId: schoolB,
        fullName: 'Student B',
        email: `fee-student-b-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    const sa = await raw.students.create({ data: { schoolId: schoolA, userId: studentUser.id } });
    const sb = await raw.students.create({ data: { schoolId: schoolB, userId: studentBUser.id } });
    studentA = sa.id;

    const invA = await raw.feeInvoices.create({ data: invoiceData(schoolA, studentA) });
    invoiceA = invA.id;
    // Same invoice number in the other school must succeed (the old global
    // unique constraint made this collide).
    await raw.feeInvoices.create({ data: invoiceData(schoolB, sb.id) });

    const intent = await raw.feePaymentIntents.create({
      data: {
        schoolId: schoolA,
        studentId: studentA,
        invoiceId: invoiceA,
        invoiceIds: [invoiceA],
        amount: 1000,
        method: PaymentMethod.Online,
        status: FeePaymentIntentStatus.PENDING,
        allocationPlan: [{ invoiceId: invoiceA, amount: 1000 }],
        requestedByUserId: parentA,
        createIdempotencyKey: `fee-sec-${suffix}`,
        requestHash: 'a'.repeat(64),
        providerReference: '424242',
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });
    intentId = intent.id;
  });

  afterAll(async () => {
    await raw.gatewayWebhookLogs.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.feePaymentIntents.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.feePayments.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.feeInvoices.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.students.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.users.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.schoolSettings.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.schools.deleteMany({ where: { id: { in: [schoolA, schoolB] } } });
    await raw.$disconnect();
  });

  it('rejects a duplicate invoice number inside the same school', async () => {
    await expect(
      raw.feeInvoices.create({ data: invoiceData(schoolA, studentA) }),
    ).rejects.toThrow();
  });

  it('generates the next per-school number without colliding across schools', async () => {
    const [nextA, nextB] = await Promise.all([
      raw.$transaction((tx) => (fees as any).generateInvoiceNumber(tx, schoolA)),
      raw.$transaction((tx) => (fees as any).generateInvoiceNumber(tx, schoolB)),
    ]);
    expect(nextA).toMatch(/-000002$/);
    expect(nextB).toMatch(/-000002$/);
  });

  it('parent cannot confirm their own payment intent', async () => {
    await expect(
      fees.confirmParentPaymentIntent(parentA, schoolA, intentId, {
        idempotencyKey: 'self-confirm',
      } as any),
    ).rejects.toThrow(ForbiddenException);
    const invoice = await raw.feeInvoices.findUnique({ where: { id: invoiceA } });
    expect(Number(invoice?.balanceAmount)).toBe(1000);
  });

  it('forged, unsigned, and wrong-amount webhooks settle nothing', async () => {
    const payload = webhookPayload();
    await expect(
      checkout.processGatewayWebhook({}, payload, 'deadbeef'.repeat(16)),
    ).rejects.toThrow(UnauthorizedException);
    await expect(checkout.processGatewayWebhook({}, payload, '')).rejects.toThrow(
      UnauthorizedException,
    );

    const wrongAmount = webhookPayload({ amount_cents: 100 });
    await expect(
      checkout.processGatewayWebhook({}, wrongAmount, sign(wrongAmount.obj)),
    ).rejects.toThrow('لا تطابق المستحق');

    const wrongOrder = webhookPayload({
      order: { id: 111111, merchant_order_id: intentId },
    });
    await expect(
      checkout.processGatewayWebhook({}, wrongOrder, sign(wrongOrder.obj)),
    ).rejects.toThrow('لا يطابق عملية الدفع');

    expect(await raw.feePayments.count({ where: { schoolId: schoolA } })).toBe(0);
    const invoice = await raw.feeInvoices.findUnique({ where: { id: invoiceA } });
    expect(Number(invoice?.balanceAmount)).toBe(1000);
  });

  it('rejects webhooks entirely when the HMAC secret is not configured', async () => {
    configValues.PAYMOB_HMAC_SECRET = null;
    try {
      const payload = webhookPayload();
      await expect(
        checkout.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow(UnauthorizedException);
    } finally {
      configValues.PAYMOB_HMAC_SECRET = HMAC_SECRET;
    }
    expect(await raw.feePayments.count({ where: { schoolId: schoolA } })).toBe(0);
  });

  it('valid signed webhook settles once; replay does not double-settle', async () => {
    const payload = webhookPayload();
    const signature = sign(payload.obj);

    const first = await checkout.processGatewayWebhook({}, payload, signature);
    expect(first.status).toBe('CONFIRMED');

    const replay = await checkout.processGatewayWebhook({}, payload, signature);
    expect(replay.status).toBe('CONFIRMED');
    expect(replay.duplicate).toBe(true);

    expect(await raw.feePayments.count({ where: { schoolId: schoolA } })).toBe(1);
    const invoice = await raw.feeInvoices.findUnique({ where: { id: invoiceA } });
    expect(Number(invoice?.balanceAmount)).toBe(0);
    expect(invoice?.status).toBe('Paid');
  });
});
