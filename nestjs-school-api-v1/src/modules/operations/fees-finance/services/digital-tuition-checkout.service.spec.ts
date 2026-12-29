import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DigitalTuitionCheckoutService } from './digital-tuition-checkout.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { FeesFinanceService } from '../fees-finance.service';
import { FeePaymentIntentStatus } from '@prisma/client';

describe('DigitalTuitionCheckoutService', () => {
  let service: DigitalTuitionCheckoutService;
  let prisma: any;
  let feesFinanceService: any;
  let configService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockParentUserId = '22222222-2222-2222-2222-222222222222';
  const mockStudentId = '33333333-3333-3333-3333-333333333333';
  const mockInvoiceId = '44444444-4444-4444-4444-444444444444';

  beforeEach(async () => {
    prisma = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
      feeInvoices: {
        findMany: jest.fn(),
      },
      feePaymentIntents: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      gatewayWebhookLogs: {
        create: jest.fn().mockResolvedValue({ id: 'wh-log-1' }),
      },
    };

    feesFinanceService = {
      assertParentChildLink: jest.fn().mockResolvedValue(true),
      createAudiencePaymentIntent: jest.fn(),
      confirmAudiencePaymentIntent: jest.fn(),
    };

    configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'PAYMOB_HMAC_SECRET') return 'test-secret';
        if (key === 'APP_URL') return 'http://localhost:3000';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DigitalTuitionCheckoutService,
        { provide: PrismaService, useValue: prisma },
        { provide: FeesFinanceService, useValue: feesFinanceService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<DigitalTuitionCheckoutService>(DigitalTuitionCheckoutService);
  });

  describe('createCheckoutSession', () => {
    it('throws BadRequestException if invoiceIds array is empty', async () => {
      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [],
          amount: 500,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if invoice is locked', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([
        {
          id: mockInvoiceId,
          invoiceNumber: 'INV-001',
          balanceAmount: '1000',
          status: 'Open',
          isLocked: true,
        },
      ]);

      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 500,
        }),
      ).rejects.toThrow('is locked');
    });

    it('throws BadRequestException if requested amount exceeds payable balance', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([
        {
          id: mockInvoiceId,
          invoiceNumber: 'INV-001',
          balanceAmount: '1000',
          status: 'Open',
          isLocked: false,
        },
      ]);

      await expect(
        service.createCheckoutSession(mockParentUserId, mockSchoolId, {
          studentId: mockStudentId,
          invoiceIds: [mockInvoiceId],
          amount: 1500,
        }),
      ).rejects.toThrow('exceeds total outstanding balance');
    });

    it('creates a valid payment intent and returns checkout session response', async () => {
      prisma.feeInvoices.findMany.mockResolvedValue([
        {
          id: mockInvoiceId,
          invoiceNumber: 'INV-001',
          balanceAmount: '1000',
          status: 'Open',
          isLocked: false,
        },
      ]);

      feesFinanceService.createAudiencePaymentIntent.mockResolvedValue({
        id: 'intent-123',
        status: FeePaymentIntentStatus.PENDING,
        expiresAt: new Date('2026-09-27T17:00:00Z'),
      });

      const result = await service.createCheckoutSession(mockParentUserId, mockSchoolId, {
        studentId: mockStudentId,
        invoiceIds: [mockInvoiceId],
        amount: 1000,
        currency: 'EGP',
      });

      expect(result.intentId).toBe('intent-123');
      expect(result.amount).toBe(1000);
      expect(result.currency).toBe('EGP');
      expect(result.status).toBe(FeePaymentIntentStatus.PENDING);
      expect(result.checkoutUrl).toContain('intentId=intent-123');
    });

    it('rejects a different currency before creating an intent', async () => {
      prisma.schoolSettings.findUnique.mockResolvedValue({ currency: 'AED' });
      prisma.feeInvoices.findMany.mockResolvedValue([{ id: mockInvoiceId, invoiceNumber: 'INV-1', balanceAmount: '1000', status: 'Open', isLocked: false }]);
      await expect(service.createCheckoutSession(mockParentUserId, mockSchoolId, {
        studentId: mockStudentId, invoiceIds: [mockInvoiceId], amount: 100, currency: 'EGP',
      })).rejects.toThrow("Currency must match the school's currency");
      expect(feesFinanceService.createAudiencePaymentIntent).not.toHaveBeenCalled();
    });
  });

  describe('processGatewayWebhook', () => {
    it('throws NotFoundException if intent does not exist', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue(null);

      await expect(
        service.processGatewayWebhook(
          {},
          { intentId: 'missing-intent', success: true },
          'sig',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('confirms intent and logs successful webhook', async () => {
      prisma.feePaymentIntents.findUnique.mockResolvedValue({
        id: 'intent-123',
        schoolId: mockSchoolId,
        studentId: mockStudentId,
        requestedByUserId: mockParentUserId,
        status: FeePaymentIntentStatus.PENDING,
      });

      // Stub HMAC verification
      jest.spyOn(service, 'verifyHmacSignature').mockReturnValue(true);

      feesFinanceService.confirmAudiencePaymentIntent.mockResolvedValue({
        id: 'intent-123',
        status: FeePaymentIntentStatus.CONFIRMED,
        confirmedPaymentId: 'pay-456',
      });

      const result = await service.processGatewayWebhook(
        { 'x-gateway-signature': 'valid-sig' },
        { intentId: 'intent-123', success: true },
        'valid-sig',
      );

      expect(result.received).toBe(true);
      expect(result.status).toBe('CONFIRMED');
      expect(prisma.gatewayWebhookLogs.create).toHaveBeenCalled();
      expect(feesFinanceService.confirmAudiencePaymentIntent).toHaveBeenCalled();
    });
  });
});
