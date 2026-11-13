'use client';

import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { useStudentCurrentCard } from '@/lib/api/hooks/use-nfc';
import { StudentCurrentCardCard } from './StudentCurrentCardCard';

interface StudentCurrentCardViewProps {
  studentId: string;
}

export function StudentCurrentCardView({ studentId }: StudentCurrentCardViewProps) {
  const t = useTranslations('nfc');
  const { data: card, isLoading } = useStudentCurrentCard(studentId);

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('studentCard.title')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.students'), href: '/admin/students' },
          { label: t('studentCard.title') },
        ]}
      />

      <StudentCurrentCardCard studentId={studentId} card={card} loading={isLoading} />
    </div>
  );
}

export default StudentCurrentCardView;
