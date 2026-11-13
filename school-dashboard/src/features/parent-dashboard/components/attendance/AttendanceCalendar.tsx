
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { useTranslations } from 'next-intl';
import { ChildAttendanceRecord } from '@/types/parents';
import { format, isSameDay } from 'date-fns';
import { Badge } from '@/components/ui/badge/Badge';

interface AttendanceCalendarProps {
  records: ChildAttendanceRecord[];
}

export function AttendanceCalendar({ records }: AttendanceCalendarProps) {
  const t = useTranslations('parents');
  const [date, setDate] = useState<Date | undefined>(new Date());

  // Function to get status for a specific date
  const getStatusForDate = (day: Date) => {
    return records.find(r => isSameDay(new Date(r.date), day));
  };

  const selectedRecord = date ? getStatusForDate(date) : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>{t('attendanceCalendar')}</CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center">
            <Calendar
                selected={date}
                onSelect={setDate}
                className="rounded-md border shadow"
            />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('dailyDetails')}</CardTitle>
        </CardHeader>
        <CardContent>
          {selectedRecord ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-text-secondary">{t('date')}</span>
                <span className="font-medium text-text-primary">
                    {format(new Date(selectedRecord.date), 'dd MMMM yyyy')}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-text-secondary">{t('status')}</span>
                <Badge variant={
                    selectedRecord.status === 'Present' ? 'success' :
                    selectedRecord.status === 'Absent' ? 'destructive' :
                    selectedRecord.status === 'Late' ? 'warning' : 'default'
                }>
                    {t(selectedRecord.status.toLowerCase())}
                </Badge>
              </div>
              {selectedRecord.checkIn && (
                 <div className="flex justify-between items-center">
                    <span className="text-text-secondary">{t('checkIn')}</span>
                    <span className="font-medium text-text-primary">{selectedRecord.checkIn}</span>
                  </div>
              )}
               {selectedRecord.checkOut && (
                 <div className="flex justify-between items-center">
                    <span className="text-text-secondary">{t('checkOut')}</span>
                    <span className="font-medium text-text-primary">{selectedRecord.checkOut}</span>
                  </div>
              )}
               {selectedRecord.remarks && (
                 <div className="pt-2 border-t border-border-light">
                    <p className="text-xs text-text-muted mb-1">{t('remarks')}</p>
                    <p className="text-sm text-text-primary">{selectedRecord.remarks}</p>
                  </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-text-muted">
              {t('selectDateDetails')}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

