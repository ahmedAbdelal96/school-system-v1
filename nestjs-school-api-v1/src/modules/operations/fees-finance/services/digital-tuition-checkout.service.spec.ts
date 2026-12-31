import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import {
  DigitalTuitionCheckoutService,
  ONLINE_PAYMENT_DISABLED_MESSAGE,
} from './digital-tuition-checkout.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { FeesFinanceService } from '../fees-finance.service';
import { PaymobService } from '../../wallet-funding/providers/paymob.service';
import { FeePaymentIntentStatus } from '@prisma/client';

const HMAC_SECRET = 'test-hmac-secret';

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

describe('DigitalTuitionCheckoutService', () => {
  let service: DigitalTuitionCheckoutService;
  let prisma: any;
  let feesFinanceService: any;
  let paymobService: any;
  let configValues: Record<string, string | null>;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockParentUserId = '22222222-2222-2222-2222-222222222222';
  const mockStudentId = '33333333-3333-3333-3333-333333333333';
  const mockInvoiceId = '44444444-4444-4444-4444-444444444444';
  const mockIntentId = '55555555-5555-5555-5555-555555555555';

  const gatewayConfig = {
    PAYMOB_SECRET_KEY: 'sk_test',
    PAYMOB_PUBLIC_KEY: 'pk_test',
    PAYMOB_INTEGRATION_ID: '123',
    PAYMOB_BASE_URL: 'https://accept.paymob.example',
    PAYMOB_HMAC_SECRET: HMAC_SECRET,
  };

  function webhookPayload(overrides: Record<string, any> = {}) {
    const obj = {
      amount_cents: 100000,
      created_at: '2026-12-30T00:00:00.000000',
      currency: 'EGP',
      error_occured: false,
      has_parent_transaction: false,
      id: 987654,
      integration_id: 123,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: { id: 424242, merchant_order_id: mockIntentId },
      owner: 1,
      pending: false,
      source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' },
      success: true,
      data: { message: 'Approved' },
      ...overrides,
    };
    return { type: 'TRANSACTION', obj };
  }

  function pendingIntent(overrides: Record<string, any> = {}) {
    return {
      id: mockIntentId,
      schoolId: mockSchoolId,
      studentId: mockStudentId,
      requestedByUserId: mockParentUserId,
      status: FeePaymentIntentStatus.PENDING,
      amount: '1000.00',
      providerReference: '424242',
      confirmedPaymentId: null,
      ...overrides,
    };
  }

  beforeEach(async () => {
    configValues = { ...gatewayConfig };
    prisma = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
      feeInvoices: { findMany: jest.fn() },
      feePaymentIntents: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      gatewayWebhookLogs: {
        create: jest.fn().mockResolvedValue({ id: 'wh-log-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      users: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ fullName: 'Parent One', email: 'p@test.local', phone: '0100' }),
      },
    };
    feesFinanceService = {
      assertParentChildLink: jest.fn().mockResolvedValue(true),
      createAudiencePaymentIntent: jest.fn(),
      confirmAudiencePaymentIntent: jest.fn(),
    };
    paymobService = {
      createCheckoutIntent: jest.fn().mockResolvedValue({
        providerOrderId: '424242',
        checkoutUrl: 'https://accept.paymob.example/unifiedcheckout/?publicKey=pk&clientSecret=cs',
      }),
    };
    const configService = { get: jest.fn((key: string) => configValues[key] ?? null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DigitalTuitionCheckoutService,
        { provide: PrismaService, useValue: prisma },
        { provide: FeesFinanceService, useValue: feesFinanceService },
        { provide: ConfigService, useValue: configService },
        { provide: PaymobService, useValue: paymobService },
      ],
    }).compile();

    service = module.get<DigitalTuitionCheckoutService>(DigitalTuitionCheckoutService);
  });

  describe('createCheckoutSession', () => {
    const openInvoice = {
      id: mockInvoiceId,
      invoiceNumber: 'INV-1',
      balanceAmount: '1000',
      status: 'Open',
      isLocked: false,
    };

    it('refuses with a clear Arabic message and creates nothing when the gateway is not configured', async () => {
      configValues = {};
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 1000,
        }),
      ).rejects.toThrow(ONLINE_PAYMENT_DISABLED_MESSAGE);
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 1000,
        }),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(feesFinanceService.createAudiencePaymentIntent).not.toHaveBeenCalled();
      expect(paymobService.createCheckoutIntent).not.toHaveBeenCalled();
    });

    it('throws BadRequestException if invoiceIds array is empty', async () => {
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [],
          amount: 500,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a locked invoice', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([{ ...openInvoice, isLocked: true }]);
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 500,
        }),
      ).rejects.toThrow('مقفلة');
    });

    it('rejects an invoice from another school (not found in scope)', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([]);
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 500,
        }),
      ).rejects.toThrow('غير متاحة للسداد');
      expect(prisma.feeInvoices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ schoolId: mockSchoolId, studentId: mockStudentId }),
        }),
      );
    });

    it('rejects amount above outstanding balance', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([openInvoice]);
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 1500,
        }),
      ).rejects.toThrow('أكبر من إجمالي المستحق');
    });

    it('rejects a different currency before creating an intent', async () => {
      prisma.schoolSettings.findUnique.mockResolvedValue({ currency: 'AED' });
      prisma.feeInvoices.findMany.mockResolvedValue([openInvoice]);
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 100,
          currency: 'EGP',
        }),
      ).rejects.toThrow("Currency must match the school's currency");
      expect(feesFinanceService.createAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('creates a real gateway order, stores its id, and returns the gateway checkout URL', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([openInvoice]);
      feesFinanceService.createAudiencePaymentIntent.mockResolvedValue({
        id: mockIntentId,
        status: FeePaymentIntentStatus.PENDING,
        expiresAt: new Date('2026-12-30T01:00:00Z'),
      });

      const result = await service.createCheckoutSession(mockParentUserId, mockSchoolId, {
        studentId: mockStudentId,
        invoiceIds: [mockInvoiceId],
        amount: 1000,
        currency: 'EGP',
      });

      expect(paymobService.createCheckoutIntent).toHaveBeenCalledWith(
        expect.objectContaining({ intentId: mockIntentId, amount: 1000, currency: 'EGP' }),
      );
      expect(prisma.feePaymentIntents.update).toHaveBeenCalledWith({
        where: { id: mockIntentId },
        data: { providerReference: '424242' },
      });
      expect(result.checkoutUrl).toContain('unifiedcheckout');
      expect(result.providerReference).toBe('424242');
    });

    it('fails the intent and charges nothing when gateway order creation fails', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([openInvoice]);
      feesFinanceService.createAudiencePaymentIntent.mockResolvedValue({
        id: mockIntentId,
        status: FeePaymentIntentStatus.PENDING,
        expiresAt: new Date(),
      });
      paymobService.createCheckoutIntent.mockRejectedValue(new Error('gateway down'));

      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 1000,
        }),
      ).rejects.toThrow('لم يتم خصم أي مبلغ');
      expect(prisma.feePaymentIntents.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: FeePaymentIntentStatus.FAILED }),
        }),
      );
    });
  });

  describe('processGatewayWebhook (fail-closed)', () => {
    it('rejects when no HMAC secret is configured, even with a signature', async () => {
      configValues = { ...gatewayConfig, PAYMOB_HMAC_SECRET: null };
      const payload = webhookPayload();
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow(UnauthorizedException);
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a missing signature', async () => {
      const payload = webhookPayload();
      await expect(service.processGatewayWebhook({}, payload, '')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a forged signature', async () => {
      const payload = webhookPayload();
      await expect(
        service.processGatewayWebhook({}, payload, 'deadbeef'.repeat(16)),
      ).rejects.toThrow(UnauthorizedException);
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a payload tampered after signing (amount changed)', async () => {
      const payload = webhookPayload();
      const signature = sign(payload.obj);
      payload.obj.amount_cents = 100;
      await expect(service.processGatewayWebhook({}, payload, signature)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a validly signed webhook whose amount does not match the intent', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(pendingIntent());
      const payload = webhookPayload({ amount_cents: 50000 });
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow('لا تطابق المستحق');
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a validly signed webhook in the wrong currency', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(pendingIntent());
      const payload = webhookPayload({ currency: 'USD' });
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow('لا تطابق المستحق');
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects a webhook for a gateway order we did not create for this intent', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(pendingIntent());
      const payload = webhookPayload({
        order: { id: 999999, merchant_order_id: mockIntentId },
      });
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow('لا يطابق عملية الدفع');
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects settling an intent that has no real gateway order', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(
        pendingIntent({ providerReference: null }),
      );
      const payload = webhookPayload();
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow('لا يطابق عملية الدفع');
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for an unknown intent', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(null);
      const payload = webhookPayload();
      await expect(
        service.processGatewayWebhook({}, payload, sign(payload.obj)),
      ).rejects.toThrow(NotFoundException);
    });

    it('marks the intent failed on a declined payment and settles nothing', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(pendingIntent());
      const payload = webhookPayload({ success: false, data: { message: 'Declined' } });
      const result = await service.processGatewayWebhook({}, payload, sign(payload.obj));
      expect(result.status).toBe('FAILED');
      expect(prisma.feePaymentIntents.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: FeePaymentIntentStatus.FAILED }),
        }),
      );
      expect(feesFinanceService.confirmAudiencePaymentIntent).not.toHaveBeenCalled();
    });

    it('confirms exactly once on a valid webhook and acknowledges replays as duplicates', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(pendingIntent());
      feesFinanceService.confirmAudiencePaymentIntent.mockResolvedValue({
        id: mockIntentId,
        status: FeePaymentIntentStatus.CONFIRMED,
        confirmedPaymentId: 'pay-456',
      });
      const payload = webhookPayload();
      const signature = sign(payload.obj);

      const first = await service.processGatewayWebhook({}, payload, signature);
      expect(first.status).toBe('CONFIRMED');
      expect(feesFinanceService.confirmAudiencePaymentIntent).toHaveBeenCalledTimes(1);
      expect(feesFinanceService.confirmAudiencePaymentIntent).toHaveBeenCalledWith(
        mockIntentId,
        mockSchoolId,
        mockStudentId,
        mockParentUserId,
        expect.objectContaining({ idempotencyKey: `wh_${mockIntentId}_987654` }),
      );

      // Replay: intent now confirmed -> duplicate ack, no second settlement.
      prisma.feePaymentIntents.findUnique.mockResolvedValue(
        pendingIntent({
          status: FeePaymentIntentStatus.CONFIRMED,
          confirmedPaymentId: 'pay-456',
        }),
      );
      const replay = await service.processGatewayWebhook({}, payload, signature);
      expect(replay.status).toBe('CONFIRMED');
      expect(replay.duplicate).toBe(true);
      expect(feesFinanceService.confirmAudiencePaymentIntent).toHaveBeenCalledTimes(1);
    });
  });
});
