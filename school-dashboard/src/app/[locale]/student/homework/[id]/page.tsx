/**
 * Student Homework Details & Submission Page
 * 
 * View homework details, submit work, and see grades/feedback.
 * 
 * @page
 */

'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import {
  useHomeworkDetails,
  useStudentSubmissions,
  useSubmitHomework,
} from '@/lib/api/hooks/use-homework';
import { SubmissionForm } from '@/features/homework/components/SubmissionForm';
import { HomeworkStatusBadge } from '@/features/homework/components/HomeworkStatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { SubmissionFormData } from '@/features/homework/utils/validation';
import { HomeworkStatus } from '@/types/homework';
import {
  Loader2,
  ArrowLeft,
  Calendar,
  BookOpen,
  Users,
  FileText,
  Download,
  Award,
  MessageSquare,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

export default function StudentHomeworkDetailsPage() {
  const t = useTranslations('homework');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const homeworkId = params.id as string;

  // Get current user's student ID (in real app, from auth context)
  const studentId = 'current-student-id'; // TODO: Get from auth context

  const dateLocale = locale === 'ar' ? ar : enUS;

  // Fetch data
  const { data: homework, isLoading: homeworkLoading } = useHomeworkDetails(homeworkId);
  const { data: submissions, isLoading: submissionsLoading } =
    useStudentSubmissions(studentId);
  const submissionList = submissions?.data || [];

  // Mutations
  const { mutate: submitHomework, isPending: isSubmitting } = useSubmitHomework();

  const isLoading = homeworkLoading || submissionsLoading;

  // Find this homework's submission
  const mySubmission = submissionList.find((s) => s.homeworkId === homeworkId);

  const handleSubmit = (data: SubmissionFormData) => {
    submitHomework(
      {
        homeworkId,
        data,
      },
      {
        onSuccess: () => {
          router.push(`/${locale}/student/homework`);
        },
      },
    );
  };

  const handleBack = () => {
    router.push(`/${locale}/student/homework`);
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <Card>
          <CardContent className="py-12 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!homework?.data) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-text-muted">Homework not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hw = homework.data;
  const dueDate = new Date(hw.dueDate);
  const now = new Date();
  const isOverdue = dueDate < now && !mySubmission;
  const isSubmitted = !!mySubmission;
  const isGraded = !!mySubmission?.gradedAt;

  // Calculate status
  let status: HomeworkStatus;
  if (isGraded) status = HomeworkStatus.GRADED;
  else if (isSubmitted) status = HomeworkStatus.COMPLETED;
  else if (isOverdue) status = HomeworkStatus.OVERDUE;
  else status = HomeworkStatus.UPCOMING;

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
      </div>

      {/* Homework Details */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="text-2xl">
                {locale === 'ar' && hw.titleAr ? hw.titleAr : hw.title}
              </CardTitle>
              <div className="flex items-center gap-2 mt-3">
                <HomeworkStatusBadge status={status} isLate={mySubmission?.isLate} />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Subject */}
            {hw.subject && (
              <div className="flex items-center gap-2 text-sm">
                <BookOpen className="h-4 w-4 text-text-muted" />
                <span className="text-text-muted">Subject:</span>
                <span className="font-medium">
                  {locale === 'ar' && hw.subject.nameAr
                    ? hw.subject.nameAr
                    : hw.subject.name}
                </span>
              </div>
            )}

            {/* Class */}
            {hw.class && (
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-text-muted" />
                <span className="text-text-muted">Class:</span>
                <span className="font-medium">
                  {locale === 'ar' && hw.class.nameAr ? hw.class.nameAr : hw.class.name}
                </span>
              </div>
            )}

            {/* Due Date */}
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-text-muted" />
              <span className="text-text-muted">Due:</span>
              <span className={`font-medium ${isOverdue ? 'text-error-600' : ''}`}>
                {format(dueDate, 'PPP p', { locale: dateLocale })}
              </span>
            </div>

            {/* Total Marks */}
            {hw.totalMarks && (
              <div className="flex items-center gap-2 text-sm">
                <FileText className="h-4 w-4 text-text-muted" />
                <span className="text-text-muted">Total Marks:</span>
                <span className="font-medium">{hw.totalMarks}</span>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="pt-4 border-t border-border">
            <h3 className="font-semibold text-text-primary mb-2">Instructions:</h3>
            <p className="text-text-secondary whitespace-pre-wrap">{hw.description}</p>
          </div>

          {/* Attachment */}
          {hw.attachmentUrl && (
            <div className="pt-4 border-t border-border">
              <Button
                variant="outline"
                onClick={() => window.open(hw.attachmentUrl!, '_blank')}
              >
                <Download className="h-4 w-4 mr-2" />
                {t('actions.downloadAttachment')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submission Status / Form */}
      {isSubmitted ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Your Submission
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Submission Info */}
            <div className="bg-surface-secondary p-4 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-text-muted" />
                <span className="text-text-muted">Submitted:</span>
                <span className="font-medium">
                  {format(new Date(mySubmission.submittedAt), 'PPP p', {
                    locale: dateLocale,
                  })}
                </span>
                {mySubmission.isLate && (
                  <Badge variant="destructive" className="ml-2">
                    {t('status.late')}
                  </Badge>
                )}
              </div>
            </div>

            {/* Submitted Content */}
            {mySubmission.submissionUrl && (
              <div>
                <p className="text-sm text-text-muted mb-2">File:</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(mySubmission.submissionUrl!, '_blank')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  View Submission
                </Button>
              </div>
            )}

            {mySubmission.submittedText && (
              <div>
                <p className="text-sm text-text-muted mb-2">Answer:</p>
                <div className="border border-border rounded-lg p-4 bg-surface">
                  <p className="text-sm text-text-secondary whitespace-pre-wrap">
                    {mySubmission.submittedText}
                  </p>
                </div>
              </div>
            )}

            {/* Grade & Feedback */}
            {isGraded && (
              <div className="pt-4 border-t border-border space-y-4">
                <div className="flex items-center gap-4">
                  <Award className="h-6 w-6 text-success-600" />
                  <div>
                    <p className="text-sm text-text-muted">Your Grade:</p>
                    <p className="text-2xl font-bold text-success-600">
                      {mySubmission.marksObtained}
                      {hw.totalMarks && (
                        <span className="text-lg text-text-muted"> / {hw.totalMarks}</span>
                      )}
                    </p>
                  </div>
                </div>

                {mySubmission.feedback && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="h-4 w-4 text-text-muted" />
                      <p className="text-sm font-medium text-text-primary">
                        Teacher Feedback:
                      </p>
                    </div>
                    <div className="bg-primary-50 dark:bg-primary-900/20 p-4 rounded-lg">
                      <p className="text-sm text-text-secondary">{mySubmission.feedback}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {isOverdue && (
            <Card className="border-error-200 bg-error-50 dark:bg-error-900/20">
              <CardContent className="py-4">
                <p className="text-error-700 dark:text-error-300 text-sm">
                  ⚠️ {t('messages.submissionDeadlinePassed')}
                </p>
              </CardContent>
            </Card>
          )}

          <SubmissionForm
            onSubmit={handleSubmit}
            isLoading={isSubmitting}
            disabled={isOverdue}
          />
        </>
      )}
    </div>
  );
}
