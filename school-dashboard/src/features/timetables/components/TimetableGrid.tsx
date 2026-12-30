'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Badge from '@/components/ui/badge/Badge';
import { Clock, MapPin, User, BookOpen, Users } from 'lucide-react';
import type { TimetableEntity, DayOfWeek, DatedSubstitution } from '@/types/timetable';
import { formatDateLong } from '../utils/lesson-actions';
import { format } from 'date-fns';

interface TimetableGridProps {
  data: TimetableEntity[];
  type: 'class' | 'teacher';
  /** Upcoming dated cover per lesson id; shown as a badge, lesson stays. */
  substitutionsByLessonId?: Record<string, DatedSubstitution>;
  /** When set, lesson cells become buttons opening the lesson actions. */
  onLessonClick?: (lesson: TimetableEntity) => void;
}

const DAYS: DayOfWeek[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function TimetableGrid({ data, type, substitutionsByLessonId, onLessonClick }: TimetableGridProps) {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  // Group data by day
  const groupedData = data.reduce((acc, curr) => {
    const day = curr.dayOfWeek as DayOfWeek;
    if (!acc[day]) acc[day] = [];
    acc[day].push(curr);
    return acc;
  }, {} as Record<DayOfWeek, TimetableEntity[]>);

  // Sort by start time within each day
  Object.keys(groupedData).forEach((day) => {
    groupedData[day as DayOfWeek].sort((a, b) => a.startTime.localeCompare(b.startTime));
  });

  const formatTime = (timeStr: string) => {
    try {
      // If backend returns ISO string
      if (timeStr.includes('T')) {
        return format(new Date(timeStr), 'HH:mm');
      }
      // If backend returns HH:mm:ss or HH:mm
      return timeStr.substring(0, 5);
    } catch {
      return timeStr;
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7 gap-4">
      {DAYS.map((day) => (
        <div key={day} className="flex flex-col gap-4">
          <div className="bg-surface-secondary p-3 rounded-lg border border-border-light shadow-sm">
            <h3 className="font-bold text-center text-text-primary">
              {t(`grid.days.${day}`)}
            </h3>
          </div>

          <div className="flex flex-col gap-3 min-h-[200px]">
            {groupedData[day] && groupedData[day].length > 0 ? (
              groupedData[day].map((period) => (
                <Card
                  key={period.id}
                  role={onLessonClick ? 'button' : undefined}
                  tabIndex={onLessonClick ? 0 : undefined}
                  aria-label={onLessonClick ? `${period.subjectName || ''} ${formatTime(period.startTime)}` : undefined}
                  onClick={onLessonClick ? () => onLessonClick(period) : undefined}
                  onKeyDown={
                    onLessonClick
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onLessonClick(period);
                          }
                        }
                      : undefined
                  }
                  className={`border-l-4 border-l-primary hover:shadow-md transition-shadow ${onLessonClick ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40' : ''}`}
                >
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-xs font-semibold text-primary">
                        <Clock className="w-3 h-3" />
                        <span>{formatTime(period.startTime)}</span>
                        <span>-</span>
                        <span>{formatTime(period.endTime)}</span>
                      </div>
                      {period.periodNumber && (
                        <Badge variant="light" size="sm">
                          {t('grid.period')} {period.periodNumber}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-text-secondary" />
                        <span className="font-medium text-sm text-text-primary">
                          {isRTL ? period.subjectName : (period.subjectName || 'Subject')}
                        </span>
                      </div>

                      {type === 'class' ? (
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-text-muted" />
                          <span className="text-xs text-text-secondary">
                            {period.teacherName || t('grid.teacher')}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-text-muted" />
                          <span className="text-xs text-text-secondary">
                            {period.className || t('grid.class')}
                          </span>
                        </div>
                      )}

                      {period.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-text-muted" />
                          <span className="text-xs text-text-muted">
                            {period.location}
                          </span>
                        </div>
                      )}

                      {substitutionsByLessonId?.[period.id] && (
                        <div className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
                          {t('substitute.badge', {
                            teacher:
                              substitutionsByLessonId[period.id].substituteTeacherName || '—',
                            date: formatDateLong(
                              substitutionsByLessonId[period.id].date,
                              locale,
                            ),
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="flex-1 flex items-center justify-center p-4 border border-dashed border-border-light rounded-lg text-text-muted text-xs text-center italic">
                {t('grid.noData')}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
