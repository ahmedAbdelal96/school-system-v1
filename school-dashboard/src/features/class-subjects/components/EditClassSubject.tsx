'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import ClassSubjectForm from './ClassSubjectForm';
import { useClassSubject } from '@/lib/api/hooks/use-class-subjects';
import { Loader2, ChevronLeft } from 'lucide-react';
import Button from '@/components/ui/button/Button';

interface EditClassSubjectProps {
  basePath?: string;
}

export default function EditClassSubject({ basePath }: EditClassSubjectProps) {
  const t = useTranslations('classSubjects');
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { data: classSubject, isLoading } = useClassSubject(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!classSubject) {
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
             {classSubject.classes?.name} - {classSubject.subjects?.name}
          </p>
        </div>
      </div>

      <ClassSubjectForm isEdit initialData={classSubject} basePath={basePath} />
    </div>
  );
}
