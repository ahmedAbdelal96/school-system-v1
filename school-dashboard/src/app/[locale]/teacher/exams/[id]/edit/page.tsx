'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTeacherExam } from '@/lib/api/hooks/use-exams';
import { ExamForm } from '@/features/exams/components/ExamForm';
import { Loader2 } from 'lucide-react';
import Alert from '@/components/ui/alert/Alert';

export default function TeacherEditExamPage() {
  const t = useTranslations('exams');
  const params = useParams();
  const id = params.id as string;

  const { data: examResponse, isLoading, error } = useTeacherExam(id);
  const exam = examResponse?.data;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !exam) {
    return (
        <Alert 
            variant="error" 
            title={t('errors.error')} 
            message={t('messages.error')} 
        />
    );
  }

  return (
    <div className="container mx-auto py-6 max-w-4xl">
      <h1 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white">
        {t('actions.edit')}
      </h1>
      <ExamForm 
        mode="edit" 
        initialData={exam} 
        redirectPath="/teacher/exams" 
        scope="teacher"
      />
    </div>
  );
}
