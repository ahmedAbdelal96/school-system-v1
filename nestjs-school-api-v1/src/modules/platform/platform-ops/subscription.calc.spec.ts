import { addDays, effectiveSubscription, limitExceededMessage } from './subscription.calc';

const now = new Date('2026-12-30T10:00:00Z');

describe('effectiveSubscription', () => {
  it('no subscription row keeps a legacy school working (flagged, not locked)', () => {
    const eff = effectiveSubscription(null, now);
    expect(eff.state).toBe('none');
    expect(eff.writesAllowed).toBe(true);
  });

  it('trial inside its window allows writes and warns in the last week', () => {
    const eff = effectiveSubscription(
      {
        status: 'Trial',
        trialEndsAt: addDays(now, 5),
        currentPeriodEnd: addDays(now, 5),
        graceDays: 14,
      },
      now,
    );
    expect(eff.state).toBe('trial');
    expect(eff.writesAllowed).toBe(true);
    expect(eff.warningAr).toContain('الفترة التجريبية تنتهي');
  });

  it('active far from the end has no warning', () => {
    const eff = effectiveSubscription(
      { status: 'Active', currentPeriodEnd: addDays(now, 90), graceDays: 14 },
      now,
    );
    expect(eff.state).toBe('active');
    expect(eff.warningAr).toBeNull();
    expect(eff.daysLeft).toBe(90);
  });

  it('grace period still allows writes with an exact-date warning', () => {
    const eff = effectiveSubscription(
      { status: 'Active', currentPeriodEnd: addDays(now, -3), graceDays: 14 },
      now,
    );
    expect(eff.state).toBe('grace');
    expect(eff.writesAllowed).toBe(true);
    expect(eff.warningAr).toContain('فترة سماح');
    expect(eff.warningAr).toContain('تصدير');
  });

  it('past grace pauses writes but promises read/export access', () => {
    const eff = effectiveSubscription(
      { status: 'Active', currentPeriodEnd: addDays(now, -30), graceDays: 14 },
      now,
    );
    expect(eff.state).toBe('expired');
    expect(eff.writesAllowed).toBe(false);
    expect(eff.warningAr).toContain('بياناتكم محفوظة');
  });

  it('cancelled pauses writes immediately with the same data promise', () => {
    const eff = effectiveSubscription(
      { status: 'Cancelled', currentPeriodEnd: addDays(now, 30), graceDays: 14 },
      now,
    );
    expect(eff.state).toBe('cancelled');
    expect(eff.writesAllowed).toBe(false);
  });

  it('trial uses trialEndsAt even when the period end is later', () => {
    const eff = effectiveSubscription(
      {
        status: 'Trial',
        trialEndsAt: addDays(now, -20),
        currentPeriodEnd: addDays(now, 30),
        graceDays: 14,
      },
      now,
    );
    expect(eff.state).toBe('expired');
  });
});

describe('limitExceededMessage', () => {
  it('unlimited plan never refuses', () => {
    expect(limitExceededMessage('students', 5000, 10, null, 'الأساسية')).toBeNull();
  });

  it('fitting exactly at the limit is allowed', () => {
    expect(limitExceededMessage('students', 90, 10, 100, 'الأساسية')).toBeNull();
  });

  it('exceeding refuses in Arabic with current/limit/adding numbers', () => {
    const msg = limitExceededMessage('students', 100, 1, 100, 'الأساسية');
    expect(msg).toContain('حد باقة «الأساسية»');
    expect(msg).toContain('100');
    expect(msg).toContain('لن يتم حذف أي بيانات');
  });

  it('bulk import that overshoots is refused as a whole', () => {
    expect(limitExceededMessage('users', 8, 5, 10, 'النمو')).toContain('المستخدمين');
  });
});
