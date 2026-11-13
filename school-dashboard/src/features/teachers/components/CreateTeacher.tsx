'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import TeacherForm from './TeacherForm';

interface CreateTeacherProps {
  basePath?: string;
}

export default function CreateTeacher({ basePath }: CreateTeacherProps) {
  const t = useTranslations('teachers');

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t('actions.addNew')}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t('form.createDescription')}
        </p>
      </div>

      <TeacherForm mode="create" basePath={basePath} />
    </div>
  );
}
