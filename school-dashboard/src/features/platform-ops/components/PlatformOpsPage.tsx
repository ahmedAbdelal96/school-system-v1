'use client';

/**
 * Platform selling & operations for the owner: real overview cards,
 * schools with subscription state/usage and one-click trial/activate,
 * adjustable plan limits (prices only when the owner sets them), deep
 * health and honest capability status.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  Activity,
  Building2,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  GraduationCap,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import {
  platformOpsApi,
  platformOpsErrorMessage,
  type EffectiveState,
  type SubscriptionPlan,
} from '../platform-ops-api';

const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';

const STATE_STYLES: Record<EffectiveState, string> = {
  none: 'bg-surface-tertiary text-text-muted',
  trial: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  grace: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  expired: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  cancelled: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

function OverviewCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className={cardClass}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
          {icon}
        </span>
        <div>
          <p className="text-2xl font-extrabold text-text-primary">{value}</p>
          <p className="text-xs text-text-muted">{label}</p>
        </div>
      </div>
    </div>
  );
}

function PlanEditor({ plan }: { plan: SubscriptionPlan }) {
  const t = useTranslations('platformOps');
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({
    maxStudents: plan.maxStudents?.toString() ?? '',
    maxUsers: plan.maxUsers?.toString() ?? '',
    maxMessagesMonthly: plan.maxMessagesMonthly?.toString() ?? '',
    priceMonthly: plan.priceMonthly?.toString() ?? '',
    priceYearly: plan.priceYearly?.toString() ?? '',
  });
  const save = useMutation({
    mutationFn: () =>
      platformOpsApi.updatePlan(plan.id, {
        maxStudents: draft.maxStudents === '' ? null : Number(draft.maxStudents),
        maxUsers: draft.maxUsers === '' ? null : Number(draft.maxUsers),
        maxMessagesMonthly:
          draft.maxMessagesMonthly === '' ? null : Number(draft.maxMessagesMonthly),
        priceMonthly: draft.priceMonthly === '' ? null : Number(draft.priceMonthly),
        priceYearly: draft.priceYearly === '' ? null : Number(draft.priceYearly),
      }),
    onSuccess: () => {
      toast.success(t('plans.saved'));
      queryClient.invalidateQueries({ queryKey: ['platform-ops'] });
    },
    onError: (error) => toast.error(platformOpsErrorMessage(error)),
  });

  const field = (key: keyof typeof draft, label: string) => (
    <label className="block">
      <span className="form-label">{label}</span>
      <Input
        type="number"
        min={0}
        value={draft[key]}
        placeholder={t('schools.unlimited')}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
          setDraft((prev) => ({ ...prev, [key]: event.target.value }))
        }
      />
    </label>
  );

  return (
    <div className={cardClass}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-text-primary">{plan.nameAr}</h3>
        <span className="text-xs text-text-muted">
          {t('plans.schoolsCount', { count: plan.schoolsCount ?? 0 })}
          {' · '}
          {plan.priceMonthly === null
            ? t('plans.notPriced')
            : `${plan.priceMonthly} ${plan.currency}`}
        </span>
      </div>
      {plan.descriptionAr ? (
        <p className="mb-3 text-sm text-text-muted">{plan.descriptionAr}</p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {field('maxStudents', t('plans.students'))}
        {field('maxUsers', t('plans.users'))}
        {field('maxMessagesMonthly', t('plans.messages'))}
        {field('priceMonthly', t('plans.priceMonthly'))}
        {field('priceYearly', t('plans.priceYearly'))}
      </div>
      <Button
        className="mt-4 min-h-11"
        onClick={() => save.mutate()}
        disabled={save.isPending}
      >
        {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {t('plans.save')}
      </Button>
    </div>
  );
}

export default function PlatformOpsPage() {
  const t = useTranslations('platformOps');
  const queryClient = useQueryClient();
  const [selectedPlanBySchool, setSelectedPlanBySchool] = useState<Record<string, string>>({});

  const overviewQuery = useQuery({
    queryKey: ['platform-ops', 'overview'],
    queryFn: platformOpsApi.overview,
  });
  const plansQuery = useQuery({
    queryKey: ['platform-ops', 'plans'],
    queryFn: platformOpsApi.plans,
  });
  const healthQuery = useQuery({
    queryKey: ['platform-ops', 'health'],
    queryFn: platformOpsApi.health,
  });
  const capabilitiesQuery = useQuery({
    queryKey: ['platform-ops', 'capabilities'],
    queryFn: platformOpsApi.capabilities,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['platform-ops'] });
  const action = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      toast.success(t('done'));
      invalidate();
    },
    onError: (error) => toast.error(platformOpsErrorMessage(error)),
  });

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label={t('loading')}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-border-light bg-surface-secondary"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-border-light bg-surface-secondary" />
      </div>
    );
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <div className={`${cardClass} text-center`}>
        <CircleAlert className="mx-auto mb-2 h-8 w-8 text-rose-500" />
        <p className="mb-3 font-medium text-text-primary">{t('error')}</p>
        <p className="mb-4 text-sm text-text-muted">
          {platformOpsErrorMessage(overviewQuery.error)}
        </p>
        <Button className="min-h-11" onClick={() => overviewQuery.refetch()}>
          {t('retry')}
        </Button>
      </div>
    );
  }

  const { cards, schools } = overviewQuery.data;
  const plans = plansQuery.data ?? [];
  const planOptions = plans
    .filter((plan) => plan.isActive)
    .map((plan) => ({ value: plan.id, label: plan.nameAr }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <OverviewCard label={t('cards.schools')} value={cards.schools} icon={<Building2 className="h-5 w-5" />} />
        <OverviewCard label={t('cards.trial')} value={cards.trial} icon={<CalendarClock className="h-5 w-5" />} />
        <OverviewCard label={t('cards.active')} value={cards.active} icon={<ShieldCheck className="h-5 w-5" />} />
        <OverviewCard label={t('cards.grace')} value={cards.grace} icon={<CircleAlert className="h-5 w-5" />} />
        <OverviewCard label={t('cards.expired')} value={cards.expired} icon={<CircleAlert className="h-5 w-5" />} />
        <OverviewCard label={t('cards.withoutSubscription')} value={cards.withoutSubscription} icon={<Building2 className="h-5 w-5" />} />
        <OverviewCard label={t('cards.students')} value={cards.students} icon={<GraduationCap className="h-5 w-5" />} />
        <OverviewCard label={t('cards.users')} value={cards.users} icon={<Users className="h-5 w-5" />} />
        <OverviewCard label={t('cards.messages')} value={cards.messagesThisMonth} icon={<MessageSquare className="h-5 w-5" />} />
        <OverviewCard label={t('cards.expiring')} value={cards.expiringWithin14Days} icon={<CalendarClock className="h-5 w-5" />} />
      </div>

      <section className={cardClass}>
        <h2 className="mb-4 text-lg font-bold text-text-primary">{t('schools.title')}</h2>
        {schools.length === 0 ? (
          <p className="text-sm text-text-muted">{t('schools.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border-light text-start text-text-muted">
                  <th className="py-2 pe-3 text-start font-medium">{t('schools.school')}</th>
                  <th className="py-2 pe-3 text-start font-medium">{t('schools.state')}</th>
                  <th className="py-2 pe-3 text-start font-medium">{t('schools.plan')}</th>
                  <th className="py-2 pe-3 text-start font-medium">{t('schools.ends')}</th>
                  <th className="py-2 pe-3 text-start font-medium">{t('schools.usage')}</th>
                  <th className="py-2 text-start font-medium">{t('schools.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {schools.map((school) => {
                  const selectedPlan =
                    selectedPlanBySchool[school.schoolId] ??
                    school.subscription?.plan?.id ??
                    planOptions[0]?.value ??
                    '';
                  return (
                    <tr key={school.schoolId} className="border-b border-border-light/60 align-top">
                      <td className="py-3 pe-3 font-medium text-text-primary">{school.name}</td>
                      <td className="py-3 pe-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATE_STYLES[school.effectiveState]}`}
                        >
                          {t(`states.${school.effectiveState}`)}
                        </span>
                      </td>
                      <td className="py-3 pe-3 text-text-muted">
                        {school.subscription?.plan?.nameAr ?? t('schools.noPlan')}
                      </td>
                      <td className="py-3 pe-3 text-text-muted" dir="ltr">
                        {school.subscription?.currentPeriodEnd?.slice(0, 10) ?? '—'}
                        {school.daysLeft !== null ? ` (${school.daysLeft})` : ''}
                      </td>
                      <td className="py-3 pe-3 text-text-muted" dir="ltr">
                        {school.usage.students} / {school.usage.users} /{' '}
                        {school.usage.messagesThisMonth}
                      </td>
                      <td className="py-3">
                        <div className="flex min-w-[300px] flex-wrap items-center gap-2">
                          <div className="w-40">
                            <SearchableCombobox
                              value={selectedPlan}
                              options={planOptions}
                              placeholder={t('schools.choosePlan')}
                              searchPlaceholder={t('search')}
                              emptyText={t('noResults')}
                              onChange={(value) =>
                                setSelectedPlanBySchool((prev) => ({
                                  ...prev,
                                  [school.schoolId]: value,
                                }))
                              }
                            />
                          </div>
                          <Button
                            className="min-h-11"
                            disabled={!selectedPlan || action.isPending}
                            onClick={() =>
                              action.mutate(() =>
                                platformOpsApi.assign(school.schoolId, {
                                  planId: selectedPlan,
                                  mode: 'trial',
                                  trialDays: 30,
                                }),
                              )
                            }
                          >
                            {t('schools.startTrial')}
                          </Button>
                          {school.subscription ? (
                            <>
                              <Button
                                className="min-h-11"
                                disabled={action.isPending}
                                onClick={() =>
                                  action.mutate(() =>
                                    platformOpsApi.activate(school.schoolId, 12),
                                  )
                                }
                              >
                                {t('schools.activateYear')}
                              </Button>
                              <Button
                                className="min-h-11"
                                disabled={action.isPending}
                                onClick={() =>
                                  action.mutate(() =>
                                    platformOpsApi.extendTrial(school.schoolId, 14),
                                  )
                                }
                              >
                                {t('schools.extendTrial')}
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-text-primary">{t('plans.title')}</h2>
            <p className="text-sm text-text-muted">{t('plans.subtitle')}</p>
          </div>
          <Button
            className="min-h-11"
            disabled={action.isPending}
            onClick={() => action.mutate(() => platformOpsApi.seedSuggestedPlans())}
          >
            {t('plans.seedSuggested')}
          </Button>
        </div>
        {plans.length === 0 ? (
          <div className={cardClass}>
            <p className="text-sm text-text-muted">{t('plans.empty')}</p>
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {plans.map((plan) => (
              <PlanEditor key={plan.id} plan={plan} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <div className={cardClass}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-text-primary">
            <Activity className="h-5 w-5" /> {t('health.title')}
          </h2>
          <ul className="space-y-3">
            {(healthQuery.data?.checks ?? []).map((check) => (
              <li key={check.key} className="flex items-start gap-3">
                {check.state === 'ok' ? (
                  <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="font-medium text-text-primary">
                    {check.labelAr}
                    <span className="ms-2 text-xs text-text-muted">
                      {check.state === 'ok'
                        ? t('health.ok')
                        : check.state === 'degraded'
                          ? t('health.degraded')
                          : check.state === 'down'
                            ? t('health.down')
                            : t('health.notConfigured')}
                      {check.latencyMs !== undefined ? ` · ${check.latencyMs}ms` : ''}
                    </span>
                  </p>
                  <p className="text-sm text-text-muted">{check.detailAr}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={cardClass}>
          <h2 className="mb-1 text-lg font-bold text-text-primary">
            {t('health.capabilitiesTitle')}
          </h2>
          <p className="mb-4 text-sm text-text-muted">{capabilitiesQuery.data?.noteAr}</p>
          <ul className="space-y-3">
            {(capabilitiesQuery.data?.capabilities ?? []).map((capability) => (
              <li key={capability.key} className="flex items-start gap-3">
                {capability.state === 'ready' ? (
                  <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="font-medium text-text-primary">
                    {capability.labelAr}
                    <span className="ms-2 text-xs text-text-muted">
                      {capability.state === 'ready'
                        ? t('health.ready')
                        : capability.state === 'partial'
                          ? t('health.partial')
                          : t('health.needsActivation')}
                    </span>
                  </p>
                  <p className="text-sm text-text-muted">{capability.detailAr}</p>
                  {capability.missingEnvKeys.length ? (
                    <p className="text-xs text-text-muted" dir="ltr">
                      {t('health.missingKeys', {
                        keys: capability.missingEnvKeys.join(', '),
                      })}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
