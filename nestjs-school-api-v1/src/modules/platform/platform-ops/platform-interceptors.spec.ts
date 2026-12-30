import { ForbiddenException } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { SensitiveAuditInterceptor } from './sensitive-audit.interceptor';
import { SubscriptionWriteGateInterceptor } from './subscription-write-gate.interceptor';

function context(request: Record<string, unknown>) {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as any;
}

describe('SubscriptionWriteGateInterceptor', () => {
  const expired = {
    writesAllowed: false,
    warningAr: 'انتهى اشتراك المدرسة. بياناتكم محفوظة ويمكنكم الاطلاع عليها وتصديرها.',
  };

  it('never blocks reads or exports after expiry', async () => {
    const subscriptions = { effectiveForSchool: jest.fn() };
    const interceptor = new SubscriptionWriteGateInterceptor(subscriptions as any);
    const next = { handle: jest.fn(() => of('ok')) };

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'GET',
            originalUrl: '/api/v1/students',
            effectiveSchoolId: 'school-1',
          }),
          next as any,
        ),
      ),
    ).resolves.toBe('ok');
    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'POST',
            originalUrl: '/api/v1/reports/students/export',
            effectiveSchoolId: 'school-1',
          }),
          next as any,
        ),
      ),
    ).resolves.toBe('ok');
    expect(subscriptions.effectiveForSchool).not.toHaveBeenCalled();
  });

  it('pauses a school write after expiry with an Arabic explanation', async () => {
    const subscriptions = {
      effectiveForSchool: jest.fn().mockResolvedValue(expired),
    };
    const interceptor = new SubscriptionWriteGateInterceptor(subscriptions as any);
    const next = { handle: jest.fn(() => of('created')) };

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'POST',
            originalUrl: '/api/v1/students',
            effectiveSchoolId: 'school-1',
          }),
          next as any,
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(next.handle).not.toHaveBeenCalled();
  });

  it('allows writes while the subscription allows them', async () => {
    const subscriptions = {
      effectiveForSchool: jest.fn().mockResolvedValue({ writesAllowed: true, warningAr: null }),
    };
    const interceptor = new SubscriptionWriteGateInterceptor(subscriptions as any);
    const next = { handle: jest.fn(() => of('created')) };

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'POST',
            originalUrl: '/api/v1/students',
            effectiveSchoolId: 'school-1',
          }),
          next as any,
        ),
      ),
    ).resolves.toBe('created');
  });
});

describe('SensitiveAuditInterceptor', () => {
  it('records who did what in which school after a sensitive write', async () => {
    const prisma = { auditLogs: { create: jest.fn().mockResolvedValue({}) } };
    const interceptor = new SensitiveAuditInterceptor(prisma as any);
    const next = { handle: jest.fn(() => of({ id: 'payment-1' })) };

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'POST',
            originalUrl: '/api/v1/fees-finance/payments',
            effectiveSchoolId: 'school-1',
            user: { sub: 'user-1', schoolId: 'school-1' },
            params: {},
            headers: { 'user-agent': 'jest' },
            ip: '127.0.0.1',
          }),
          next as any,
        ),
      ),
    ).resolves.toEqual({ id: 'payment-1' });

    expect(prisma.auditLogs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        schoolId: 'school-1',
        userId: 'user-1',
        action: 'FEE_PAYMENT_RECORDED',
        category: 'FINANCE',
        resourceId: 'payment-1',
      }),
    });
  });

  it('does not audit reads and does not fail a completed write if audit storage fails', async () => {
    const prisma = {
      auditLogs: { create: jest.fn().mockRejectedValue(new Error('db down')) },
    };
    const interceptor = new SensitiveAuditInterceptor(prisma as any);
    const next = { handle: jest.fn(() => of({ id: 'user-2' })) };

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'GET',
            originalUrl: '/api/v1/users',
            effectiveSchoolId: 'school-1',
            user: { sub: 'admin-1' },
            params: {},
            headers: {},
          }),
          next as any,
        ),
      ),
    ).resolves.toEqual({ id: 'user-2' });
    expect(prisma.auditLogs.create).not.toHaveBeenCalled();

    await expect(
      lastValueFrom(
        interceptor.intercept(
          context({
            method: 'POST',
            originalUrl: '/api/v1/users',
            effectiveSchoolId: 'school-1',
            user: { sub: 'admin-1' },
            params: {},
            headers: {},
          }),
          next as any,
        ),
      ),
    ).resolves.toEqual({ id: 'user-2' });
    expect(prisma.auditLogs.create).toHaveBeenCalledTimes(1);
  });
});
