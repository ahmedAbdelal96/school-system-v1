'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import GradeLevelForm from './GradeLevelForm';
import { ChevronLeft } from 'lucide-react';
import Button from '@/components/ui/button/Button';

interface CreateGradeLevelProps {
  basePath?: string;
}

export default function CreateGradeLevel({ basePath = '' }: CreateGradeLevelProps) {
  const t = useTranslations('gradeLevels');
  const router = useRouter();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {t('page.createTitle')}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
             {/* Optional description if needed */}
          </p>
        </div>
      </div>

      <GradeLevelForm basePath={basePath} />
    </div>
  );
}
