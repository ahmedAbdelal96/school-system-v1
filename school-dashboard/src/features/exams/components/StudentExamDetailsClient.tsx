'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Calendar, Clock, MapPin, AlertCircle, FileText, CheckCircle, XCircle, ArrowLeft } from 'lucide-react';
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import { Loader2 } from 'lucide-react';
import { useExam } from '@/lib/api/hooks/use-exams';
import { useQuery } from '@tanstack/react-query';
import { gradesApi } from '@/lib/api/grades';
import { GradeEntity } from '@/types/grades';
import { formatExamDateTime } from '../utils/helpers';
import { Alert } from '@/components/ui/alert/Alert';

const MOCK_STUDENT_ID = 'student-uuid-placeholder';

interface StudentExamDetailsClientProps {
  id: string;
}

export function StudentExamDetailsClient({ id }: StudentExamDetailsClientProps) {
  const t = useTranslations('exams');
  const router = useRouter();

  // 1. Fetch Exam Details
  const { data: examData, isLoading: isExamLoading, error } = useExam(id);
  const exam = examData?.data;

  // 2. Fetch Student Grade
  // Ideally, we'd have a specific endpoint. Here we fetch all student grades and find the one for this exam.
  const { data: gradesData, isLoading: isGradesLoading } = useQuery({
    queryKey: ['grades', 'student', MOCK_STUDENT_ID],
    queryFn: () => gradesApi.getAll({ studentId: MOCK_STUDENT_ID }),
  });

  const grade = useMemo(() => {
    if (!gradesData?.data) return null;
    // We assume backend populates examId in GradeEntity based on our type update
    // gradesData.data is AxiosResponse (if not unwrapped), so .data is the payload
    // If api returns unwrapped data (promise<T>), then gradesData.data is T
    // Using optional chaining to be safe
    const list = (gradesData as any)?.data?.data || (gradesData as any)?.data || [];
    return Array.isArray(list) ? list.find((g: GradeEntity) => g.examId === id) : null;
  }, [gradesData, id]);

  const isLoading = isExamLoading || isGradesLoading;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !exam) {
    return (
      <Alert 
        variant="error" 
        title={t('errors.error')} 
        message={t('errors.notFound')} 
      />
    );
  }

  const isPast = new Date(exam.examDate) < new Date();
  
  // Status Logic
  let statusBadge;
  if (grade) {
     statusBadge = (
        <Badge variant="light" color={grade.score >= (exam.passingMarks || 0) ? 'success' : 'error'}>
           {grade.score >= (exam.passingMarks || 0) ? t('results.status.passed') : t('results.status.failed')}
        </Badge>
     );
  } else if (isPast) {
     statusBadge = <Badge variant="light" color="warning">{t('status.pendingResult')}</Badge>;
  } else {
     statusBadge = <Badge variant="light" color="info">{t('status.upcoming')}</Badge>;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Button 
        variant="outline" 
        size="sm" 
        onClick={() => router.back()}
        className="mb-4"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        {t('actions.back')}
      </Button>

      <div className="flex flex-col md:flex-row justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{exam.name}</h1>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-lg text-gray-600">{exam.subjectName}</span>
            <span className="text-gray-300">•</span>
            {statusBadge}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Details */}
        <Card className="md:col-span-2">
           <CardHeader>
             <CardTitle>{t('student.examDetails')}</CardTitle>
           </CardHeader>
           <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div>
                       <p className="text-xs text-gray-500 uppercase font-semibold">{t('form.date')}</p>
                       <p className="font-medium text-gray-900">
                          {formatExamDateTime(exam.examDate, exam.startTime, exam.endTime, 'en')}
                       </p>
                    </div>
                 </div>
                 
                 <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <Clock className="h-5 w-5 text-primary" />
                    <div>
                       <p className="text-xs text-gray-500 uppercase font-semibold">{t('form.duration')}</p>
                       <p className="font-medium text-gray-900">{exam.duration} {t('form.minutes')}</p>
                    </div>
                 </div>

                 <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <MapPin className="h-5 w-5 text-primary" />
                    <div>
                       <p className="text-xs text-gray-500 uppercase font-semibold">{t('form.room')}</p>
                       <p className="font-medium text-gray-900">{exam.room || '-'}</p>
                    </div>
                 </div>

                 <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <FileText className="h-5 w-5 text-primary" />
                    <div>
                       <p className="text-xs text-gray-500 uppercase font-semibold">{t('form.totalMarks')}</p>
                       <p className="font-medium text-gray-900">{exam.totalMarks}</p>
                    </div>
                 </div>
              </div>

              {exam.instructions && (
                <div className="mt-6">
                   <h4 className="font-medium mb-2">{t('form.instructions')}</h4>
                   <div className="bg-blue-50 text-blue-800 p-4 rounded-lg text-sm leading-relaxed">
                      {exam.instructions}
                   </div>
                </div>
              )}
           </CardContent>
        </Card>

        {/* Result Card */}
        <div className="space-y-6">
            <Card className={`${grade ? 'border-primary/50 ring-1 ring-primary/20' : ''}`}>
                <CardHeader>
                    <CardTitle>{t('results.yourResult')}</CardTitle>
                </CardHeader>
                <CardContent>
                    {grade ? (
                        <div className="text-center py-4">
                            <div className="text-5xl font-bold text-gray-900 mb-2">
                                {grade.score}
                                <span className="text-xl text-gray-400 font-normal">/{exam.totalMarks}</span>
                            </div>
                            
                            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium mb-4 ${
                                grade.score >= (exam.passingMarks || 0) 
                                ? 'bg-success-100 text-success-700' 
                                : 'bg-error-100 text-error-700'
                            }`}>
                                {grade.score >= (exam.passingMarks || 0) 
                                    ? <CheckCircle className="w-4 h-4" /> 
                                    : <XCircle className="w-4 h-4" />
                                }
                                {grade.score >= (exam.passingMarks || 0) ? t('results.status.passed') : t('results.status.failed')}
                            </div>

                            {grade.remarks && (
                                <div className="mt-4 pt-4 border-t text-left">
                                    <p className="text-xs text-gray-500 uppercase font-semibold mb-1">{t('results.remarks')}</p>
                                    <p className="text-sm text-gray-700 italic">&quot;{grade.remarks}&quot;</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="text-center py-8">
                            <div className="bg-gray-100 p-3 rounded-full w-fit mx-auto mb-3">
                                <Clock className="w-6 h-6 text-gray-400" />
                            </div>
                            <h4 className="font-medium text-gray-900">{t('results.notAvailable')}</h4>
                            <p className="text-sm text-gray-500 mt-1">
                                {isPast 
                                    ? t('results.waitingForGrade') 
                                    : t('results.examNotTaken')}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>
    </div>
  );
}
