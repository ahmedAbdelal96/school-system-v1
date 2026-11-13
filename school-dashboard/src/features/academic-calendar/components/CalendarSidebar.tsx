'use client';

import { Checkbox } from '@/components/form/Checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarEventType } from '@/shared/constants/calendar-event-type.enum';
import { useLocale } from 'next-intl';

interface CalendarSidebarProps {
  selectedTypes: CalendarEventType[];
  onTypeToggle: (type: CalendarEventType) => void;
}

const eventTypes: Array<{ type: CalendarEventType; color: string; label: string }> = [
  { type: CalendarEventType.Holiday, color: 'bg-red-500', label: 'Holiday' },
  { type: CalendarEventType.Exam, color: 'bg-orange-500', label: 'Exam' },
  { type: CalendarEventType.Activity, color: 'bg-green-500', label: 'Activity' },
  { type: CalendarEventType.Event, color: 'bg-blue-500', label: 'Event' },
  { type: CalendarEventType.Meeting, color: 'bg-purple-500', label: 'Meeting' },
];

export function CalendarSidebar({ selectedTypes, onTypeToggle }: CalendarSidebarProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const labels: Record<CalendarEventType, string> = {
    [CalendarEventType.Holiday]: isAr ? 'إجازة' : 'Holiday',
    [CalendarEventType.Exam]: isAr ? 'اختبار' : 'Exam',
    [CalendarEventType.Activity]: isAr ? 'نشاط' : 'Activity',
    [CalendarEventType.Event]: isAr ? 'فعالية' : 'Event',
    [CalendarEventType.Meeting]: isAr ? 'اجتماع' : 'Meeting',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-base'>{isAr ? 'تصفية النوع' : 'Filters'}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className='space-y-3'>
          {eventTypes.map(({ type, color, label }) => (
            <div key={type} className='flex items-center gap-2'>
              <Checkbox
                id={`type-${type}`}
                checked={selectedTypes.includes(type)}
                onChange={() => onTypeToggle(type)}
              />
              <div className={`h-3 w-3 rounded-full ${color}`} />
              <label
                htmlFor={`type-${type}`}
                className='cursor-pointer text-sm font-medium text-text-secondary'
              >
                {labels[type] || label}
              </label>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default CalendarSidebar;
