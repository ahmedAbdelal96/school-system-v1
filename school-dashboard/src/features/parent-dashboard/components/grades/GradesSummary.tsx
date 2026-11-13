
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { useTranslations } from 'next-intl';
import { ChildGradesSummary } from '@/types/parents';
import { Trophy, TrendingUp, Book } from 'lucide-react';

interface GradesSummaryProps {
  summary: ChildGradesSummary;
}

export function GradesSummary({ summary }: GradesSummaryProps) {
  const t = useTranslations('parents');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
      <Card className="bg-gradient-to-br from-primary-500 to-primary-600 text-white shadow-lg">
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-primary-100 font-medium">{t('overallAverage')}</p>
              <h3 className="text-3xl font-bold mt-1">{summary.averagePercentage.toFixed(1)}%</h3>
            </div>
            <div className="p-2 bg-white/20 rounded-lg">
              <Trophy className="h-6 w-6 text-white" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-primary-100">
             <TrendingUp className="h-4 w-4 mr-1" />
             <span>{t('topPercentile')}</span> {/* Mock data for now */}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-text-secondary font-medium">{t('totalSubjects')}</p>
              <h3 className="text-3xl font-bold text-text-primary mt-1">{summary.bySubject.length}</h3>
            </div>
            <div className="p-2 bg-surface-secondary rounded-lg">
              <Book className="h-6 w-6 text-primary" />
            </div>
          </div>
          <p className="mt-4 text-sm text-text-muted">
             {summary.totalGrades} {t('totalAssessments')}
          </p>
        </CardContent>
      </Card>
      
       <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-text-secondary font-medium">{t('gpa')}</p>
              <h3 className="text-3xl font-bold text-text-primary mt-1">{summary.gpa || '-'}</h3>
            </div>
             <div className="p-2 bg-surface-secondary rounded-lg">
              <span className="text-xl font-bold text-primary">A</span>
            </div>
          </div>
          <p className="mt-4 text-sm text-text-muted">
             {t('excellentPerformance')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
