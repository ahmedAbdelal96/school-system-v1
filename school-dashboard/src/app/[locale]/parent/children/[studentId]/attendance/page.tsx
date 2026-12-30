
"use client";

import React, { useState } from 'react';
import { useChildAttendance } from '@/lib/api/hooks/use-parents';
import { AttendanceStats } from '@/features/parent-dashboard/components/attendance/AttendanceStats';
import { AttendanceCalendar } from '@/features/parent-dashboard/components/attendance/AttendanceCalendar';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface PageProps {
  params: Promise<{
    locale: string;
    studentId: string;
  }>;
}

export default function AttendanceHistoryPage({ params }: PageProps) {
  const { studentId, locale } = React.use(params);
  const t = useTranslations('parents');
  const [month, setMonth] = useState<number>(new Date().getMonth());
  const [year, setYear] = useState<number>(new Date().getFullYear());

  // Fetch attendance for the selected range (implying backend filters by date range derived from month/year)
  // For now, assume the hook accepts dateFrom and dateTo
  const dateFrom = new Date(year, month, 1).toISOString();
  const dateTo = new Date(year, month + 1, 0).toISOString();

  const { data: attendance, isLoading, error } = useChildAttendance(studentId, { 
    dateFrom,
    dateTo,
    limit: 100,
  });

  if (isLoading) {
    return <AttendanceSkeleton />;
  }

  if (error) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-border-light bg-surface-elevated p-6 text-center shadow-theme-xs">
          <h2 className="text-lg font-semibold text-text-primary">{t('loadError')}</h2>
          <p className="mt-2 text-sm text-text-secondary">{t('loadError')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <h1 className="text-2xl font-bold text-text-primary">
          {t('attendanceHistory')}
        </h1>
        
        <div className="flex gap-2">
           <Select 
            value={month.toString()} 
            onValueChange={(v) => setMonth(parseInt(v))}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder={t('selectMonth')} />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={i.toString()}>
                  {new Date(0, i).toLocaleString(locale, { month: 'long' })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

           <Select 
            value={year.toString()} 
            onValueChange={(v) => setYear(parseInt(v))}
          >
            <SelectTrigger className="w-[100px]">
              <SelectValue placeholder={t('selectYear')} />
            </SelectTrigger>
            <SelectContent>
              {[year, year - 1].map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {attendance?.summary && <AttendanceStats summary={attendance.summary} />}
      
      {attendance?.records && <AttendanceCalendar records={attendance.records} />}
    </div>
  );
}

function AttendanceSkeleton() {
    return (
        <div className="p-6 space-y-6">
            <div className="flex justify-between">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-10 w-64" />
            </div>
            <div className="grid grid-cols-4 gap-4">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
            </div>
            <Skeleton className="h-96 w-full" />
        </div>
    )
}
