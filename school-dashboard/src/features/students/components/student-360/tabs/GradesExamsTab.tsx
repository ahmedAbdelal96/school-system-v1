'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { BookOpen, Award, BarChart2, CheckCircle2 } from 'lucide-react';
import {
  useStudentExamSummary,
  useStudentExamHistory,
} from '@/lib/api/hooks/use-exams-reports';

interface GradesExamsTabProps {
  studentId: string;
  selectedYearId: string;
  academicYearStartDate?: string;
  academicYearEndDate?: string;
}

export function GradesExamsTab({
  studentId,
  selectedYearId,
  academicYearStartDate,
  academicYearEndDate,
}: GradesExamsTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const summaryQuery = useStudentExamSummary(studentId, {
    academicYearId: selectedYearId,
    dateFrom: academicYearStartDate || '2000-01-01',
    dateTo: academicYearEndDate || '2000-01-02',
  });
  const historyQuery = useStudentExamHistory(studentId, {
    academicYearId: selectedYearId,
    dateFrom: academicYearStartDate || '2000-01-01',
    dateTo: academicYearEndDate || '2000-01-02',
    page: 1,
    limit: 10,
  });

  const summary = summaryQuery.data?.summary;
  const historyRows = historyQuery.data?.rows || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-text-primary">
          {isAr ? 'نتائج الامتحانات والأداء الأكاديمي' : 'Exam Results & Academic Performance'}
        </h2>
        <p className="text-xs text-text-secondary mt-0.5">
          {isAr
            ? 'الملف الأكاديمي لدرجات الطلاب ونتائج الامتحانات المقيمة'
            : 'Aggregated exam scores, overall average, and subject-level performance'}
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'المعدل التراكمي / النسبة:' : 'Average Score:'}</span>
            <span className="text-lg font-bold text-blue-600">
              {summaryQuery.isLoading ? '—' : `${summary?.averageScore ?? 0}%`}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'الامتحانات المكتملة:' : 'Exams Completed:'}</span>
            <span className="text-lg font-bold text-emerald-600">
              {summaryQuery.isLoading ? '—' : summary?.completedExams ?? historyRows.length}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/40">
            <BarChart2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'التقدير العام:' : 'Overall Grade:'}</span>
            <span className="text-lg font-bold text-purple-600">
              {summaryQuery.isLoading ? '—' : `${summary?.passRate ?? 0}%`}
            </span>
          </div>
        </div>
      </div>

      {/* History / Scores Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs space-y-3">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'سجل نتائج الاختبارات' : 'Exam Results History'}
        </h3>

        {historyQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل نتائج الامتحانات…' : 'Loading exam results…'}
          </div>
        ) : historyRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'لا توجد امتحانات رُصدت نتائجها لهذا العام' : 'No recorded exam scores found for this academic year'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الاختبار' : 'Exam Name'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'المادة' : 'Subject'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الدرجة' : 'Score'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الدرجة العظمى' : 'Max Score'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'التقدير' : 'Grade'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {historyRows.map((row) => (
                  <tr key={row.examId} className="hover:bg-surface-tertiary/40">
                    <td className="px-4 py-2.5 font-bold">{row.examName}</td>
                    <td className="px-4 py-2.5 font-medium">{row.subjectName || '—'}</td>
                    <td className="px-4 py-2.5 font-bold text-primary">{row.score ?? '—'}</td>
                    <td className="px-4 py-2.5 text-text-secondary">{row.maxScore ?? '—'}</td>
                    <td className="px-4 py-2.5 font-bold text-emerald-600">{row.isPass === true ? 'Passed' : row.isPass === false ? 'Failed' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default GradesExamsTab;
