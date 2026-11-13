import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useChildGradesSummary } from '@/lib/api/hooks/use-parents';
import { useParentContext } from '../../context/ParentContext';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import Badge from '@/components/ui/badge/Badge';
import { FileText, AlertCircle } from 'lucide-react';

export function RecentGradesWidget() {
  const { selectedChildId } = useParentContext();
  const { data: summary, isLoading } = useChildGradesSummary(selectedChildId || '');
  const t = useTranslations('parents');
  const tCommon = useTranslations('common');

  if (!selectedChildId) return null;

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const recentGrades = summary?.recentGrades || [];

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          {t('recentGrades')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0">
        {recentGrades.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-6 text-text-muted">
            <AlertCircle className="h-8 w-8 mb-2 opacity-50" />
            <p>{t('noRecentGrades')}</p>
          </div>
        ) : (
          <div className="h-[300px] overflow-y-auto pr-2">
             <div className="divide-y divide-border-light">
              {recentGrades.map((grade) => (
                <div key={grade.id} className="p-4 hover:bg-surface-tertiary transition-colors">
                  <div className="flex justify-between items-start mb-1">
                    <div>
                      <h4 className="font-medium text-text-primary">
                         {grade.subjectName}
                      </h4>
                      <p className="text-xs text-text-secondary">
                        {grade.examName || grade.examType} • {grade.date}
                      </p>
                    </div>
                    <Badge 
                      variant="light"
                      color={
                        grade.percentage >= 90 ? 'success' :
                        grade.percentage >= 75 ? 'primary' :
                        grade.percentage >= 50 ? 'warning' : 'error'
                      }
                    >
                      {grade.score}/{grade.maxScore}
                    </Badge>
                  </div>
                  {grade.remarks && (
                    <p className="text-xs text-text-muted mt-2 italic">
                      &quot;{grade.remarks}&quot;
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
