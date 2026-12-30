import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ControlRoom from '@/features/assessment/components/ControlRoom';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });
  return {
    title: `${t('control.title')} | School Dashboard`,
    description: t('control.description'),
  };
}

export default async function AssessmentControlRoomPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('control.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('control.description')}</p>
      <ControlRoom />
    </div>
  );
}
