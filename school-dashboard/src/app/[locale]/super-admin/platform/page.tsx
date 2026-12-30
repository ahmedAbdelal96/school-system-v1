import { setRequestLocale } from 'next-intl/server';
import { getTranslations } from 'next-intl/server';
import PlatformOpsPage from '@/features/platform-ops/components/PlatformOpsPage';

type Props = { params: Promise<{ locale: string }> };

export default async function SuperAdminPlatformPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'platformOps' });
  return (
    <div className="space-y-6 p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold text-text-primary">{t('title')}</h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>
      <PlatformOpsPage />
    </div>
  );
}
