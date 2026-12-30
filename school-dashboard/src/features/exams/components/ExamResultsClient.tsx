'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { 
  useExam, 
  useExamResults, 
  useRecordBulkResults,
  useTeacherExam,
  useTeacherExamResults,
  useTeacherRecordBulkResults,
} from '@/lib/api/hooks/use-exams';
import { useAllStudents } from '@/lib/api/hooks/use-students';
import { useTeacherClassStudents } from '@/lib/api/hooks/use-classes';
import { MarkEntryTable } from './MarkEntryTable';
import { Loader2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Card, CardContent } from '@/components/ui/card';
import Alert from '@/components/ui/alert/Alert';

interface ExamResultsClientProps {
  examId: string;
  scope?: 'admin' | 'teacher';
}

export function ExamResultsClient({ examId, scope = 'admin' }: ExamResultsClientProps) {
  const t = useTranslations('exams');
  const router = useRouter();

  // 1. Fetch Exam Details
  const { 
    data: examData, 
    isLoading: isExamLoading, 
    error: examError 
  } = useExam(examId);
  const teacherExamQuery = useTeacherExam(examId);
  
  const exam = (scope === 'teacher' ? teacherExamQuery.data : examData)?.data;

  // 2. Fetch Students in the Class (only if exam exists)
  const classId = exam?.classId;
  const { 
    data: studentsData, 
    isLoading: isStudentsLoading 
  } = useTeacherClassStudents(classId || '');
  const studentListQuery = useAllStudents(
    { classId },
    { enabled: scope !== 'teacher' && !!classId },
  );
  const selectedStudentsData = scope === 'teacher' ? studentsData : studentListQuery.data;
  const selectedStudentsLoading = scope === 'teacher' ? isStudentsLoading : studentListQuery.isLoading;

  // 3. Fetch Existing Results
  const { 
    data: resultsData, 
    isLoading: isResultsLoading 
  } = useExamResults(examId);
  const teacherResultsQuery = useTeacherExamResults(examId);
  const selectedResultsData = scope === 'teacher' ? teacherResultsQuery.data : resultsData;
  const selectedResultsLoading = scope === 'teacher' ? teacherResultsQuery.isLoading : isResultsLoading;

  // 4. Mutation for Bulk Record
  const adminBulkRecordMutation = useRecordBulkResults();
  const teacherBulkRecordMutation = useTeacherRecordBulkResults();
  const bulkRecordMutation = scope === 'teacher' ? teacherBulkRecordMutation : adminBulkRecordMutation;

  // Combine data
  const students = useMemo(() => {
    if (!selectedStudentsData?.data) return [];
    return selectedStudentsData.data.map(student => ({
      id: student.id,
      name: student.user?.fullName || student.user?.nameAr || 'Unknown Student',
      studentCode: student.studentCode,
      rollNo: undefined // Not in StudentEntity? Maybe add later
    }));
  }, [selectedStudentsData]);

  const results = useMemo(() => {
    return selectedResultsData?.data || [];
  }, [selectedResultsData]);

  const handleBulkSubmit = async (formData: any) => {
    // Transform formData back to API DTO
    // Partial save: students left blank are not sent at all, so an
    // unentered mark stays unentered instead of becoming a zero. Only an
    // explicit absent mark records a zero.
    const payload = {
        results: formData.results
            .filter((r: any) => r.isAbsent || typeof r.score === 'number')
            .map((r: any) => ({
                studentId: r.studentId,
                score: r.isAbsent ? 0 : r.score,
                isAbsent: r.isAbsent,
                remarks: r.remarks || undefined,
            }))
    };

    await bulkRecordMutation.mutateAsync({
        examId,
        data: payload
    });
  };

  const isLoading = isExamLoading || teacherExamQuery.isLoading || selectedStudentsLoading || selectedResultsLoading;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (examError || !exam) {
    return (
        <Alert 
            variant="error" 
            title="Error" 
            message={t('messages.errorLoadingExam') || "Failed to load exam"} 
        />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {t('results.title')}
            </h1>
            <p className="text-gray-500 dark:text-gray-400">
                {exam.name} - {exam.className}
            </p>
        </div>
        <Button variant="outline" onClick={() => router.back()}>
            {t('form.cancel')}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 sm:p-6">
            <MarkEntryTable 
                exam={exam}
                students={students}
                results={results}
                onSubmit={handleBulkSubmit}
                isSubmitting={bulkRecordMutation.isPending}
            />
        </CardContent>
      </Card>
    </div>
  );
}
