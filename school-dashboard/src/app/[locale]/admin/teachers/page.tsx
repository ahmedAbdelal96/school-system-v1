import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TeacherList from '@/features/teachers/components/TeacherList';
import DataTransferBar from '@/features/data-transfer/DataTransferBar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teachers');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default function TeacherListPage() {
  return (
    <div className='space-y-4'>
      <DataTransferBar importType='teachers' exportType='teachers' />
      <TeacherList basePath="/admin" />
    </div>
  );
}
