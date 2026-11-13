import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditTeacherSubject from '@/features/teacher-subjects/components/EditTeacherSubject';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'teacherSubjects' });
  return {
    title: `${t('page.editTitle')} | School Dashboard`,
  };
}

export default async function EditTeacherSubjectPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'teacherSubjects' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.editTitle')} />
      <EditTeacherSubject basePath="/admin" />
    </div>
  );
}
