import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CreateGradingScale from '@/features/grades/components/CreateGradingScale';

type NewGradingScalePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: NewGradingScalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'grades' });

  return {
    title: `${t('scaleForm.titles.create')} | School Dashboard`,
  };
}

export default function NewGradingScalePage() {
  return <CreateGradingScale />;
}
