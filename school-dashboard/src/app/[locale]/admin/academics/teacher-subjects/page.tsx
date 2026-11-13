import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TeacherSubjectList from '@/features/teacher-subjects/components/TeacherSubjectList';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'teacherSubjects' });
  return {
    title: `${t('page.title')} | School Dashboard`,
    description: t('page.description'),
  };
}

export default async function TeacherSubjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'teacherSubjects' });
  
  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.title')} />
      <TeacherSubjectList />
    </div>
  );
}
