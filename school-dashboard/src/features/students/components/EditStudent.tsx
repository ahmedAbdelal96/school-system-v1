'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import StudentForm from './StudentForm';
import { useStudent } from '@/lib/api/hooks/use-students';

interface EditStudentProps {
  id: string;
  basePath?: string;
}

export default function EditStudent({ id, basePath = '' }: EditStudentProps) {
  const t = useTranslations('students');
  const { data: student, isLoading } = useStudent(id);

  if (isLoading) {
    return (
      <div className="p-8 text-center">
        <div className="w-8 h-8 mx-auto border-4 border-primary rounded-full border-t-transparent animate-spin"></div>
        <p className="mt-4 text-gray-500">Loading student data...</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="p-8 text-center text-red-500">
        Student not found
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t('actions.edit')}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Update student details.
        </p>
      </div>

      <StudentForm mode="edit" initialData={student} basePath={basePath} />
    </div>
  );
}
