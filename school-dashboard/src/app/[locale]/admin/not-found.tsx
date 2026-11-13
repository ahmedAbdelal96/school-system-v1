'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/button/Button';

export default function NotFound() {
  const router = useRouter();
  const t = useTranslations('common');

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4">
      <div className="text-center">
        {/* 404 Icon */}
        <div className="mb-8">
          <svg
            className="mx-auto h-32 w-32 text-gray-300 dark:text-gray-700"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>

        {/* Error Message */}
        <h1 className="mb-4 text-6xl font-bold text-gray-900 dark:text-white">
          404
        </h1>
        <h2 className="mb-4 text-2xl font-semibold text-gray-700 dark:text-gray-300">
          {t('notFound.title', { default: 'Page Not Found' })}
        </h2>
        <p className="mb-8 text-gray-500 dark:text-gray-400">
          {t('notFound.description', { 
            default: 'Sorry, the page you are looking for does not exist or is under development.' 
          })}
        </p>

        {/* Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={() => router.back()} variant="outline">
            {t('notFound.goBack', { default: 'Go Back' })}
          </Button>
          <Button onClick={() => router.push('/dashboard')}>
            {t('notFound.goHome', { default: 'Go to Dashboard' })}
          </Button>
        </div>

        {/* Additional Info */}
        <div className="mt-12 text-sm text-gray-400 dark:text-gray-600">
          <p>{t('notFound.help', { default: 'Need help? Contact support.' })}</p>
        </div>
      </div>
    </div>
  );
}
