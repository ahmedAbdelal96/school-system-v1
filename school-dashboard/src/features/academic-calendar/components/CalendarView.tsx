
import React from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import { CalendarEventType } from '@/shared/constants/calendar-event-type.enum';
import { useTranslations } from 'next-intl';

interface CalendarViewProps {
  events: any[]; // We will type this properly with event mapping
  onDateClick: (arg: any) => void;
  onEventClick: (arg: any) => void;
  locale: string;
}

export const CalendarView = ({ events, onDateClick, onEventClick, locale }: CalendarViewProps) => {
  const t = useTranslations('calendar');
  const isRtl = locale === 'ar';

  return (
    <div className="bg-surface-elevated p-4 rounded-2xl border border-border-light shadow-theme-xs h-[800px]">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
        initialView="dayGridMonth"
        headerToolbar={{
          left: isRtl ? 'next,prev today' : 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
        }}
        locale={locale}
        direction={isRtl ? 'rtl' : 'ltr'}
        events={events}
        dateClick={onDateClick}
        eventClick={onEventClick}
        height="100%"
        selectable={true}
        selectMirror={true}
        dayMaxEvents={true}
        weekends={true}
        buttonText={{
          today: t('actions.today'),
          month: t('views.month'),
          week: t('views.week'),
          day: t('views.day'),
          list: t('views.list')
        }}
        eventClassNames={() => ['rounded-md', 'border-0']}
      />
    </div>
  );
};
