import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import PolicyEditor from '@/features/assessment/components/PolicyEditor';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });
  return {
    title: `${t('policy.title')} | School Dashboard`,
    description: t('policy.description'),
  };
}

export default async function AssessmentPolicyEditorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('policy.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('policy.description')}</p>
      <PolicyEditor />
    </div>
  );
}
