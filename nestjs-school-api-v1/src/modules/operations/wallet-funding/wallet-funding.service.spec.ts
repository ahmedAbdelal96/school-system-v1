import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { WalletFundingService } from './wallet-funding.service';
import { PaymobService } from './providers';

describe('WalletFundingService', () => {
  const makePrismaMock = () => {
    const prismaMock: any = {
      users: { findFirst: jest.fn().mockResolvedValue({ fullName: 'Parent User', email: 'parent@example.invalid', phone: '+201000000000' }) },
      auditLogs: { create: jest.fn().mockResolvedValue({}) },
      students: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([{ id: 'student-1', studentCode: 'ST-000001' }, { id: 'student-2', studentCode: 'ST-000002' }]),
      },
      parentStudents: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      walletTopUpIntents: {
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      walletGatewayTransactions: {
        findFirst: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      gatewayWebhookLogs: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      walletTransactions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn(),
      },
      studentWallets: {
        findFirst: jest.fn(),
      },
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      $transaction: jest.fn(async (callback: any) => callback(prismaMock)),
    };

    return prismaMock;
  };

  const makeGatewayTransaction = (overrides: Record<string, unknown> = {}) => ({
    id: 'gw-1',
    schoolId: 'school-1',
    walletTopUpIntentId: 'intent-1',
    provider: 'Paymob',
    providerTransactionId: 'txn-1',
    providerOrderId: 'order-1',
    providerEventId: 'event-1',
    providerReference: 'ref-1',
    status: 'Received',
    amount: '150.00',
    currency: 'EGP',
    rawRequest: null,
    rawResponse: null,
    rawWebhookPayload: null,
    signatureValid: true,
    verifiedAt: new Date('2026-04-28T00:00:00.000Z'),
    settledAt: new Date('2026-04-28T00:10:00.000Z'),
    errorReason: null,
    createdAt: new Date('2026-04-28T00:00:00.000Z'),
    updatedAt: new Date('2026-04-28T00:00:00.000Z'),
    walletTopUpIntents: { schoolId: 'school-1' },
    ...overrides,
  });

  const makeWebhookLog = (overrides: Record<string, unknown> = {}) => ({
    id: 'wh-1',
    schoolId: 'school-1',
    walletTopUpIntentId: 'intent-1',
    provider: 'Paymob',
    eventType: 'TRANSACTION',
    externalEventId: 'event-1',
    headers: null,
    payload: null,
    signatureValid: true,
    status: 'Processed',
    errorReason: null,
    receivedAt: new Date('2026-04-28T00:00:00.000Z'),
    processedAt: new Date('2026-04-28T00:10:00.000Z'),
    createdAt: new Date('2026-04-28T00:00:00.000Z'),
    walletTopUpIntents: { schoolId: 'school-1' },
    ...overrides,
  });

  const createService = () => {
    const prismaMock = makePrismaMock();
    prismaMock.walletTopUpIntents.findMany.mockImplementation(async () => {
      const match = await prismaMock.walletTopUpIntents.findFirst();
      return match ? [match] : [];
    });
    const paymobMock: any = {
      createCheckoutIntent: jest.fn(),
    };
    const walletMock: any = {
      getWalletByStudent: jest.fn(),
      topUp: jest.fn(),
    };
    const configMock: any = {
      get: jest.fn((key: string) => {
        if (key === 'PAYMOB_HMAC_SECRET') {
          return 'test-secret';
        }
        return null;
      }),
    };
    const service = new WalletFundingService(prismaMock, paymobMock, walletMock, configMock);
    return { service, prismaMock, paymobMock, walletMock, configMock };
  };

  const signWebhook = (body: Record<string, any>, secret = 'test-secret') => {
    const obj = body.obj;
    Object.assign(obj, {
      created_at: '2026-01-01T00:00:00Z', error_occured: false, has_parent_transaction: false,
      integration_id: 123, is_3d_secure: true, is_auth: false, is_capture: false,
      is_refunded: false, is_standalone_payment: true, is_voided: false,
      order: { id: obj.order_id }, owner: 42, pending: obj.pending ?? false, success: obj.success ?? true,
      source_data: { pan: '1234', sub_type: 'card', type: 'card' },
    });
    const fields = [obj.amount_cents, obj.created_at, obj.currency, obj.error_occured,
      obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure, obj.is_auth,
      obj.is_capture, obj.is_refunded, obj.is_standalone_payment, obj.is_voided, obj.order.id,
      obj.owner, obj.pending, obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success];
    return createHmac('sha512', secret).update(fields.map(String).join('')).digest('hex');

    /*
    const flatten = (value: any, prefix = ''): Record<string, string> => {
      const result: Record<string, string> = {};
      const visit = (node: any, currentPath: string) => {
        if (node === null || node === undefined) {
          return;
        }
        if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
          result[currentPath] = String(node);
          return;
        }
        if (Array.isArray(node)) {
          node.forEach((item, index) => visit(item, `${currentPath}.${index}`));
          return;
        }
        if (typeof node === 'object') {
          for (const [key, child] of Object.entries(node)) {
            if (key === 'hmac' || key === 'signature') continue;
            const nextPath = currentPath ? `${currentPath}.${key}` : key;
            visit(child, nextPath);
          }
        }
      };
      visit(value, prefix);
      return result;
    };

    const source = body?.obj && typeof body.obj === 'object' ? body.obj : body;
    const canonical = Object.keys(flatten(source))
      .sort((a, b) => a.localeCompare(b))
      .map((key) => flatten(source)[key])
      .join('');

    return createHmac('sha512', secret).update(canonical).digest('hex'); */
  };

  const makeIntent = (overrides: Record<string, unknown> = {}) => ({
    id: 'intent-1',
    schoolId: 'school-1',
    studentId: 'student-1',
    parentUserId: 'parent-user-1',
    amount: '150.00',
    currency: 'EGP',
    status: 'Pending',
    provider: null,
    providerOrderId: null,
    providerPaymentKey: null,
    providerReference: null,
    checkoutUrl: null,
    idempotencyKey: 'idem-1',
    metadata: null,
    expiresAt: null,
    confirmedAt: null,
    failedAt: null,
    cancelledAt: null,
    createdAt: new Date('2026-04-28T00:00:00.000Z'),
    updatedAt: new Date('2026-04-28T00:00:00.000Z'),
    ...overrides,
  });

  it('returns the linked child wallet balance with the configured school currency', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1' });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    prismaMock.studentWallets.findFirst.mockResolvedValue({ id: 'wallet-1', balance: { toFixed: () => '45.50' } });
    prismaMock.walletTransactions.count.mockResolvedValue(3);

    await expect(service.getParentWalletSummary('school-1', 'parent-1', 'student-1')).resolves.toEqual({
      studentId: 'student-1',
      currency: 'EGP',
      balance: '45.50',
      totalTransactions: 3,
    });
  });

  it('denies a parent wallet summary for a child with no parent link', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-2' });
    prismaMock.parentStudents.findFirst.mockResolvedValue(null);

    await expect(service.getParentWalletSummary('school-1', 'parent-1', 'student-2')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.studentWallets.findFirst).not.toHaveBeenCalled();
  });

  it('creates a wallet top-up intent for a linked child', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(null);
    prismaMock.walletTopUpIntents.create.mockResolvedValue(makeIntent());

    const intent = await service.createTopUpIntent('school-1', 'parent-user-1', {
      studentId: 'student-1',
      amount: 150,
      currency: 'EGP',
      idempotencyKey: 'idem-1',
    });

    expect(intent.id).toBe('intent-1');
    expect(prismaMock.walletTopUpIntents.create).toHaveBeenCalledTimes(1);
  });

  it('rejects funding an unrelated student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.parentStudents.findFirst.mockResolvedValue(null);

    await expect(
      service.createTopUpIntent('school-1', 'parent-user-1', {
        studentId: 'student-1',
        amount: 150,
        currency: 'EGP',
        idempotencyKey: 'idem-1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deduplicates top-up intents by idempotency key', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(makeIntent());
    prismaMock.walletTopUpIntents.create.mockResolvedValue(makeIntent());

    const first = await service.createTopUpIntent('school-1', 'parent-user-1', {
      studentId: 'student-1',
      amount: 150,
      currency: 'EGP',
      idempotencyKey: 'same-key',
    });
    const second = await service.createTopUpIntent('school-1', 'parent-user-1', {
      studentId: 'student-1',
      amount: 150,
      currency: 'EGP',
      idempotencyKey: 'same-key',
    });

    expect(first.id).toBe('intent-1');
    expect(second.id).toBe('intent-1');
    expect(prismaMock.walletTopUpIntents.create).toHaveBeenCalledTimes(1);
  });

  it('recovers a unique-key race outside the aborted transaction', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    prismaMock.$transaction.mockRejectedValue({ code: 'P2002' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    const result = await service.createTopUpIntent('school-1', 'parent-user-1', { studentId: 'student-1', amount: 150, idempotencyKey: 'idem-1' });
    expect(result.id).toBe('intent-1');
    expect(prismaMock.walletTopUpIntents.findFirst).toHaveBeenCalledWith({ where: { schoolId: 'school-1', idempotencyKey: 'idem-1' } });
  });

  it('blocks cross-school wallet top-up requests', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-2' });

    await expect(
      service.createTopUpIntent('school-1', 'parent-user-1', {
        studentId: 'student-1',
        amount: 150,
        currency: 'EGP',
        idempotencyKey: 'idem-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists only intents for the parent children in the current school', async () => {
    const { service, prismaMock } = createService();

    prismaMock.parentStudents.findMany.mockResolvedValue([{ studentId: 'student-1' }, { studentId: 'student-2' }]);
    prismaMock.walletTopUpIntents.findMany.mockResolvedValue([makeIntent()]);

    const intents = await service.listTopUpIntents('school-1', 'parent-user-1');

    expect(intents).toHaveLength(1);
    expect(intents[0].studentCode).toBe('ST-000001');
    expect(prismaMock.walletTopUpIntents.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-1',
          studentId: { in: ['student-1', 'student-2'] },
        }),
      }),
    );
  });

  it('returns an intent only when the parent has access to the student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });

    const intent = await service.getTopUpIntent('school-1', 'parent-user-1', 'intent-1');

    expect(intent.id).toBe('intent-1');
  });

  it('creates a Paymob checkout for a valid parent intent', async () => {
    const { service, prismaMock, paymobMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    paymobMock.createCheckoutIntent = jest.fn().mockResolvedValue({
      provider: 'PAYMOB',
      providerOrderId: 'order-1',
      providerPaymentKey: 'token-1',
      providerReference: 'ref-1',
      checkoutUrl: 'https://paymob.example/checkout',
      expiresAt: new Date('2026-04-29T00:00:00.000Z'),
      rawRequest: { hello: 'world' },
      rawResponse: { client_secret: 'token-1' },
    }) as any;
    prismaMock.walletTopUpIntents.update.mockResolvedValue(
      makeIntent({
        status: 'AwaitingPayment',
        provider: 'Paymob',
        providerOrderId: 'order-1',
        providerPaymentKey: 'token-1',
        providerReference: 'ref-1',
        checkoutUrl: 'https://paymob.example/checkout',
        expiresAt: new Date('2026-04-29T00:00:00.000Z'),
      }),
    );
    prismaMock.walletTopUpIntents.findFirstOrThrow.mockResolvedValue(makeIntent({ status: 'AwaitingPayment', provider: 'Paymob', providerOrderId: 'order-1', providerPaymentKey: 'token-1', checkoutUrl: 'https://paymob.example/checkout' }));
    prismaMock.walletGatewayTransactions.create.mockResolvedValue({ id: 'gw-1' });

    const result = await service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1');

    expect(result.intentId).toBe('intent-1');
    expect(result.provider).toBe('Paymob');
    expect(result.providerOrderId).toBe('order-1');
    expect(result.checkoutUrl).toBe('https://paymob.example/checkout');
    expect(paymobMock.createCheckoutIntent).toHaveBeenCalledTimes(1);
  });

  it('prevents unrelated parents from creating payment for an intent', async () => {
    const { service, prismaMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue(null);

    await expect(service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows only one concurrent caller to contact the payment provider', async () => {
    const { service, prismaMock, paymobMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    prismaMock.walletTopUpIntents.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    paymobMock.createCheckoutIntent.mockRejectedValue(new Error('network timeout'));
    const results = await Promise.allSettled([
      service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1'),
      service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1'),
    ]);
    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(paymobMock.createCheckoutIntent).toHaveBeenCalledTimes(1);
    expect(prismaMock.walletTopUpIntents.updateMany).toHaveBeenCalledTimes(2);
  });

  it('records a school review without confirming or crediting the wallet', async () => {
    const { service, prismaMock, walletMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent({ status: 'PaymentPending' }));
    await expect(service.recordPendingReview('school-1', 'staff-1', 'intent-1', 'Awaiting provider response')).resolves.toEqual({ saved: true });
    expect(prismaMock.auditLogs.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.walletTopUpIntents.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', status: 'PaymentPending' }) }));
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('rejects review after a request has changed status', async () => {
    const { service, prismaMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent({ status: 'Confirmed' }));
    await expect(service.recordPendingReview('school-1', 'staff-1', 'intent-1', 'Review complete')).rejects.toThrow('no longer needs review');
    expect(prismaMock.auditLogs.create).not.toHaveBeenCalled();
  });

  it('does not save or audit a stale review when the request changes concurrently', async () => {
    const { service, prismaMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent({ status: 'PaymentPending' }));
    prismaMock.walletTopUpIntents.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.recordPendingReview('school-1', 'staff-1', 'intent-1', 'Review in progress')).rejects.toThrow('changed during review');
    expect(prismaMock.auditLogs.create).not.toHaveBeenCalled();
  });

  it('does not settle without verified provider evidence', async () => {
    const { service, prismaMock, walletMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent({ status: 'PaymentPending' }));
    prismaMock.walletGatewayTransactions.findFirst.mockResolvedValue(null);
    await expect(service.settleFromVerifiedWebhook('school-1', 'staff-1', 'intent-1')).rejects.toThrow('No verified payment evidence');
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('revalidates stored payment evidence before reprocessing settlement', async () => {
    const { service, prismaMock } = createService();
    const body = { type: 'TRANSACTION', obj: { id: 'txn-1', success: true, pending: false, amount_cents: 15000, currency: 'EGP', order_id: 'order-1' } };
    const signature = signWebhook(body);
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent({ status: 'PaymentPending', providerOrderId: 'order-1' }));
    prismaMock.walletGatewayTransactions.findFirst.mockResolvedValue({ providerTransactionId: 'txn-1', rawWebhookPayload: body });
    prismaMock.gatewayWebhookLogs.findFirst.mockResolvedValue({ headers: { 'x-paymob-hmac': signature } });
    const handler = jest.spyOn(service, 'handlePaymobWalletTopUpWebhook').mockResolvedValue({ intentId: 'intent-1', status: 'Confirmed', provider: 'Paymob', webhookLogId: 'wh-1', walletTransactionId: 'wallet-txn-1' } as any);
    await expect(service.settleFromVerifiedWebhook('school-1', 'staff-1', 'intent-1')).resolves.toMatchObject({ status: 'Confirmed' });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(prismaMock.auditLogs.create).toHaveBeenCalledTimes(1);
  });

  it('does not settle a request outside the current school', async () => {
    const { service, prismaMock, walletMock } = createService();
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(null);
    await expect(service.settleFromVerifiedWebhook('other-school', 'staff-1', 'intent-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('returns existing checkout data on repeated create-payment requests', async () => {
    const { service, prismaMock, paymobMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(
      makeIntent({
        status: 'AwaitingPayment',
        provider: 'Paymob',
        providerOrderId: 'order-1',
        providerPaymentKey: 'token-1',
        checkoutUrl: 'https://paymob.example/checkout',
      }),
    );
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });

    const result = await service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1');

    expect(result.providerOrderId).toBe('order-1');
    expect(paymobMock.createCheckoutIntent).not.toHaveBeenCalled();
  });

  it('surfaces missing Paymob config clearly', async () => {
    const { service, prismaMock, paymobMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    paymobMock.createCheckoutIntent = jest.fn().mockRejectedValue(
      new Error('Missing Paymob configuration: PAYMOB_API_KEY'),
    ) as any;

    await expect(service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1')).rejects.toThrow(
      /Missing Paymob configuration/i,
    );
  });

  it('stores failed provider responses safely when checkout creation fails', async () => {
    const { service, prismaMock, paymobMock } = createService();

    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(makeIntent());
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });
    paymobMock.createCheckoutIntent = jest.fn().mockRejectedValue(new Error('gateway down')) as any;
    prismaMock.walletGatewayTransactions.create.mockResolvedValue({ id: 'gw-failed' });
    prismaMock.walletTopUpIntents.update.mockResolvedValue(
      makeIntent({ status: 'Failed', failedAt: new Date('2026-04-28T00:00:00.000Z') }),
    );

    await expect(service.createTopUpPayment('school-1', 'parent-user-1', 'intent-1')).rejects.toThrow(
      'gateway down',
    );

    expect(prismaMock.walletGatewayTransactions.create).toHaveBeenCalled();
  });

  it('confirms a valid Paymob webhook and funds the wallet once', async () => {
    const { service, prismaMock, walletMock } = createService();

    const body = {
      type: 'TRANSACTION',
      obj: {
        id: 'txn-1',
        success: true,
        pending: false,
        amount_cents: 15000,
        currency: 'EGP',
        order_id: 'order-1',
        merchant_order_id: 'intent-1',
        reference: 'ref-1',
      },
    };

    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(
      makeIntent({
        status: 'AwaitingPayment',
        providerOrderId: 'order-1',
        providerReference: 'ref-1',
      }),
    );
    prismaMock.walletGatewayTransactions.findFirst.mockResolvedValue(null);
    prismaMock.walletGatewayTransactions.create.mockResolvedValue({ id: 'gw-1' });
    prismaMock.walletGatewayTransactions.update.mockResolvedValue({ id: 'gw-1' });
    prismaMock.walletGatewayTransactions.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.gatewayWebhookLogs.update.mockResolvedValue({ id: 'wh-1' });
    prismaMock.walletTopUpIntents.update.mockResolvedValue(
      makeIntent({
        status: 'Confirmed',
        providerOrderId: 'order-1',
        providerReference: 'ref-1',
        confirmedAt: new Date('2026-04-28T00:00:00.000Z'),
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1', studentId: 'student-1' });
    walletMock.topUp.mockResolvedValue({ id: 'wallet-txn-1' });

    const signature = signWebhook(body);
    const result = await service.handlePaymobWalletTopUpWebhook({
      body: { ...body, hmac: signature },
      headers: { 'x-paymob-hmac': signature },
      query: {},
    });

    expect(result.status).toBe('Confirmed');
    expect(walletMock.topUp).toHaveBeenCalledTimes(1);
    expect(prismaMock.gatewayWebhookLogs.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.walletGatewayTransactions.create).toHaveBeenCalledTimes(1);
  });

  it('interprets webhook amount_cents as minor units even for small payments', () => {
    const { service } = createService();
    expect((service as any).extractWebhookAmount({ obj: { amount_cents: 500 } })).toBe(5);
    expect((service as any).extractWebhookAmount({ obj: { amount_cents: 1000 } })).toBe(10);
    expect((service as any).extractWebhookAmount({ obj: { amount: 150 } })).toBe(150);
  });

  it('rejects an invalid Paymob HMAC without funding the wallet', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });

    await expect(
      service.handlePaymobWalletTopUpWebhook({
        body: { type: 'TRANSACTION', obj: { id: 'txn-1' } },
        headers: { 'x-paymob-hmac': 'deadbeef' },
        query: {},
      }),
    ).rejects.toThrow(/Invalid Paymob HMAC\/signature/i);

    expect(walletMock.topUp).not.toHaveBeenCalled();
    expect(prismaMock.gatewayWebhookLogs.create).toHaveBeenCalledTimes(1);
  });

  it('rejects a signed transaction when a signed field is changed', async () => {
    const { service, prismaMock, walletMock } = createService();
    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });
    const body = { type: 'TRANSACTION', obj: { id: 'txn-1', success: true, pending: false, amount_cents: 500, currency: 'EGP', order_id: 'order-1' } };
    const signature = signWebhook(body);
    body.obj.amount_cents = 600;
    await expect(service.handlePaymobWalletTopUpWebhook({ body, headers: {}, query: { hmac: signature } })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('does not double fund on duplicate confirmed webhook delivery', async () => {
    const { service, prismaMock, walletMock } = createService();

    const body = {
      type: 'TRANSACTION',
      obj: {
        id: 'txn-1',
        success: true,
        pending: false,
        amount_cents: 15000,
        currency: 'EGP',
        order_id: 'order-1',
        merchant_order_id: 'intent-1',
        reference: 'ref-1',
      },
    };

    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(
      makeIntent({
        status: 'Confirmed',
        providerOrderId: 'order-1',
        providerReference: 'ref-1',
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1', studentId: 'student-1' });
    prismaMock.walletTransactions.findFirst.mockResolvedValue({ id: 'wallet-txn-1' });
    prismaMock.gatewayWebhookLogs.update.mockResolvedValue({ id: 'wh-1' });

    const signature = signWebhook(body);
    const result = await service.handlePaymobWalletTopUpWebhook({
      body: { ...body, hmac: signature },
      headers: { 'x-paymob-hmac': signature },
      query: {},
    });

    expect(result.status).toBe('Confirmed');
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('rejects amount mismatch safely', async () => {
    const { service, prismaMock, walletMock } = createService();

    const body = {
      type: 'TRANSACTION',
      obj: {
        id: 'txn-1',
        success: true,
        pending: false,
        amount_cents: 9999,
        currency: 'EGP',
        order_id: 'order-1',
        merchant_order_id: 'intent-1',
        reference: 'ref-1',
      },
    };

    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(
      makeIntent({
        status: 'AwaitingPayment',
        amount: '150.00',
        providerOrderId: 'order-1',
        providerReference: 'ref-1',
      }),
    );
    prismaMock.walletGatewayTransactions.create.mockResolvedValue({ id: 'gw-rejected' });
    prismaMock.walletTopUpIntents.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.gatewayWebhookLogs.update.mockResolvedValue({ id: 'wh-1' });

    const signature = signWebhook(body);

    await expect(
      service.handlePaymobWalletTopUpWebhook({
        body: { ...body, hmac: signature },
        headers: { 'x-paymob-hmac': signature },
        query: {},
      }),
    ).rejects.toThrow(/Amount or currency mismatch/i);

    expect(walletMock.topUp).not.toHaveBeenCalled();
    expect(prismaMock.walletGatewayTransactions.create).toHaveBeenCalled();
  });

  it('handles unknown provider references without funding', async () => {
    const { service, prismaMock, walletMock } = createService();

    const body = {
      type: 'TRANSACTION',
      obj: {
        id: 'txn-unknown',
        amount_cents: 15000,
        currency: 'EGP',
        order_id: 'order-unknown',
      },
    };

    prismaMock.gatewayWebhookLogs.create.mockResolvedValue({ id: 'wh-1' });
    prismaMock.walletTopUpIntents.findFirst.mockResolvedValue(null);
    prismaMock.gatewayWebhookLogs.update.mockResolvedValue({ id: 'wh-1' });

    const signature = signWebhook(body);
    const result = await service.handlePaymobWalletTopUpWebhook({
      body: { ...body, hmac: signature },
      headers: { 'x-paymob-hmac': signature },
      query: {},
    });

    expect(result.status).toBe('Ignored');
    expect(walletMock.topUp).not.toHaveBeenCalled();
  });

  it('lists top-up intents with admin filters', async () => {
    const { service, prismaMock } = createService();

    prismaMock.walletTopUpIntents.findMany.mockResolvedValue([makeIntent()]);
    prismaMock.walletTopUpIntents.count.mockResolvedValue(1);

    const result = await service.adminListTopUpIntents('school-1', {
      status: 'Pending' as any,
      studentId: 'student-1',
      parentUserId: 'parent-user-1',
      provider: 'Paymob' as any,
      dateFrom: '2026-04-27T00:00:00.000Z',
      dateTo: '2026-04-29T00:00:00.000Z',
      page: 2,
      limit: 25,
    });

    expect(result.total).toBe(1);
    expect(prismaMock.walletTopUpIntents.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-1',
          status: 'Pending',
          studentId: 'student-1',
          parentUserId: 'parent-user-1',
          provider: 'Paymob',
        }),
        skip: 25,
        take: 25,
      }),
    );
  });

  it('lists gateway transactions with admin filters', async () => {
    const { service, prismaMock } = createService();

    prismaMock.walletGatewayTransactions.findMany.mockResolvedValue([makeGatewayTransaction()]);
    prismaMock.walletGatewayTransactions.count.mockResolvedValue(1);

    const result = await service.adminListGatewayTransactions('school-1', {
      status: 'Received' as any,
      provider: 'Paymob' as any,
      providerTransactionId: 'txn-1',
      providerOrderId: 'order-1',
      walletTopUpIntentId: 'intent-1',
      dateFrom: '2026-04-27T00:00:00.000Z',
      dateTo: '2026-04-29T00:00:00.000Z',
      page: 1,
      limit: 10,
    });

    expect(result.total).toBe(1);
    expect(prismaMock.walletGatewayTransactions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-1',
          status: 'Received',
          provider: 'Paymob',
          providerTransactionId: 'txn-1',
          providerOrderId: 'order-1',
          walletTopUpIntentId: 'intent-1',
        }),
      }),
    );
  });

  it('lists webhook logs with admin filters', async () => {
    const { service, prismaMock } = createService();

    prismaMock.gatewayWebhookLogs.findMany.mockResolvedValue([makeWebhookLog()]);
    prismaMock.gatewayWebhookLogs.count.mockResolvedValue(1);

    const result = await service.adminListWebhookLogs('school-1', {
      status: 'Processed' as any,
      provider: 'Paymob' as any,
      externalEventId: 'event-1',
      signatureValid: 'true',
      dateFrom: '2026-04-27T00:00:00.000Z',
      dateTo: '2026-04-29T00:00:00.000Z',
      page: 1,
      limit: 10,
    });

    expect(result.total).toBe(1);
    expect(prismaMock.gatewayWebhookLogs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-1',
          status: 'Processed',
          provider: 'Paymob',
          externalEventId: 'event-1',
          signatureValid: true,
        }),
      }),
    );
  });

  it('returns a reconciliation summary with mismatch counts', async () => {
    const { service, prismaMock } = createService();

    prismaMock.walletTopUpIntents.findMany
      .mockResolvedValueOnce([makeIntent({ id: 'pending-1', amount: '10.00', status: 'Pending' })])
      .mockResolvedValueOnce([makeIntent({ id: 'awaiting-1', amount: '20.00', status: 'AwaitingPayment' })])
      .mockResolvedValueOnce([makeIntent({ id: 'confirmed-1', amount: '30.00', status: 'Confirmed' })])
      .mockResolvedValueOnce([makeIntent({ id: 'failed-1', amount: '40.00', status: 'Failed' })]);
    prismaMock.gatewayWebhookLogs.findMany
      .mockResolvedValueOnce([{ id: 'wh-failed' }])
      .mockResolvedValueOnce([
        makeWebhookLog({
          id: 'wh-processed-1',
          walletTopUpIntentId: 'confirmed-1',
          externalEventId: 'event-processed-1',
          walletTopUpIntents: { schoolId: 'other-school' },
        }),
      ]);
    prismaMock.walletGatewayTransactions.findMany
      .mockResolvedValueOnce([{ id: 'gw-failed' }])
      .mockResolvedValueOnce([
        makeGatewayTransaction({
          id: 'gw-mismatch-1',
          walletTopUpIntentId: 'confirmed-1',
          providerEventId: 'event-processed-1',
          walletTopUpIntents: { schoolId: 'other-school' },
        }),
      ]);
    prismaMock.walletTransactions.findMany.mockResolvedValue([]);

    const summary = await service.getAdminReconciliationSummary('school-1');

    expect(summary.pendingIntentCount).toBe(1);
    expect(summary.awaitingPaymentCount).toBe(1);
    expect(summary.confirmedIntentCount).toBe(1);
    expect(summary.failedIntentCount).toBe(1);
    expect(summary.webhookFailedCount).toBe(1);
    expect(summary.gatewayTransactionFailedCount).toBe(1);
    expect(summary.totalConfirmedAmount).toBe('30.00');
    expect(summary.totalPendingAmount).toBe('30.00');
    expect(summary.mismatchCount.confirmedIntentWithoutWalletTransaction).toBe(1);
    expect(summary.mismatchCount.gatewayTransactionWithoutIntent).toBe(1);
    expect(summary.mismatchCount.processedWebhookWithoutGatewayTransaction).toBe(1);
  });
});
