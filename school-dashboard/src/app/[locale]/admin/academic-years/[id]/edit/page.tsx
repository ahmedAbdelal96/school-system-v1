'use client';

import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/layout/PageHeader';
import AcademicYearForm from '@/features/academic-years/components/AcademicYearForm';
import { useAcademicYear } from '@/lib/api/hooks/use-academic-years';
import { LoadingSpinner } from '@/components/common/LoadingStates';

export default function EditAcademicYearPage() {
  const t = useTranslations('academicYears');
  const params = useParams();
  const id = params.id as string;

  const { data: academicYear, isLoading } = useAcademicYear(id);

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('edit')} />
      <AcademicYearForm initialData={academicYear} isEdit basePath="/admin" />
    </div>
  );
}
