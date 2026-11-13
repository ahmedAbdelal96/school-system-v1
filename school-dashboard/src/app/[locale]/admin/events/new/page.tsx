'use client';

import { useTranslations } from 'next-intl';
import { EventForm } from '@/features/events/components/EventForm/EventForm';
import { useLocale } from 'next-intl';

export default function CreateEventPage() {
  const t = useTranslations('events');
  const locale = useLocale();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-text-primary">{t('actions.create')}</h2>
        <p className="text-sm text-text-muted">
          {t('messages.createDescription')}
        </p>
      </div>

      <EventForm locale={locale} basePath="/admin" />
    </div>
  );
}
