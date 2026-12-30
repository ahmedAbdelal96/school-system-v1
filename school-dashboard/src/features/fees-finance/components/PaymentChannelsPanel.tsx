'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import { feesFinanceApi } from '@/lib/api/fees-finance';

const CHANNEL_LABELS: Record<string, string> = {
  card: 'بطاقة بنكية',
  fawry: 'فوري',
  wallet: 'محفظة / InstaPay',
  mada: 'مدى',
  applepay: 'Apple Pay',
  cashier: 'كاشير المدرسة',
};

const money = (value: number) =>
  value.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * دفع البلد ونظرة التحصيل في مكان واحد للإدارة: قنوات بلد المدرسة
 * بحالتها الصادقة (متاحة / غير مفعّلة مع المفاتيح الناقصة بالاسم)،
 * تفعيل/إيقاف بضغطة، ومدفوع اليوم والشهر بالقناة والمتأخرات.
 */
export function PaymentChannelsPanel() {
  const client = useQueryClient();
  const channelsKey = ['fees-finance', 'payment-channels'] as const;
  const channels = useQuery({
    queryKey: channelsKey,
    queryFn: () => feesFinanceApi.getPaymentChannels().then((r) => r.data),
  });
  const overview = useQuery({
    queryKey: ['fees-finance', 'collection-overview'],
    queryFn: () => feesFinanceApi.getCollectionOverview().then((r) => r.data),
  });

  const toggle = useMutation({
    mutationFn: (enabledChannels: string[]) =>
      feesFinanceApi.updatePaymentChannels(enabledChannels).then((r) => r.data),
    onSuccess: (data) => {
      client.setQueryData(channelsKey, data);
      toast.success('تم حفظ قنوات الدفع');
    },
    onError: () => toast.error('تعذّر حفظ قنوات الدفع'),
  });

  if (channels.isPending || overview.isPending) {
    return <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-surface-secondary" />;
  }
  if (channels.isError || overview.isError) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-sm">تعذّر تحميل قنوات الدفع ونظرة التحصيل.</p>
        <Button
          variant="outline"
          onClick={() => {
            void channels.refetch();
            void overview.refetch();
          }}
        >
          إعادة المحاولة
        </Button>
      </div>
    );
  }

  const currency = channels.data.currency ?? '';
  const enabledIds = channels.data.channels.filter((c) => c.enabled).map((c) => c.id);

  return (
    <section className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'تحصيل اليوم', value: `${money(overview.data.today.total)} ${currency}`, sub: `${overview.data.today.count} عملية` },
          { label: 'تحصيل الشهر', value: `${money(overview.data.month.total)} ${currency}`, sub: `${overview.data.month.count} عملية` },
          { label: 'متأخرات مستحقة', value: `${money(overview.data.overdue.total)} ${currency}`, sub: `${overview.data.overdue.invoices} فاتورة` },
          {
            label: 'روابط دفع هذا الشهر',
            value: `${overview.data.paymentLinksThisMonth.paid} مدفوعة`,
            sub: `${overview.data.paymentLinksThisMonth.created} أُنشئت · ${overview.data.paymentLinksThisMonth.open} بانتظار الدفع`,
          },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-border-light p-4">
            <p className="text-sm text-text-secondary">{card.label}</p>
            <p className="mt-1 text-xl font-bold text-text-primary">{card.value}</p>
            <p className="mt-1 text-xs text-text-secondary">{card.sub}</p>
          </div>
        ))}
      </div>

      {overview.data.month.byChannel.length ? (
        <div className="rounded-xl border border-border-light p-4">
          <h4 className="font-medium text-text-primary">تحصيل الشهر بالقناة</h4>
          <ul className="mt-2 divide-y divide-border-light text-sm">
            {overview.data.month.byChannel.map((row) => (
              <li key={`${row.channel}-${row.method}`} className="flex justify-between py-2">
                <span>{CHANNEL_LABELS[row.channel] ?? row.channel}</span>
                <span className="font-medium">
                  {money(row.total)} {currency} · {row.count} عملية
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <h3 className="text-base font-semibold text-text-primary">قنوات دفع ولي الأمر</h3>
        <p className="mt-1 text-sm text-text-secondary">
          قنوات بلد المدرسة كما هي فعلًا. القناة «غير مفعّلة» لا تظهر لولي الأمر كزر دفع
          حتى يكتمل ربط البوابة في إعدادات الخادم.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {channels.data.channels.map((channel) => (
            <div key={channel.id} className="rounded-xl border border-border-light p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-text-primary">{channel.labelAr}</span>
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                    channel.available
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-border-light bg-surface-secondary text-text-secondary'
                  }`}
                >
                  {channel.available ? 'متاحة لولي الأمر' : 'غير مفعّلة'}
                </span>
              </div>
              <p className="mt-1 text-sm text-text-secondary">{channel.hintAr}</p>
              {!channel.configured && channel.missingEnvKeys.length ? (
                <p className="mt-1 text-xs text-text-secondary">
                  ينقص ضبط: <span dir="ltr">{channel.missingEnvKeys.join(', ')}</span>
                </p>
              ) : null}
              <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-primary"
                  checked={channel.enabled}
                  disabled={toggle.isPending}
                  onChange={(e) =>
                    toggle.mutate(
                      e.target.checked
                        ? [...enabledIds, channel.id]
                        : enabledIds.filter((id) => id !== channel.id),
                    )
                  }
                />
                إظهارها لولي الأمر عند اكتمال الربط
              </label>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
