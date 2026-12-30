'use client';

/** Partner home: own offers/redemptions/settlements from /partners/me. */
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { CircleAlert, Gift, HandCoins, ReceiptText, TicketCheck } from 'lucide-react';
import httpClient from '@/lib/api/http-client';
import { platformOpsErrorMessage } from '../platform-ops-api';

const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';

interface PartnerDashboard {
  activeOffers: number;
  redemptionsToday: number;
  redemptionsLast30Days: number;
  pendingSettlementAmount: string;
  clearedSettlementAmount: string;
  activity: Array<{
    id: string;
    eventType: string;
    summaryAr: string | null;
    summary: string | null;
    createdAt: string;
  }>;
}

async function fetchPartnerDashboard(): Promise<PartnerDashboard> {
  const response = await httpClient.get('/partners/me/dashboard');
  const body = response.data as any;
  return (body?.data ?? body) as PartnerDashboard;
}

export default function PartnerHome() {
  const t = useTranslations('platformOps.partnerHome');
  const query = useQuery({
    queryKey: ['partner-home', 'dashboard'],
    queryFn: fetchPartnerDashboard,
  });

  if (query.isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-border-light bg-surface-secondary"
          />
        ))}
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className={`${cardClass} text-center`}>
        <CircleAlert className="mx-auto mb-2 h-8 w-8 text-amber-600" />
        <p className="font-medium text-text-primary">{t('error')}</p>
        <p className="mt-1 text-sm text-text-muted">
          {platformOpsErrorMessage(query.error)}
        </p>
      </div>
    );
  }

  const data = query.data;
  const cards = [
    { label: t('activeOffers'), value: data.activeOffers, icon: <Gift className="h-5 w-5" /> },
    {
      label: t('redemptionsToday'),
      value: data.redemptionsToday,
      icon: <TicketCheck className="h-5 w-5" />,
    },
    {
      label: t('redemptions30'),
      value: data.redemptionsLast30Days,
      icon: <TicketCheck className="h-5 w-5" />,
    },
    {
      label: t('pendingSettlement'),
      value: data.pendingSettlementAmount,
      icon: <HandCoins className="h-5 w-5" />,
    },
    {
      label: t('clearedSettlement'),
      value: data.clearedSettlementAmount,
      icon: <ReceiptText className="h-5 w-5" />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-text-primary">{t('title')}</h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className={cardClass}>
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
              {card.icon}
            </span>
            <p className="text-2xl font-extrabold text-text-primary">{card.value}</p>
            <p className="text-xs text-text-muted">{card.label}</p>
          </div>
        ))}
      </div>
      <section className={cardClass}>
        <h2 className="mb-3 font-bold text-text-primary">{t('recentActivity')}</h2>
        {data.activity.length === 0 ? (
          <p className="text-sm text-text-muted">{t('noActivity')}</p>
        ) : (
          <ul className="space-y-2">
            {data.activity.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border-light/60 pb-2 text-sm"
              >
                <span className="text-text-primary">
                  {item.summaryAr || item.summary || item.eventType}
                </span>
                <span className="text-text-muted" dir="ltr">
                  {item.createdAt?.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
