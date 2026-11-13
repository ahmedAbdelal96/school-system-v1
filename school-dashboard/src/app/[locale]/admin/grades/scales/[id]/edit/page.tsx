import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditGradingScale from '@/features/grades/components/EditGradingScale';

type EditGradingScalePageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata({ params }: EditGradingScalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'grades' });

  return {
    title: `${t('scaleForm.titles.edit')} | School Dashboard`,
  };
}

export default function EditGradingScalePage() {
  return <EditGradingScale />;
}
