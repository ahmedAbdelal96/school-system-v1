'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useExam } from '@/lib/api/hooks/use-exams';
import { ExamDetails } from '@/features/exams/components/ExamDetails';
import { Loader2 } from 'lucide-react';

export default function ExamDetailsPage() {
  const t = useTranslations('exams');
  const params = useParams();
  const id = params.id as string;

  const { data: exam, isLoading, error } = useExam(id);
  const examEntity = exam?.data;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !examEntity) {
    return (
      <div className="text-center p-12">
        <p className="text-destructive font-medium">{t('messages.error')}</p> {/* Better error message? */}
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 max-w-5xl">
      <ExamDetails exam={examEntity} isAdmin={true} />
    </div>
  );
}
