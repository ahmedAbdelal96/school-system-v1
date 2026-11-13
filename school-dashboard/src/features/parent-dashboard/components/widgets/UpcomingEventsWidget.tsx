import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useUpcomingEvents } from '@/lib/api/hooks/use-events';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { BellRing, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useLocale } from 'next-intl';

export function UpcomingEventsWidget() {
  const { data: events, isLoading } = useUpcomingEvents(3); // Limit to 3 events
  const t = useTranslations('parents');
  const locale = useLocale();
  const dateLocale = locale === 'ar' ? ar : enUS;

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
           <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
             {[1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full mb-4" />
            ))}
        </CardContent>
      </Card>
    );
  }

  const upcomingEvents = events || [];

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-warning-500" />
          {t('schooEvents')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {upcomingEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-6 text-text-muted">
             <p>{t('noUpcomingEvents')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {upcomingEvents.map((event) => (
              <div key={event.id} className="p-3 rounded-lg border-l-4 border-l-primary bg-surface-tertiary">
                <div className="flex justify-between items-start">
                   <h4 className="font-medium text-text-primary text-sm">
                      {locale === 'ar' ? event.titleAr || event.title : event.title}
                   </h4>
                   <span className="text-xs text-text-muted whitespace-nowrap">
                      {format(new Date(event.startTime), 'MMM dd', { locale: dateLocale })}
                   </span>
                </div>
                <p className="text-xs text-text-secondary mt-1 line-clamp-2">
                   {locale === 'ar' ? event.descriptionAr || event.description : event.description}
                </p>
                {event.venue && (
                   <div className="flex items-center gap-1 mt-2 text-xs text-text-muted">
                      <MapPin className="h-3 w-3" />
                      <span>{event.venue}</span>
                   </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
