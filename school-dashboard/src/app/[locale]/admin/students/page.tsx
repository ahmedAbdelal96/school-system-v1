import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import StudentList from '@/features/students/components/StudentList';
import DataTransferBar from '@/features/data-transfer/DataTransferBar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('students');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default async function StudentListPage() {
  return (
    <div className='space-y-4'>
      <DataTransferBar importType='students' exportType='students' />
      <StudentList basePath="/admin" />
    </div>
  );
}
