/**
 * Pure subscription state math — no I/O, fully unit-tested.
 *
 * Honest expiry contract:
 * - trial / active: everything works.
 * - grace (period ended, within graceDays): everything still works, the
 *   school sees a clear warning with the exact end date.
 * - expired (past grace) or cancelled: reads and exports keep working —
 *   the school's data is never locked away — but new writes pause with a
 *   clear Arabic message until the platform reactivates the school.
 * - none (no subscription row): legacy/pilot schools keep working and are
 *   flagged in the platform overview as "بدون اشتراك" instead of being
 *   surprised by a lockout.
 */

export type EffectiveSubscriptionState =
  | 'none'
  | 'trial'
  | 'active'
  | 'grace'
  | 'expired'
  | 'cancelled';

export interface SubscriptionDates {
  status: 'Trial' | 'Active' | 'Cancelled';
  trialEndsAt?: Date | null;
  currentPeriodEnd: Date;
  graceDays: number;
}

export interface EffectiveSubscription {
  state: EffectiveSubscriptionState;
  /** End of the paid/trial period (null when there is no subscription). */
  periodEnd: Date | null;
  /** Last moment writes still work (periodEnd + grace). */
  graceEnd: Date | null;
  daysLeft: number | null;
  writesAllowed: boolean;
  warningAr: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function fmt(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function effectiveSubscription(
  sub: SubscriptionDates | null | undefined,
  now: Date = new Date(),
): EffectiveSubscription {
  if (!sub) {
    return {
      state: 'none',
      periodEnd: null,
      graceEnd: null,
      daysLeft: null,
      writesAllowed: true,
      warningAr: null,
    };
  }

  const periodEnd =
    sub.status === 'Trial' && sub.trialEndsAt ? sub.trialEndsAt : sub.currentPeriodEnd;
  const graceEnd = addDays(periodEnd, Math.max(0, sub.graceDays));
  const daysLeft = Math.ceil((periodEnd.getTime() - now.getTime()) / DAY_MS);

  if (sub.status === 'Cancelled') {
    return {
      state: 'cancelled',
      periodEnd,
      graceEnd,
      daysLeft,
      writesAllowed: false,
      warningAr:
        'اشتراك المدرسة ملغي. بياناتكم محفوظة ويمكنكم الاطلاع عليها وتصديرها، وتوقفت الإضافة والتعديل حتى إعادة التفعيل من إدارة المنصة.',
    };
  }

  if (now.getTime() <= periodEnd.getTime()) {
    const state = sub.status === 'Trial' ? 'trial' : 'active';
    return {
      state,
      periodEnd,
      graceEnd,
      daysLeft,
      writesAllowed: true,
      warningAr:
        daysLeft <= 7
          ? state === 'trial'
            ? `الفترة التجريبية تنتهي في ${fmt(periodEnd)} (متبقي ${daysLeft} يوم). تواصلوا مع إدارة المنصة للتفعيل حتى لا يتوقف العمل.`
            : `الاشتراك ينتهي في ${fmt(periodEnd)} (متبقي ${daysLeft} يوم). تواصلوا مع إدارة المنصة للتجديد.`
          : null,
    };
  }

  if (now.getTime() <= graceEnd.getTime()) {
    const graceLeft = Math.ceil((graceEnd.getTime() - now.getTime()) / DAY_MS);
    return {
      state: 'grace',
      periodEnd,
      graceEnd,
      daysLeft,
      writesAllowed: true,
      warningAr: `انتهى الاشتراك في ${fmt(periodEnd)} وأنتم الآن في فترة سماح تنتهي في ${fmt(graceEnd)} (متبقي ${graceLeft} يوم). بعدها ستتوقف الإضافة والتعديل وتبقى البيانات متاحة للاطلاع والتصدير. تواصلوا مع إدارة المنصة للتجديد.`,
    };
  }

  return {
    state: 'expired',
    periodEnd,
    graceEnd,
    daysLeft,
    writesAllowed: false,
    warningAr: `انتهى الاشتراك وفترة السماح في ${fmt(graceEnd)}. بياناتكم محفوظة ويمكنكم الاطلاع عليها وتصديرها، وتوقفت الإضافة والتعديل حتى التجديد من إدارة المنصة.`,
  };
}

export type LimitKind = 'students' | 'users' | 'messages';

export const LIMIT_LABEL_AR: Record<LimitKind, string> = {
  students: 'الطلاب',
  users: 'المستخدمين',
  messages: 'الرسائل الخارجية هذا الشهر',
};

/**
 * Returns an Arabic refusal message when adding `adding` would exceed the
 * plan limit, or null when it fits (including unlimited plans).
 */
export function limitExceededMessage(
  kind: LimitKind,
  current: number,
  adding: number,
  limit: number | null | undefined,
  planNameAr: string,
): string | null {
  if (limit === null || limit === undefined) return null;
  if (current + adding <= limit) return null;
  return `وصلتم إلى حد باقة «${planNameAr}» في ${LIMIT_LABEL_AR[kind]} (${limit}). الحالي ${current}، والمطلوب إضافة ${adding}. للزيادة تواصلوا مع إدارة المنصة لترقية الباقة — لن يتم حذف أي بيانات.`;
}
