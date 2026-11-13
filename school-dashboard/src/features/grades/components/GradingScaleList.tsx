'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useGradingScales } from '@/lib/api/hooks/use-grades';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { GradingScaleEntity } from '@/types/grades';

interface GradingScaleListProps {
  onCreateClick: () => void;
  onEditClick: (id: string) => void;
}

/**
 * GradingScaleList Component
 * Displays all grading scales for the school
 */
export function GradingScaleList({ onCreateClick, onEditClick }: GradingScaleListProps) {
  const t = useTranslations('grades');
  const { data: scales, isLoading } = useGradingScales();
  const scalesList: GradingScaleEntity[] = Array.isArray(scales)
    ? scales
  : Array.isArray((scales as any)?.data)
      ? (scales as any).data
      : Array.isArray((scales as any)?.data?.data)
        ? (scales as any).data.data
        : [];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-text-primary">{t('titles.settings')}</h2>
        <Button onClick={onCreateClick}>
          <Plus className="h-4 w-4 mr-2" />
          {t('actions.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {scalesList.map((scale: GradingScaleEntity) => (
          <Card key={scale.id} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => onEditClick(scale.id)}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <span>{scale.name}</span>
                {scale.isDefault && <Badge variant="success">{t('fields.defaultScale')}</Badge>}
              </CardTitle>
              {scale.nameAr && <p className="text-sm text-text-muted">{scale.nameAr}</p>}
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm text-text-secondary">{scale.description || '-'}</p>
                <p className="text-sm text-text-secondary">
                  {t('stats.totalGrades')}: <span className="font-semibold">{scale.gradesCount ?? scale.grades?.length ?? 0}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {scale.grades?.slice(0, 4).map((item) => (
                    <Badge key={item.id} variant="outline">
                      {item.gradeLabel || item.grade}
                    </Badge>
                  ))}
                  {Boolean(scale.grades && scale.grades.length > 4) && (
                    <Badge variant="secondary">+{(scale.grades?.length ?? 0) - 4}</Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {scalesList.length === 0 && (
        <div className="text-center py-12">
          <p className="text-text-muted">{t('messages.noScalesFound')}</p>
        </div>
      )}
    </div>
  );
}
