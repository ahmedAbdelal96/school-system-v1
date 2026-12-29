/**
 * Submissions List Component
 * 
 * Displays all student submissions for a homework assignment in a table format.
 * Supports grading, filtering, and bulk operations.
 * 
 * @component
 */

'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { HomeworkSubmissionEntity } from '@/types/homework';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { Eye, CheckCircle, XCircle, Clock, Award } from 'lucide-react';

interface SubmissionsListProps {
  submissions: HomeworkSubmissionEntity[];
  onGrade: (submissionId: string) => void;
  onBulkGrade?: (submissionIds: string[]) => void;
  totalMarks?: number;
}

export function SubmissionsList({
  submissions,
  onGrade,
  onBulkGrade,
  totalMarks,
}: SubmissionsListProps) {
  const t = useTranslations('homework');
  const params = useParams();
  const locale = params.locale as string;
  const dateLocale = locale === 'ar' ? ar : enUS;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(submissions.map((s) => s.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter((sid) => sid !== id));
    }
  };

  const handleBulkGrade = () => {
    if (onBulkGrade && selectedIds.length > 0) {
      onBulkGrade(selectedIds);
    }
  };

  /**
   * Get status badge for submission
   */
  const getStatusBadge = (submission: HomeworkSubmissionEntity) => {
    if (submission.gradedAt) {
      return (
        <Badge variant="success" className="flex items-center gap-1">
          <Award className="h-3 w-3" />
          {t('status.graded')}
        </Badge>
      );
    }
    if (submission.submittedAt) {
      return (
        <Badge variant="warning" className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {t('status.submitted')}
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="flex items-center gap-1">
        <XCircle className="h-3 w-3" />
        {t('status.notSubmitted')}
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      {/* Bulk Actions */}
      {onBulkGrade && selectedIds.length > 0 && (
        <div className="flex items-center justify-between bg-primary-50 dark:bg-primary-900/20 p-3 rounded-lg">
          <span className="text-sm text-text-primary">
            {selectedIds.length} {t('titles.submissions')} selected
          </span>
          <Button onClick={handleBulkGrade} size="sm">
            {t('actions.bulkGrade')}
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {onBulkGrade && (
                <TableHead className="w-12">
                  <Checkbox
                    checked={selectedIds.length === submissions.length && submissions.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                </TableHead>
              )}
              <TableHead>{t('fields.student')}</TableHead>
              <TableHead>{t('fields.status')}</TableHead>
              <TableHead>{t('fields.submittedAt')}</TableHead>
              <TableHead>{t('fields.marksObtained')}</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={onBulkGrade ? 6 : 5}
                  className="text-center py-8 text-text-muted"
                >
                  {t('messages.noSubmissions')}
                </TableCell>
              </TableRow>
            ) : (
              submissions.map((submission) => (
                <TableRow key={submission.id}>
                  {onBulkGrade && (
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.includes(submission.id)}
                        onCheckedChange={(checked) =>
                          handleSelectOne(submission.id, checked as boolean)
                        }
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-medium">
                    <span>{locale === 'ar' ? submission.studentNameAr || submission.studentName || submission.student?.user?.fullName || '—' : submission.studentName || submission.studentNameAr || submission.student?.user?.fullName || '—'}</span>
                    {submission.studentCode && <span className="block text-xs text-text-muted"><bdi>{submission.studentCode}</bdi></span>}
                  </TableCell>
                  <TableCell>{getStatusBadge(submission)}</TableCell>
                  <TableCell>
                    {submission.submittedAt ? (
                      <div>
                        <div className="text-sm">
                          {format(new Date(submission.submittedAt), 'PPP', {
                            locale: dateLocale,
                          })}
                        </div>
                        <div className="text-xs text-text-muted">
                          {format(new Date(submission.submittedAt), 'p', {
                            locale: dateLocale,
                          })}
                        </div>
                        {submission.isLate && (
                          <Badge variant="destructive" className="mt-1 text-xs">
                            {t('status.late')}
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <span className="text-text-muted text-sm">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {submission.marksObtained !== null &&
                    submission.marksObtained !== undefined ? (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-primary">
                          {submission.marksObtained}
                        </span>
                        {totalMarks && (
                          <span className="text-text-muted text-sm">/ {totalMarks}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-text-muted text-sm">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onGrade(submission.id)}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      {submission.gradedAt ? 'View' : t('actions.grade')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
