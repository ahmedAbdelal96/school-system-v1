'use client';

import { AnnouncementForm } from '@/features/announcements/components/AnnouncementForm/AnnouncementForm';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useAnnouncement } from '@/lib/api/hooks/use-announcements';
import { Skeleton } from '@/components/ui/skeleton'; // Assuming skeleton exists or I'll use simple loading

export default function EditAnnouncementPage() {
  const t = useTranslations('announcements');
  const params = useParams();
  const locale = params.locale as string;
  const id = params.id as string;

  const { data: announcement, isLoading, isError } = useAnnouncement(id);

  if (isLoading) {
    return (
        <div className="container mx-auto py-6 max-w-4xl space-y-6">
             <div className="h-10 w-1/3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
             <div className="h-96 w-full bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
        </div>
    );
  }

  if (isError || !announcement) {
    return (
        <div className="container mx-auto py-6 text-center text-red-500">
            {t('errors.loadFailed')}
        </div>
    );
  }

  return (
    <div className="container mx-auto py-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">
          {t('actions.edit')}
        </h1>
      </div>
      
      <AnnouncementForm 
        locale={locale} 
        isEdit 
        initialData={announcement} 
      />
    </div>
  );
}
