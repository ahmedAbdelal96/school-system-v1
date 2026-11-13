'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTeacherExam } from '@/lib/api/hooks/use-exams';
import { ExamDetails } from '@/features/exams/components/ExamDetails';
import { Loader2 } from 'lucide-react';
import Alert from '@/components/ui/alert/Alert';

export default function TeacherExamDetailsPage() {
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
    <div className="container mx-auto py-6 max-w-5xl">
      <ExamDetails 
        exam={exam} 
        isAdmin={false}
        basePath="/teacher/exams" 
        allowEdit
        allowDelete={false}
        scope="teacher"
      />
    </div>
  );
}
