'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import Button from '@/components/ui/button/Button';

export default function SchoolRegistrationForm() {
  const t = useTranslations('auth');

  return (
    <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-lg dark:bg-gray-800">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t('registerSchool')}
        </h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
           {t('registerSchoolDescription')}
        </p>
      </div>

      <div className="mt-8 space-y-4">
        <div className="p-4 bg-blue-50 text-blue-800 rounded-lg text-sm dark:bg-blue-900/20 dark:text-blue-300">
          <p>
            To register a new school, please contact the system administrator or use the Super Admin portal.
          </p>
        </div>
        
        <Link href="/signin" className="block w-full">
           <Button className="w-full">
             {t('backToHome')}
           </Button>
        </Link>
      </div>
    </div>
  );
}
