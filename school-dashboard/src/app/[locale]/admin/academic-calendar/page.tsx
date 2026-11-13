
"use client";

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation'; // Use useParams to get locale
import { CalendarSidebar } from '@/features/academic-calendar/components/CalendarSidebar';
import { CalendarView } from '@/features/academic-calendar/components/CalendarView';
import { EventModal } from '@/features/academic-calendar/components/EventModal';
import { useCalendarEvents, useCreateCalendarEvent, useUpdateCalendarEvent, useDeleteCalendarEvent } from '@/lib/api/hooks/use-academic-calendar';
import type { AcademicCalendarEvent, CreateCalendarEventDto } from '@/types/academic-calendar';
import { CalendarEventType } from '@/shared/constants/calendar-event-type.enum';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalendarDays, Plus } from 'lucide-react';
import { toast } from 'sonner';

export default function AcademicCalendarPage() {
  const t = useTranslations('calendar');
  const params = useParams();
  const locale = (params.locale as string) || 'en';
  const isAr = locale === 'ar';
  
  const [selectedTypes, setSelectedTypes] = useState<CalendarEventType[]>(Object.values(CalendarEventType));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null); // To store event data for editing
  const [selectedDateRange, setSelectedDateRange] = useState<{ start: string; end?: string } | null>(null);

  // Queries
  const { data: eventsResponse, isLoading: isEventsLoading } = useCalendarEvents();
  const calendarEvents: AcademicCalendarEvent[] = eventsResponse?.data?.data || [];

  // Mutations
  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const deleteMutation = useDeleteCalendarEvent();

  const handleTypeToggle = (type: CalendarEventType) => {
    setSelectedTypes((prev) => 
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleDateClick = (arg: any) => {
    setSelectedEvent(null);
    setSelectedDateRange({ start: arg.dateStr });
    setIsModalOpen(true);
  };

  const handleEventClick = (arg: any) => {
    // Map fullcalendar event to our form data structure
    const event = calendarEvents.find((eventItem: AcademicCalendarEvent) => eventItem.id === arg.event.id);
    if (event) {
      setSelectedEvent(event);
      setIsModalOpen(true);
    }
  };

  const rangesOverlap = (aStart: string, aEnd: string, bStart: string, bEnd: string): boolean => {
    return !(aEnd < bStart || bEnd < aStart);
  };

  const hasTypeOverlap = (
    payload: CreateCalendarEventDto,
    excludeId?: string,
  ): boolean => {
    if (payload.eventType === CalendarEventType.Holiday) {
      return false;
    }

    const payloadStart = payload.startDate;
    const payloadEnd = payload.endDate || payload.startDate;

    return calendarEvents.some((event) => {
      if (excludeId && event.id === excludeId) {
        return false;
      }

      if (event.eventType !== payload.eventType) {
        return false;
      }

      const eventStart = event.startDate?.slice(0, 10);
      const eventEnd = (event.endDate || event.startDate)?.slice(0, 10);
      if (!eventStart || !eventEnd) {
        return false;
      }

      return rangesOverlap(payloadStart, payloadEnd, eventStart, eventEnd);
    });
  };

  const handleSubmit = async (data: CreateCalendarEventDto) => {
    if (hasTypeOverlap(data, selectedEvent?.id)) {
      toast.error(t('validation.overlapSameType'));
      return;
    }

    if (selectedEvent) {
      await updateMutation.mutateAsync({ id: selectedEvent.id, data });
    } else {
      await createMutation.mutateAsync(data);
    }
    setIsModalOpen(false);
  };

  const handleDelete = async () => {
    if (selectedEvent && confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(selectedEvent.id);
      setIsModalOpen(false);
    }
  };

  // Filter events based on selected types
  const filteredEvents = calendarEvents
    .filter((event) => selectedTypes.includes(event.eventType))
    .map((event) => ({
      id: event.id,
      title: locale === 'ar' ? (event.titleAr || event.title) : event.title,
      start: event.startDate,
      end: event.endDate,
      backgroundColor: getEventColor(event.eventType),
      borderColor: getEventColor(event.eventType),
      extendedProps: { ...event }
    }));

  function getEventColor(type: CalendarEventType) {
    switch (type) {
      case CalendarEventType.Holiday: return '#ef4444'; // red-500
      case CalendarEventType.Exam: return '#f97316'; // orange-500
      case CalendarEventType.Activity: return '#22c55e'; // green-500
      case CalendarEventType.Event: return '#3b82f6'; // blue-500
      case CalendarEventType.Meeting: return '#a855f7'; // purple-500
      default: return '#3b82f6';
    }
  }

  if (isEventsLoading) {
    return <div className="flex justify-center items-center h-96"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="inline-flex items-center gap-2 text-2xl font-bold text-text-primary">
            <CalendarDays className="h-5 w-5 text-text-brand" />
            {isAr ? 'التقويم الأكاديمي' : 'Academic Calendar'}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {isAr ? 'خطّط الفعاليات والإجازات والاختبارات بشكل منظم.' : 'Plan events, holidays, and exams in one operational calendar.'}
          </p>
        </div>
        <Button onClick={() => { setSelectedEvent(null); setSelectedDateRange(null); setIsModalOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          {t('actions.addEvent')}
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
      <div className="flex-none lg:w-64 space-y-6">
         <CalendarSidebar selectedTypes={selectedTypes} onTypeToggle={handleTypeToggle} />
      </div>
      
      <div className="flex-1 min-w-0">
        <CalendarView 
          events={filteredEvents}
          onDateClick={handleDateClick}
          onEventClick={handleEventClick}
          locale={locale}
        />
      </div>
      </div>

      <EventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmit}
        initialData={selectedEvent}
        initialStartDate={selectedDateRange?.start}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onDelete={selectedEvent ? handleDelete : undefined}
      />
    </div>
  );
}
