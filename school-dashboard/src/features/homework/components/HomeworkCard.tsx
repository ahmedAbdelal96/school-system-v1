/**
 * Homework Card Component
 * 
 * Displays a homework assignment in a card format with key information
 * and action buttons. Used in list views for teachers and students.
 * 
 * @component
 */

'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HomeworkStatusBadge } from './HomeworkStatusBadge';
import { HomeworkEntity, HomeworkStatus } from '@/types/homework';
import { Calendar, BookOpen, Users, FileText, Trash2, Edit, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

interface HomeworkCardProps {
  homework: HomeworkEntity;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onView?: (id: string) => void;
  showActions?: boolean;
  userRole?: 'teacher' | 'student' | 'admin';
}

/**
 * Calculate homework status based on due date and submission
 */
function calculateStatus(dueDate: string, hasSubmission?: boolean, isGraded?: boolean): HomeworkStatus {
  const now = new Date();
  const due = new Date(dueDate);

  if (isGraded) return HomeworkStatus.GRADED;
  if (hasSubmission) return HomeworkStatus.COMPLETED;
  if (due < now) return HomeworkStatus.OVERDUE;
  return HomeworkStatus.UPCOMING;
}

export function HomeworkCard({
  homework,
  onEdit,
  onDelete,
  onView,
  showActions = true,
  userRole = 'teacher',
}: HomeworkCardProps) {
  const t = useTranslations('homework');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const dateLocale = locale === 'ar' ? ar : enUS;
  const dueDate = format(new Date(homework.dueDate), 'PPP', { locale: dateLocale });
  
  // Calculate status (in real app, this would come from backend or submission data)
  const status = calculateStatus(homework.dueDate);

  const handleView = () => {
    if (onView) {
      onView(homework.id);
    } else {
      router.push(`/${locale}/${userRole}/homework/${homework.id}`);
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <CardTitle className="text-lg font-semibold text-text-primary line-clamp-2">
              {locale === 'ar' && homework.titleAr ? homework.titleAr : homework.title}
            </CardTitle>
            <div className="flex items-center gap-2 mt-2">
              <HomeworkStatusBadge status={status} />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Subject */}
        {homework.subject && (
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <BookOpen className="h-4 w-4" />
            <span>
              {locale === 'ar' && homework.subject.nameAr
                ? homework.subject.nameAr
                : homework.subject.name}
            </span>
          </div>
        )}

        {/* Class */}
        {homework.class && (
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <Users className="h-4 w-4" />
            <span>
              {locale === 'ar' && homework.class.nameAr
                ? homework.class.nameAr
                : homework.class.name}
            </span>
          </div>
        )}

        {/* Due Date */}
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Calendar className="h-4 w-4" />
          <span>{dueDate}</span>
        </div>

        {/* Total Marks */}
        {homework.totalMarks && (
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <FileText className="h-4 w-4" />
            <span>
              {homework.totalMarks} {t('fields.totalMarks')}
            </span>
          </div>
        )}

        {/* Description Preview */}
        <p className="text-sm text-text-secondary line-clamp-2 mt-2">
          {homework.description}
        </p>

        {/* Submission Count (for teachers) */}
        {userRole === 'teacher' && homework._count && (
          <div className="text-xs text-text-muted pt-2 border-t border-border">
            {homework._count.submissions} {t('titles.submissions')}
          </div>
        )}
      </CardContent>

      {showActions && (
        <CardFooter className="flex gap-2 border-t border-border pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handleView}
            className="flex-1"
          >
            <Eye className="h-4 w-4 mr-2" />
            {t('actions.viewDetails')}
          </Button>

          {userRole === 'teacher' && onEdit && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(homework.id)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          )}

          {userRole === 'teacher' && onDelete && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(homework.id)}
              className="text-error-600 hover:text-error-700 hover:bg-error-50"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
