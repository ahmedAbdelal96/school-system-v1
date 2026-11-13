'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, BookOpen } from 'lucide-react';
import { StudentExamCard } from './StudentExamCard';
import { useUpcomingExamsByStudent, useExamList } from '@/lib/api/hooks/use-exams';
import { useStudent } from '@/lib/api/hooks/use-students';
import Alert from '@/components/ui/alert/Alert';
import { ExamEntity } from '@/types/exam';

// Placeholder ID - in a real app this comes from auth context
const MOCK_STUDENT_ID = 'student-uuid-placeholder';

export function StudentExamListClient() {
  const t = useTranslations('exams');
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'history' ? 'history' : 'upcoming';
  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>(initialTab);

  // 1. Get Student Details (to know Class ID)
  // In real implementation, this ID comes from the logged-in user
  const { data: student, isLoading: isStudentLoading } = useStudent(MOCK_STUDENT_ID);
  
  // Note: useStudent returns the entity directly in some implementations, or { data: entity } wrapper.
  // Based on use-students.ts: .then(res => res.data). So `student` IS the StudentEntity.
  // However, check if `classId` is nested.
  const classId = student?.classId;

  // 2. Fetch Upcoming Exams (Direct endpoint)
  const { 
    data: upcomingData, 
    isLoading: isUpcomingLoading 
  } = useUpcomingExamsByStudent(MOCK_STUDENT_ID);

  // 3. Fetch All Class Exams (to filter for history)
  // Only fetch if we have a classId
  const { 
    data: allExamsData, 
    isLoading: isAllExamsLoading 
  } = useExamList(
    { classId: classId || undefined, limit: 50 }, 
    { enabled: !!classId }
  );

  const isLoading = isStudentLoading || isUpcomingLoading || (!!classId && isAllExamsLoading);

  const upcomingExams: ExamEntity[] = (() => {
    if (Array.isArray(upcomingData)) return upcomingData as ExamEntity[];
    const payload = (upcomingData as any)?.data;
    if (Array.isArray(payload)) return payload as ExamEntity[];
    if (Array.isArray(payload?.data)) return payload.data as ExamEntity[];
    return [];
  })();

  // Filter for past exams
  const pastExams: ExamEntity[] = (allExamsData?.data || []).filter((exam: ExamEntity) => {
    return new Date(exam.examDate) < new Date();
  }).sort((a: ExamEntity, b: ExamEntity) => new Date(b.examDate).getTime() - new Date(a.examDate).getTime());

  const handleViewDetails = (id: string) => {
    router.push(`/student/exams/${id}`);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If we can't identify the student or class
  if (!isStudentLoading && !classId) {
      return (
        <Alert
          variant="warning"
          title={t('common.warning')}
          message="Could not load student profile. Please contact support."
        />
      );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
             {t('student.myExams')}
          </h1>
          <p className="text-gray-500 mt-1">{t('student.examsSubtitle')}</p>
        </div>
      </div>

      <div className="w-full">
        <div className="grid w-full grid-cols-2 max-w-[400px] bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`flex items-center justify-center py-2 px-4 rounded-md text-sm font-medium transition-all ${
              activeTab === 'upcoming' 
                ? 'bg-white shadow-sm text-gray-900' 
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            {t('student.upcoming')}
            {upcomingExams.length > 0 && (
              <span className={`ml-2 text-xs py-0.5 px-2 rounded-full font-bold ${
                 activeTab === 'upcoming' 
                   ? 'bg-primary-100 text-primary-700' 
                   : 'bg-gray-200 text-gray-600'
              }`}>
                {upcomingExams.length}
              </span>
            )}
          </button>
          <button
             onClick={() => setActiveTab('history')}
             className={`flex items-center justify-center py-2 px-4 rounded-md text-sm font-medium transition-all ${
              activeTab === 'history' 
                ? 'bg-white shadow-sm text-gray-900' 
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            {t('student.history')}
          </button>
        </div>

        <div className="mt-6">
           {activeTab === 'upcoming' ? (
                upcomingExams.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {upcomingExams.map(exam => (
                            <StudentExamCard 
                                key={exam.id} 
                                exam={exam} 
                                variant="upcoming"
                                onView={handleViewDetails}
                            />
                        ))}
                    </div>
                ) : (
                    <Card className="bg-gray-50/50 border-dashed">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                                <BookOpen className="h-8 w-8 text-gray-400" />
                            </div>
                            <h3 className="font-semibold text-gray-900">{t('student.noUpcoming')}</h3>
                            <p className="text-sm text-gray-500 mt-1 max-w-xs">
                                {t('student.noUpcomingDesc')}
                            </p>
                        </CardContent>
                    </Card>
                )
           ) : (
                pastExams.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {pastExams.map(exam => (
                            <StudentExamCard 
                                key={exam.id} 
                                exam={exam} 
                                variant="history"
                                onView={handleViewDetails}
                            />
                        ))}
                    </div>
                ) : (
                    <Card className="bg-gray-50/50 border-dashed">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                                    <BookOpen className="h-8 w-8 text-gray-400" />
                            </div>
                            <h3 className="font-semibold text-gray-900">{t('student.noHistory')}</h3>
                        </CardContent>
                    </Card>
                )
           )}
        </div>
      </div>
    </div>
  );
}
