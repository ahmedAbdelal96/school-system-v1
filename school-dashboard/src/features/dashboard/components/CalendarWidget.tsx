'use client';

import React from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import { useCalendarEvents } from '@/lib/api/hooks/use-dashboard';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarEventType } from '@/types/dashboard';
import { CalendarDays } from 'lucide-react';

export default function CalendarWidget() {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isRtl = locale === 'ar';
  const { data: eventsData, isLoading, isError, refetch } = useCalendarEvents();

  // Map backend events to FullCalendar format
  const events = eventsData?.data.map((event) => ({
    id: event.id,
    title: event.title,
    start: event.startDate,
    end: event.endDate,
    backgroundColor: event.color || getEventColor(event.eventType),
    borderColor: event.color || getEventColor(event.eventType),
    extendedProps: {
      description: event.description,
      type: event.eventType,
    },
  })) || [];

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-text-primary inline-flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-text-brand" />
          {t('calendar.title')}
        </h2>
      </div>
      
      <div className="calendar-wrapper">
        {isLoading ? (
          <div className="h-[500px] rounded-xl bg-surface-tertiary animate-pulse" />
        ) : isError ? (
          <div
            className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-error-200 bg-error-50/50 p-6 text-center dark:border-error-900/40 dark:bg-error-900/10"
            role="alert"
          >
            <p className="text-sm font-semibold text-error-700 dark:text-error-300">
              {t('executive.errors.calendarUnavailable')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-error-300 px-3 py-2 text-xs font-semibold text-error-700 transition-colors hover:bg-error-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error-500/40 dark:border-error-700 dark:text-error-300 dark:hover:bg-error-900/30"
            >
              {t('executive.errors.retry')}
            </button>
          </div>
        ) : (
         /* @ts-ignore - FullCalendar types sometimes conflict with React 18/19 */
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: isRtl ? 'next,prev today' : 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,listWeek',
          }}
          events={events}
          height="auto"
          contentHeight={500}
          direction={isRtl ? 'rtl' : 'ltr'}
          locale={locale}
          buttonText={{
            today: isRtl ? 'اليوم' : 'Today',
            month: isRtl ? 'شهر' : 'Month',
            week: isRtl ? 'أسبوع' : 'Week',
            list: isRtl ? 'قائمة' : 'List',
          }}
        />
        )}
      </div>
    </div>
  );
}

function getEventColor(type: CalendarEventType) {
  switch (type) {
    case CalendarEventType.Holiday:
      return '#EF4444'; // Red-500
    case CalendarEventType.Exam:
      return '#F59E0B'; // Amber-500
    case CalendarEventType.Activity:
      return '#10B981'; // Emerald-500
    case CalendarEventType.Meeting:
      return '#3B82F6'; // Blue-500
    default:
      return '#6B7280'; // Gray-500
  }
}
