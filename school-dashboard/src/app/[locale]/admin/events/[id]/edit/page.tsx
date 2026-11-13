'use client';

import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { EventForm } from '@/features/events/components/EventForm/EventForm';
import { useEvent } from '@/lib/api/hooks/use-events';
import { useLocale } from 'next-intl';
import { Loader2 } from 'lucide-react';

export default function EditEventPage() {
  const t = useTranslations('events');
  const locale = useLocale();
  const params = useParams();
  const id = params.id as string;

  const { data: event, isLoading } = useEvent(id);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-10">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!event) {
      return <div>Event not found</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('actions.edit')}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t('messages.editDescription')}
        </p>
      </div>

      <EventForm initialData={event} isEdit locale={locale} basePath="/admin" />
    </div>
  );
}
