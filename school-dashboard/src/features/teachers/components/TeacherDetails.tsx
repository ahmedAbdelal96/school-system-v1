'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useTeacher } from '@/lib/api/hooks/use-teachers';
import Button from '@/components/ui/button/Button';
import Badge from '@/components/ui/badge/Badge';
import { PencilIcon, ChevronLeftIcon } from '@/icons';

interface TeacherDetailsProps {
    basePath?: string;
}

export default function TeacherDetails({ basePath = '' }: TeacherDetailsProps) {
  const t = useTranslations('teachers');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const id = params.id as string;
  const { data: teacher, isLoading } = useTeacher(id);
  if (isLoading) return <div className="p-6 text-sm text-text-secondary">Loading...</div>;
  if (!teacher) return <div className="p-6 text-sm text-error-dark">Teacher not found</div>;

  return (
    <div className="space-y-6">
       {/* Header */}
       <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="sm" onClick={() => router.back()}>
                    <ChevronLeftIcon className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {teacher.users?.fullName}
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t('page.detailsTitle')}
                    </p>
                </div>
            </div>
            <Button onClick={() => router.push(`/${locale}${basePath}/teachers/${id}/edit`)} startIcon={<PencilIcon className="h-4 w-4" />}>
                {t('actions.edit')}
            </Button>
       </div>

       {/* Profile Card */}
       <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-col items-center md:flex-row md:items-start md:gap-8">
                {/* Avatar */}
                <div className="h-32 w-32 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    {teacher.users?.avatar ? (
                        <img src={teacher.users.avatar} alt={teacher.users.fullName} className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center text-4xl text-gray-400">
                            {teacher.users?.fullName?.charAt(0)}
                        </div>
                    )}
                </div>

                {/* Info */}
                <div className="mt-6 flex-1 space-y-6 md:mt-0">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('form.fullName')}</p>
                            <p className="mt-1 text-base font-medium text-gray-900 dark:text-white">{teacher.users?.fullName}</p>
                        </div>
                         <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('form.nameAr')}</p>
                            <p className="mt-1 text-base font-medium text-gray-900 dark:text-white">{teacher.users?.nameAr || '-'}</p>
                        </div>
                         <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('form.email')}</p>
                            <p className="mt-1 text-base font-medium text-gray-900 dark:text-white">{teacher.users?.email || '-'}</p>
                        </div>
                         <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('form.phone')}</p>
                            <p className="mt-1 text-base font-medium text-gray-900 dark:text-white">{teacher.users?.phone || '-'}</p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('table.status')}</p>
                            <div className="mt-2">
                                <Badge color={!teacher.isDeleted ? 'success' : 'error'}>
                                    {!teacher.isDeleted ? 'Active' : 'Inactive'}
                                </Badge>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
       </div>
       
       {/* Placeholder for future sections (Classes, Subjects) linked to this teacher */}
       <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
           <h3 className="mb-4 text-lg font-medium text-gray-900 dark:text-white">Professional Information</h3>
           <p className="text-gray-500">Classes and Subjects modules coming soon...</p>
       </div>
    </div>
  );
}
