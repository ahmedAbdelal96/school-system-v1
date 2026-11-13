'use client';

import { AnnouncementForm } from '@/features/announcements/components/AnnouncementForm/AnnouncementForm';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';

export default function CreateAnnouncementPage() {
  const t = useTranslations('announcements');
  const params = useParams();
  const locale = params.locale as string;

  return (
    <div className="container mx-auto py-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">
          {t('actions.create')}
        </h1>
        <p className="text-text-secondary mt-2">
          {t('description')}
        </p>
      </div>
      
      <AnnouncementForm locale={locale} />
    </div>
  );
}
