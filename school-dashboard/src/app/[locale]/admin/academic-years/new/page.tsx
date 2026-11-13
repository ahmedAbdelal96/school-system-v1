import { useTranslations } from 'next-intl';
import PageHeader from '@/components/layout/PageHeader';
import AcademicYearForm from '@/features/academic-years/components/AcademicYearForm';

export default function NewAcademicYearPage() {
  const t = useTranslations('academicYears');

  return (
    <div className="space-y-6">
      <PageHeader title={t('new')} />
      <AcademicYearForm basePath="/admin" />
    </div>
  );
}
