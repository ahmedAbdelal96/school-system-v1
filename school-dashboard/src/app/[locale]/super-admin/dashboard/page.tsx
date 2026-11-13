import { setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { Building2, ShieldCheck, DollarSign, Activity } from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';

export const metadata: Metadata = {
  title: 'Platform Dashboard | Zayna Super Admin',
  description: 'Zayna platform management dashboard',
};

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function SuperAdminDashboard({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="space-y-6 p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold text-text-primary">👑 Platform Management Dashboard</h1>
        <p className="text-xs text-text-muted">
          Multi-tenant platform oversight, tenant provisioning, subscription telemetry, and system infrastructure
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Total School Tenants"
          value={0}
          icon={<Building2 className="h-4 w-4" />}
          iconBg="bg-brand-500/10"
          iconColor="text-brand-600 dark:text-brand-400"
          footer={<span>Multi-Tenant Instances</span>}
        />

        <KpiCard
          title="Active Subscriptions"
          value={0}
          icon={<ShieldCheck className="h-4 w-4" />}
          iconBg="bg-emerald-500/10"
          iconColor="text-emerald-600 dark:text-emerald-400"
          footer={<span>Active Licenses</span>}
        />

        <KpiCard
          title="Platform ARR Revenue"
          value="$0"
          icon={<DollarSign className="h-4 w-4" />}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-600 dark:text-amber-400"
          footer={<span>Monthly Recurring Run-rate</span>}
        />

        <KpiCard
          title="System Health & SLA"
          value="99.98%"
          delta={{
            value: 'All Systems Operational',
            isPositive: true,
            label: '',
          }}
          icon={<Activity className="h-4 w-4" />}
          iconBg="bg-blue-500/10"
          iconColor="text-blue-600 dark:text-blue-400"
          footer={<span>Zero Infrastructure Incidents</span>}
        />
      </div>
    </div>
  );
}
