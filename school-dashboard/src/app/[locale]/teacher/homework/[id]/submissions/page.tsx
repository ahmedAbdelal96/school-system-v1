'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import {
  useTeacherHomework,
  useTeacherHomeworkSubmissions,
  useGradeTeacherHomeworkSubmission,
} from '@/lib/api/hooks/use-homework';
import { SubmissionsList } from '@/features/homework/components/SubmissionsList';
import { GradingModal } from '@/features/homework/components/GradingModal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HomeworkSubmissionEntity } from '@/types/homework';
import type { GradeFormData } from '@/features/homework/utils/validation';
import { Loader2, ArrowLeft, FileText, Users, Award } from 'lucide-react';

export default function HomeworkSubmissionsPage() {
  const t = useTranslations('homework');
  const locale = useLocale();
  const router = useRouter();
  const params = useParams();
  const homeworkId = params.id as string;

  const [selectedSubmission, setSelectedSubmission] = useState<HomeworkSubmissionEntity | null>(null);
  const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);

  const {
    data: homeworkResponse,
    isLoading: homeworkLoading,
    isError: homeworkError,
  } = useTeacherHomework(homeworkId);
  const {
    data: submissionsResponse,
    isLoading: submissionsLoading,
    isError: submissionsError,
  } = useTeacherHomeworkSubmissions(homeworkId);

  const homework = homeworkResponse?.data;
  const submissions = submissionsResponse?.data?.data || [];
  const { mutate: gradeSubmission, isPending: isGrading } = useGradeTeacherHomeworkSubmission();

  const isLoading = homeworkLoading || submissionsLoading;

  const handleGradeClick = (submissionId: string) => {
    const submission = submissions.find((item) => item.id === submissionId);
    if (submission) {
      setSelectedSubmission(submission);
      setIsGradingModalOpen(true);
    }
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

  const handleBack = () => {
    router.push(`/${locale}/teacher/homework`);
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

  if (homeworkError || submissionsError || !homework) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="py-12 text-center text-sm text-error-700">
            {locale === 'ar'
              ? 'تعذر تحميل تسليمات الواجب أو التحقق من ملكيته.'
              : 'Failed to load homework submissions or verify ownership.'}
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalSubmissions = submissions.length;
  const gradedCount = submissions.filter((s) => s.gradedAt).length;
  const ungradedCount = totalSubmissions - gradedCount;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {locale === 'ar' ? 'رجوع' : 'Back'}
        </Button>
      </div>

      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          {locale === 'ar' && homework.titleAr ? homework.titleAr : homework.title}
        </h1>
        <p className="text-text-muted mt-1">{t('titles.submissions')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">{t('stats.totalSubmissions')}</p>
                <p className="text-2xl font-bold text-text-primary">{totalSubmissions}</p>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">{t('stats.gradedSubmissions')}</p>
                <p className="text-2xl font-bold text-success-600">{gradedCount}</p>
              </div>
              <Award className="h-8 w-8 text-success-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">{t('stats.ungradedSubmissions')}</p>
                <p className="text-2xl font-bold text-warning-600">{ungradedCount}</p>
              </div>
              <FileText className="h-8 w-8 text-warning-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('titles.submissions')}</CardTitle>
        </CardHeader>
        <CardContent>
          <SubmissionsList
            submissions={submissions}
            onGrade={handleGradeClick}
            totalMarks={homework.totalMarks || undefined}
          />
        </CardContent>
      </Card>

      <GradingModal
        isOpen={isGradingModalOpen}
        onClose={() => {
          setIsGradingModalOpen(false);
          setSelectedSubmission(null);
        }}
        submission={selectedSubmission}
        maxMarks={homework.totalMarks || undefined}
        onSubmit={handleGradeSubmit}
        isLoading={isGrading}
      />
    </div>
  );
}
