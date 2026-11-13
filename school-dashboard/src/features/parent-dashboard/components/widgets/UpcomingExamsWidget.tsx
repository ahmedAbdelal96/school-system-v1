import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useUpcomingExamsByStudent } from '@/lib/api/hooks/use-exams';
import { useParentContext } from '../../context/ParentContext';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useLocale } from 'next-intl';
import { ExamEntity } from '@/types/exam';

export function UpcomingExamsWidget() {
  const { selectedChildId } = useParentContext();
  const { data: exams, isLoading } = useUpcomingExamsByStudent(selectedChildId || '');
  const t = useTranslations('parents');
  const locale = useLocale();
  const dateLocale = locale === 'ar' ? ar : enUS;

  if (!selectedChildId) return null;

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
             {[1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const upcomingExams: ExamEntity[] = (() => {
    if (Array.isArray(exams)) return exams as ExamEntity[];
    const payload = (exams as any)?.data;
    if (Array.isArray(payload)) return payload as ExamEntity[];
    if (Array.isArray(payload?.data)) return payload.data as ExamEntity[];
    return [];
  })();

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-blue-500" />
          {t('upcomingExams')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {upcomingExams.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-full p-6 text-text-muted">
            <Clock className="h-8 w-8 mb-2 opacity-50" />
            <p>{t('noUpcomingExams')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {upcomingExams.map((exam: ExamEntity) => (
              <div key={exam.id} className="flex items-start gap-3 p-3 rounded-lg border border-border-light bg-surface-tertiary">
                <div className="flex-col items-center justify-center bg-surface-primary rounded-md p-2 min-w-[3.5rem] text-center hidden sm:flex border border-border-light">
                  <span className="text-xs font-bold text-error-600 uppercase">
                    {format(new Date(exam.examDate), 'MMM', { locale: dateLocale })}
                  </span>
                  <span className="text-xl font-bold text-text-primary">
                     {format(new Date(exam.examDate), 'dd')}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-text-primary text-sm line-clamp-1">
                     {locale === 'ar' ? exam.nameAr || exam.name : exam.name}
                  </h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs px-1.5 py-0.5 rounded bg-surface-secondary text-text-secondary border border-border-light">
                      {exam.subjectName}
                    </span>
                    <span className="text-xs text-text-muted">
                       {exam.examType}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-text-muted mt-1">
                    <Clock className="h-3 w-3" />
                    <span>
                      {format(new Date(exam.startTime), 'p', { locale: dateLocale })} - 
                      {format(new Date(exam.endTime), 'p', { locale: dateLocale })}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
