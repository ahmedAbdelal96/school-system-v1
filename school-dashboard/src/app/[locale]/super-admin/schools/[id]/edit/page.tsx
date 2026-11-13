'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useSchool } from '@/lib/api/hooks/use-schools';
import { SchoolForm } from '@/features/schools/components/SchoolForm/SchoolForm';

export default function EditSchoolPage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('schools');

  const { data: school, isLoading } = useSchool(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!school) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  return <SchoolForm initialData={school} locale={locale} />;
}
