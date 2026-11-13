'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import TeacherForm from './TeacherForm';
import { useTeacher } from '@/lib/api/hooks/use-teachers';

interface EditTeacherProps {
  basePath?: string;
}

export default function EditTeacher({ basePath }: EditTeacherProps) {
  const t = useTranslations('teachers');
  const params = useParams();
  const id = params.id as string;
  const { data: teacher, isLoading } = useTeacher(id);

  if (isLoading) {
    return <div className="p-6 text-sm text-text-secondary">Loading...</div>;
  }

  if (!teacher) {
    return <div className="p-6 text-sm text-error-dark">Teacher not found</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t('actions.edit')}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t('form.editDescription')}
        </p>
      </div>

      <TeacherForm mode="edit" initialData={teacher} basePath={basePath} />
    </div>
  );
}
