'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import SubjectForm from './SubjectForm';
import { useSubject } from '@/lib/api/hooks/use-subjects';
import { Loader2, ChevronLeft } from 'lucide-react';
import Button from '@/components/ui/button/Button';

interface EditSubjectProps {
  basePath?: string;
}

export default function EditSubject({ basePath = '' }: EditSubjectProps) {
  const t = useTranslations('subjects');
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { data: subject, isLoading } = useSubject(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="text-center py-12">
        <p className="text-error-600">{t('messages.updateError')}</p>
        <Button 
          variant="outline" 
          onClick={() => router.back()}
          className="mt-4"
        >
          {t('actions.cancel')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {t('page.editTitle')}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {subject.name}
          </p>
        </div>
      </div>

      <SubjectForm isEdit initialData={subject} basePath={basePath} />
    </div>
  );
}
