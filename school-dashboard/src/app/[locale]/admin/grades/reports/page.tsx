'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useGradeStatistics, useClassAggregation } from '@/lib/api/hooks/use-grades';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, TrendingUp, TrendingDown, Users, Award } from 'lucide-react';
import Select from '@/components/form/Select';
import DataTransferBar from '@/features/data-transfer/DataTransferBar';

/**
 * Grade Reports Page (Admin)
 * Comprehensive grade analytics and statistics
 */
export default function GradeReportsPage() {
  const t = useTranslations('grades');
  const params = useParams();
  const locale = params.locale as string;

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  // Fetch data
  const { data: classes, isLoading: classesLoading } = useClassList();
  const { data: subjects, isLoading: subjectsLoading } = useSubjectList();
  
  const { data: statistics, isLoading: statsLoading } = useGradeStatistics({
    classId: selectedClassId || undefined,
    subjectId: selectedSubjectId || undefined,
  });

  const { data: classAggregation } = useClassAggregation(
    selectedClassId,
    selectedSubjectId,
  );

  const isLoading = classesLoading || subjectsLoading || statsLoading;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-text-primary">
          {t('titles.reports')}
        </h1>
        <DataTransferBar exportType="grades" exportParams={{ classId: selectedClassId || undefined }} />
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>{t('titles.filters')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.class')}
              </label>
              <Select
                options={
                  classes?.data?.map((cls: any) => ({
                    value: cls.id,
                    label: locale === 'ar' ? cls.nameAr || cls.name : cls.name,
                  })) || []
                }
                value={selectedClassId}
                onChange={setSelectedClassId}
                placeholder={t('placeholders.selectClass')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.subject')}
              </label>
              <Select
                options={
                  subjects?.data?.map((subject: any) => ({
                    value: subject.id,
                    label: locale === 'ar' ? subject.nameAr || subject.name : subject.name,
                  })) || []
                }
                value={selectedSubjectId}
                onChange={setSelectedSubjectId}
                placeholder={t('placeholders.selectSubject')}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : statistics ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-text-muted">{t('stats.totalGrades')}</p>
                    <p className="text-2xl font-bold text-text-primary">
                      {statistics.totalGrades}
                    </p>
                  </div>
                  <Users className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-text-muted">{t('stats.averageScore')}</p>
                    <p className="text-2xl font-bold text-text-primary">
                      {statistics.averageScore?.toFixed(2)}%
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-success-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-text-muted">{t('stats.averageGPA')}</p>
                    <p className="text-2xl font-bold text-text-primary">
                      {statistics.averageGPA?.toFixed(2)}
                    </p>
                  </div>
                  <Award className="h-8 w-8 text-warning-600" />
                </div>
              </CardContent>
            </Card>

            {classAggregation?.data && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-text-muted">{t('stats.classAverage')}</p>
                      <p className="text-2xl font-bold text-text-primary">
                        {classAggregation.data.classAverage?.toFixed(2)}%
                      </p>
                    </div>
                    <TrendingDown className="h-8 w-8 text-error-600" />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Grade Distribution */}
          {statistics.gradeDistribution && (
            <Card>
              <CardHeader>
                <CardTitle>{t('titles.gradeDistribution')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {Object.entries(statistics.gradeDistribution).map(
                    ([label, count]: [string, any]) => (
                      <div
                        key={label}
                        className="p-4 bg-surface-secondary rounded-lg text-center"
                      >
                        <p className="text-2xl font-bold text-text-primary">{count}</p>
                        <p className="text-sm text-text-muted">{label}</p>
                      </div>
                    ),
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Class Performance Details */}
          {classAggregation?.data && (
            <Card>
              <CardHeader>
                <CardTitle>{t('titles.classPerformance')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-surface-secondary rounded-lg">
                    <p className="text-sm text-text-muted">{t('stats.totalStudents')}</p>
                    <p className="text-xl font-bold text-text-primary">
                      {classAggregation.data.totalStudents}
                    </p>
                  </div>
                  <div className="p-4 bg-success-100 rounded-lg">
                    <p className="text-sm text-success-800">{t('stats.highPerformers')}</p>
                    <p className="text-xl font-bold text-success-600">
                      {classAggregation.data.highPerformers}
                    </p>
                  </div>
                  <div className="p-4 bg-error-100 rounded-lg">
                    <p className="text-sm text-error-800">{t('stats.lowPerformers')}</p>
                    <p className="text-xl font-bold text-error-600">
                      {classAggregation.data.lowPerformers}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <div className="text-center py-12">
          <p className="text-text-muted">{t('messages.selectFiltersToViewReports')}</p>
        </div>
      )}
    </div>
  );
}
