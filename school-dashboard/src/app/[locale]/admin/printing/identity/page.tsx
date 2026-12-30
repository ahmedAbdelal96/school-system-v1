import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import IdentitySettingsPage from '@/features/printing/components/IdentitySettingsPage';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';
import { Link } from '@/i18n/navigation';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });
  return {
    title: `${t('identity.title')} | School Dashboard`,
    description: t('identity.description'),
  };
}

export default async function AdminPrintIdentityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('identity.title')} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-muted">{t('identity.description')}</p>
        <Link
          href="/admin/printing/tax-settings"
          className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-primary hover:bg-surface-tertiary"
        >
          {t('tax.openAction')}
        </Link>
      </div>
      <IdentitySettingsPage />
    </div>
  );
}
