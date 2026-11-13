import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DashboardClient } from '@/features/dashboard/components/DashboardClient';

type Props = {
  params: Promise<{ locale: string }>;
};

// SEO Metadata
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'dashboard' });
  
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

// Dashboard Home Page (SSR)
export default async function DashboardPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'dashboard' });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-title-lg font-semibold text-text-primary">
          {t('page.heading')}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {t('page.subheading')}
        </p>
      </div>

      {/* Client Component for interactivity */}
      <DashboardClient />
    </div>
  );
}
