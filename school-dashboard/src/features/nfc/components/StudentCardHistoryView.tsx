'use client';

import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { useStudentCardHistory, useStudentCurrentCard } from '@/lib/api/hooks/use-nfc';
import { StudentCurrentCardCard } from './StudentCurrentCardCard';
import { NfcLifecycleTimeline } from './NfcLifecycleTimeline';

interface StudentCardHistoryViewProps {
  studentId: string;
}

export function StudentCardHistoryView({ studentId }: StudentCardHistoryViewProps) {
  const t = useTranslations('nfc');
  const { data: card, isLoading: cardLoading } = useStudentCurrentCard(studentId);
  const { data: history, isLoading } = useStudentCardHistory(studentId, { page: 1, limit: 10 });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('studentCard.historyTitle')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.students'), href: '/admin/students' },
          { label: t('studentCard.historyTitle') },
        ]}
      />

      <StudentCurrentCardCard studentId={studentId} card={card} loading={cardLoading} />

      <NfcLifecycleTimeline
        data={history}
        loading={isLoading}
        emptyTitle={t('studentCard.emptyHistory')}
        emptyDescription={t('studentCard.emptyHistory')}
      />
    </div>
  );
}

export default StudentCardHistoryView;
