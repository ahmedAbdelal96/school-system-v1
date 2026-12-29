'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useTeacherUngradedSubmissions, useGradeTeacherHomeworkSubmission } from '@/lib/api/hooks/use-homework';
import { GradingModal } from '@/features/homework/components/GradingModal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { HomeworkSubmissionEntity } from '@/types/homework';
import type { GradeFormData } from '@/features/homework/utils/validation';
import { Loader2, FileText, Calendar, User, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

export default function GradingDashboardPage() {
  const t = useTranslations('homework');
  const locale = useLocale();
  const dateLocale = locale === 'ar' ? ar : enUS;

  const [selectedSubmission, setSelectedSubmission] = useState<HomeworkSubmissionEntity | null>(null);
  const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);

  const { data: submissionsResponse, isLoading, isError } = useTeacherUngradedSubmissions();
  const submissionList = submissionsResponse?.data ?? [];
  const { mutate: gradeSubmission, isPending: isGrading } = useGradeTeacherHomeworkSubmission();

  const handleGradeClick = (submission: HomeworkSubmissionEntity) => {
    setSelectedSubmission(submission);
    setIsGradingModalOpen(true);
  };

  const handleGradeSubmit = (data: GradeFormData) => {
    if (!selectedSubmission) {
      return;
    }

    gradeSubmission(
      {
        submissionId: selectedSubmission.id,
        data,
      },
      {
        onSuccess: () => {
          setIsGradingModalOpen(false);
          setSelectedSubmission(null);
        },
      },
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="py-12 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="py-12 text-center text-sm text-error-700">
            {locale === 'ar'
              ? 'تعذر تحميل طابور التصحيح الخاص بك.'
              : 'Failed to load your grading queue.'}
          </CardContent>
        </Card>
      </div>
    );
  }

  const ungradedCount = submissionList.length;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">{t('titles.grading')}</h1>
        <p className="text-text-muted mt-1">
          {locale === 'ar'
            ? 'صحّح التسليمات غير المصححة ضمن نطاق حصصك المسندة.'
            : 'Grade pending submissions within your assigned scope.'}
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-text-muted">{t('stats.ungradedSubmissions')}</p>
              <p className="text-3xl font-bold text-warning-600">{ungradedCount}</p>
            </div>
            <FileText className="h-12 w-12 text-warning-600" />
          </div>
        </CardContent>
      </Card>

      {ungradedCount === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 text-text-muted mx-auto mb-4" />
            <p className="text-text-muted">{t('messages.noSubmissions')}</p>
            <p className="text-sm text-text-muted mt-2">
              {locale === 'ar'
                ? 'لا توجد تسليمات تحتاج إلى تصحيح الآن.'
                : 'There are no submissions waiting for grading right now.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {submissionList.map((submission) => (
            <Card key={submission.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div>
                      <h3 className="font-semibold text-lg text-text-primary">
                        {submission.homework?.title || 'Unknown Homework'}
                      </h3>
                      {submission.homework?.subject && (
                        <div className="flex items-center gap-2 mt-1 text-sm text-text-muted">
                          <BookOpen className="h-4 w-4" />
                          <span>
                            {locale === 'ar' && submission.homework.subject.nameAr
                              ? submission.homework.subject.nameAr
                              : submission.homework.subject.name}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-4 w-4 text-text-muted" />
                      <span className="text-text-muted">{t('fields.student')}:</span>
                      <span className="font-medium">
                        {locale === 'ar' ? submission.studentNameAr || submission.studentName || submission.student?.user?.fullName || '—' : submission.studentName || submission.studentNameAr || submission.student?.user?.fullName || '—'}
                        {submission.studentCode && <span className="block text-xs text-text-muted"><bdi>{submission.studentCode}</bdi></span>}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-text-muted" />
                      <span className="text-text-muted">{t('fields.submittedAt')}:</span>
                      <span className="font-medium">
                        {format(new Date(submission.submittedAt), 'PPP p', {
                          locale: dateLocale,
                        })}
                      </span>
                      {submission.isLate && (
                        <Badge variant="destructive" className="ml-2">
                          {t('status.late')}
                        </Badge>
                      )}
                    </div>

                    {submission.homework?.totalMarks !== undefined &&
                      submission.homework?.totalMarks !== null && (
                        <div className="text-sm text-text-muted">
                          {t('fields.totalMarks')}: {submission.homework.totalMarks}
                        </div>
                      )}
                  </div>

                  <Button onClick={() => handleGradeClick(submission)}>
                    <FileText className="h-4 w-4 mr-2" />
                    {t('actions.grade')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <GradingModal
        isOpen={isGradingModalOpen}
        onClose={() => {
          setIsGradingModalOpen(false);
          setSelectedSubmission(null);
        }}
        submission={selectedSubmission}
        maxMarks={selectedSubmission?.homework?.totalMarks || undefined}
        onSubmit={handleGradeSubmit}
        isLoading={isGrading}
      />
    </div>
  );
}
