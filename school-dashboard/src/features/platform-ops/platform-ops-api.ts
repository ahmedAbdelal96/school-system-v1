import httpClient from '@/lib/api/http-client';

export type EffectiveState =
  | 'none'
  | 'trial'
  | 'active'
  | 'grace'
  | 'expired'
  | 'cancelled';

export interface SubscriptionPlan {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string | null;
  maxStudents: number | null;
  maxUsers: number | null;
  maxMessagesMonthly: number | null;
  modules: string[];
  priceMonthly: number | null;
  priceYearly: number | null;
  currency: string;
  isActive: boolean;
  sortOrder: number;
  schoolsCount?: number;
}

export interface SchoolSubscriptionView {
  id: string;
  schoolId: string;
  status: string;
  effectiveState: EffectiveState;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  graceEnd: string | null;
  daysLeft: number | null;
  writesAllowed: boolean;
  warningAr: string | null;
  plan: SubscriptionPlan | null;
}

export interface PlatformOverview {
  generatedAt: string;
  cards: {
    schools: number;
    trial: number;
    active: number;
    grace: number;
    expired: number;
    withoutSubscription: number;
    students: number;
    users: number;
    messagesThisMonth: number;
    expiringWithin14Days: number;
  };
  schools: Array<{
    schoolId: string;
    name: string;
    status: string;
    countryCode: string | null;
    currency: string;
    subscription: SchoolSubscriptionView | null;
    effectiveState: EffectiveState;
    daysLeft: number | null;
    usage: { students: number; users: number; messagesThisMonth: number };
  }>;
}

export interface HealthCheck {
  key: string;
  labelAr: string;
  state: 'ok' | 'degraded' | 'down' | 'not_configured';
  detailAr: string;
  latencyMs?: number;
}

export interface Capability {
  key: string;
  labelAr: string;
  state: 'ready' | 'partial' | 'needs_activation';
  detailAr: string;
  missingEnvKeys: string[];
}

export interface MySubscription {
  effectiveState: EffectiveState;
  writesAllowed: boolean;
  warningAr: string | null;
  daysLeft: number | null;
  periodEnd: string | null;
  graceEnd: string | null;
  subscription: SchoolSubscriptionView | null;
  usage: { students: number; users: number; messagesThisMonth: number };
  limits: {
    maxStudents: number | null;
    maxUsers: number | null;
    maxMessagesMonthly: number | null;
    modules: string[];
  } | null;
}

const unwrap = <T,>(response: { data: T | { data: T } }): T => {
  const body = response.data as any;
  return (body && typeof body === 'object' && 'data' in body ? body.data : body) as T;
};

export const platformOpsApi = {
  overview: async () =>
    unwrap<PlatformOverview>(await httpClient.get('/platform/overview')),
  plans: async () =>
    unwrap<SubscriptionPlan[]>(await httpClient.get('/platform/plans')),
  seedSuggestedPlans: async () =>
    unwrap<{ created: string[]; plans: SubscriptionPlan[] }>(
      await httpClient.post('/platform/plans/seed-suggested', {}),
    ),
  updatePlan: async (id: string, payload: Partial<SubscriptionPlan>) =>
    unwrap<SubscriptionPlan>(await httpClient.patch(`/platform/plans/${id}`, payload)),
  assign: async (
    schoolId: string,
    payload: { planId: string; mode: 'trial' | 'active'; trialDays?: number; periodMonths?: number },
  ) =>
    unwrap<SchoolSubscriptionView>(
      await httpClient.post(`/platform/schools/${schoolId}/subscription`, payload),
    ),
  extendTrial: async (schoolId: string, days: number) =>
    unwrap<SchoolSubscriptionView>(
      await httpClient.post(`/platform/schools/${schoolId}/subscription/extend-trial`, { days }),
    ),
  activate: async (schoolId: string, periodMonths: number) =>
    unwrap<SchoolSubscriptionView>(
      await httpClient.post(`/platform/schools/${schoolId}/subscription/activate`, {
        periodMonths,
      }),
    ),
  cancel: async (schoolId: string) =>
    unwrap<SchoolSubscriptionView>(
      await httpClient.post(`/platform/schools/${schoolId}/subscription/cancel`, {}),
    ),
  health: async () =>
    unwrap<{ status: string; generatedAt: string; checks: HealthCheck[] }>(
      await httpClient.get('/platform/health'),
    ),
  capabilities: async () =>
    unwrap<{ generatedAt: string; noteAr: string; capabilities: Capability[] }>(
      await httpClient.get('/platform/capabilities'),
    ),
  mySubscription: async () =>
    unwrap<MySubscription>(await httpClient.get('/platform/my-subscription')),
};

export function platformOpsErrorMessage(error: unknown): string {
  const anyError = error as any;
  const message =
    anyError?.response?.data?.message ?? anyError?.message ?? 'حدث خطأ غير متوقع';
  return Array.isArray(message) ? message.join('، ') : String(message);
}
