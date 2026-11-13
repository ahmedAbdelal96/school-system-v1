'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useClass } from '@/lib/api/hooks/use-classes';
import { ClassForm } from '@/features/classes/components/ClassForm';
import { Loader2 } from 'lucide-react';

/**
 * Edit Class Page
 * Client component to fetch and edit class data
 */
export default function EditClassPage() {
  const t = useTranslations('classes');
  const params = useParams();
  const classId = params.id as string;

  const { data: classData, isLoading, error } = useClass(classId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !classData) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-error-600">{t('messages.updateError')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {t('form.editTitle')}
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          {t('form.editDescription')}
        </p>
      </div>

      {/* Class Form */}
      <ClassForm mode="edit" initialData={classData} basePath="/admin" />
    </div>
  );
}
