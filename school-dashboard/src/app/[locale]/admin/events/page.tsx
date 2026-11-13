'use client';

import { useLocale } from 'next-intl';
import { EventList } from '@/features/events/components/EventList/EventList';

export default function EventsPage() {
  const locale = useLocale();

  return <EventList locale={locale} basePath="/admin" />;
}
