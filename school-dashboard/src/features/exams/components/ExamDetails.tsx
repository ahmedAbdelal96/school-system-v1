'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ExamEntity, ExamType } from '@/types/exam';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Pencil, Trash2, Calendar, Clock, MapPin, BarChart2 } from 'lucide-react';
import { EXAM_TYPE_COLORS } from '../constants';
import { useDeleteExam, useExamStatistics, useTeacherExamStatistics } from '@/lib/api/hooks/use-exams';
import { formatExamDateTime } from '../utils/helpers';
import { ExamStats } from './ExamStats';

interface ExamDetailsProps {
  exam: ExamEntity;
  isAdmin?: boolean;
  basePath?: string;
  allowEdit?: boolean;
  allowDelete?: boolean;
  scope?: 'admin' | 'teacher';
}

export function ExamDetails({
  exam,
  isAdmin = false,
  basePath = '/admin/exams',
  allowEdit,
  allowDelete,
  scope = 'admin',
}: ExamDetailsProps) {
  const t = useTranslations('exams');
  const router = useRouter();
  const deleteMutation = useDeleteExam();
  const { data: teacherStatsData } = useTeacherExamStatistics(exam.id);
  const { data: adminStatsData } = useExamStatistics(exam.id);
  const stats = (scope === 'teacher' ? teacherStatsData : adminStatsData)?.data;

  const getBadgeColor = (type: ExamType): "primary" | "success" | "error" | "warning" | "info" | "light" | "dark" => {
    switch (type) {
        case ExamType.MID_TERM: return 'warning';
        case ExamType.FINAL: return 'error';
        case ExamType.QUIZ: return 'success';
        case ExamType.CHECK_TEST: return 'info';
        default: return 'light';
    }
  };

  const handleDelete = async () => {
    if (confirm(t('delete.confirm'))) {
      await deleteMutation.mutateAsync(exam.id);
      router.push(basePath);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{exam.name}</h1>
            {exam.nameAr && <p className="text-lg text-text-secondary">{exam.nameAr}</p>}
            <div className="mt-2">
                <Badge variant="light" color={getBadgeColor(exam.examType)}>
                {exam.examType}
                </Badge>
            </div>
          </div>
        </div>

        {(allowEdit ?? isAdmin) || (allowDelete ?? isAdmin) ? (
          <div className="flex gap-2">
            {(allowEdit ?? isAdmin) && (
              <Button variant="outline" onClick={() => router.push(`${basePath}/${exam.id}/edit`)}>
                <Pencil className="w-4 h-4 mr-2" />
                {t('actions.edit')}
              </Button>
            )}
            <Button variant="outline" onClick={() => router.push(`${basePath}/${exam.id}/results`)}>
              <BarChart2 className="w-4 h-4 mr-2" />
              {t('results.title')}
            </Button>
            {(allowDelete ?? isAdmin) && (
              <Button variant="outline" className="text-destructive border-destructive/20 hover:border-destructive" onClick={handleDelete}>
                <Trash2 className="w-4 h-4 mr-2" />
                {t('actions.delete')}
              </Button>
            )}
          </div>
        ) : null}
      </div>

      {/* Stats Section */}
      {stats && (
          <div>
            <h3 className="text-lg font-semibold mb-3 text-gray-800 dark:text-white">
                {t('results.summary')}
            </h3>
            <ExamStats stats={stats} />
          </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Schedule Info */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>{t('form.schedule')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-text-secondary">{t('form.date')}</p>
                  <p className="font-medium">
                    {formatExamDateTime(exam.examDate, exam.startTime, exam.endTime, 'en')}
                  </p>
                </div>
              </div>

               <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-text-secondary">{t('form.duration')}</p>
                  <p className="font-medium">{exam.duration} {t('form.minutes') || 'minutes'}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-text-secondary">{t('form.room')}</p>
                  <p className="font-medium">{exam.room || '-'}</p>
                </div>
              </div>
            </div>

            {exam.instructions && (
              <div className="mt-4 pt-4 border-t">
                <h4 className="font-medium mb-2">{t('form.instructions')}</h4>
                <p className="text-sm text-text-secondary whitespace-pre-wrap">{exam.instructions}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Grading Info */}
        <Card>
          <CardHeader>
            <CardTitle>{t('form.grading')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
               <div className="flex justify-between items-center mb-1">
                 <span className="text-sm text-text-secondary">{t('form.totalMarks')}</span>
                 <span className="font-bold text-lg">{exam.totalMarks}</span>
               </div>
               <div className="w-full bg-gray-100 rounded-full h-2">
                 <div className="bg-primary h-2 rounded-full w-full"></div>
               </div>
            </div>

             <div>
               <div className="flex justify-between items-center mb-1">
                 <span className="text-sm text-text-secondary">{t('form.passingMarks')}</span>
                 <span className="font-bold text-lg text-success-600">{exam.passingMarks}</span>
               </div>
               <div className="w-full bg-gray-100 rounded-full h-2">
                 <div 
                    className="bg-success-500 h-2 rounded-full" 
                    style={{ width: `${(exam.passingMarks / exam.totalMarks) * 100}%` }}
                 ></div>
               </div>
            </div>
            
            <div className="pt-4 border-t text-sm">
                <div className="flex justify-between py-1">
                    <span className="text-text-secondary">{t('form.class')}</span>
                    <span className="font-medium">{exam.className}</span>
                </div>
                 <div className="flex justify-between py-1">
                    <span className="text-text-secondary">{t('form.subject')}</span>
                    <span className="font-medium">{exam.subjectName}</span>
                </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
