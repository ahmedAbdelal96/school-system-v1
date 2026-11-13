'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Clock, CheckCircle2, XCircle, AlertTriangle, Calendar } from 'lucide-react';
import {
  useStudentAttendanceSummary,
  useStudentAttendanceHistory,
} from '@/lib/api/hooks/use-attendance-reports';
interface AttendanceTabProps {
  studentId: string;
  selectedYearId: string;
  academicYearStartDate?: string;
  academicYearEndDate?: string;
}

const MAX_ATTENDANCE_REPORT_DAYS = 180;

function getAttendanceReportRange(startDate?: string, endDate?: string) {
  if (!startDate || !endDate) {
    return { dateFrom: '2000-01-01', dateTo: '2000-01-02' };
  }

  const yearStart = new Date(startDate);
  const yearEnd = new Date(endDate);
  if (Number.isNaN(yearStart.getTime()) || Number.isNaN(yearEnd.getTime())) {
    return { dateFrom: '2000-01-01', dateTo: '2000-01-02' };
  }

  const today = new Date();
  const boundedEnd = yearEnd < today ? yearEnd : today;
  const boundedStart = new Date(boundedEnd);
  boundedStart.setDate(boundedStart.getDate() - (MAX_ATTENDANCE_REPORT_DAYS - 1));
  const effectiveStart = boundedStart > yearStart ? boundedStart : yearStart;

  return {
    dateFrom: effectiveStart.toISOString().slice(0, 10),
    dateTo: boundedEnd.toISOString().slice(0, 10),
  };
}

export function AttendanceTab({
  studentId,
  selectedYearId,
  academicYearStartDate,
  academicYearEndDate,
}: AttendanceTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const [page, setPage] = useState(1);
  const reportRange = getAttendanceReportRange(academicYearStartDate, academicYearEndDate);

  const summaryQuery = useStudentAttendanceSummary(studentId, {
    academicYearId: selectedYearId,
    dateFrom: reportRange.dateFrom,
    dateTo: reportRange.dateTo,
  });
  const historyQuery = useStudentAttendanceHistory(studentId, {
    academicYearId: selectedYearId,
    dateFrom: reportRange.dateFrom,
    dateTo: reportRange.dateTo,
    page,
    limit: 10,
  });

  const summary = summaryQuery.data?.summary;
  const historyData = historyQuery.data?.rows || [];
  const meta = historyQuery.data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-bold text-text-primary">
          {isAr ? 'سجل الحضور والغياب التفصيلي' : 'Detailed Attendance & Punctuality Record'}
        </h2>
        <p className="text-xs text-text-secondary mt-0.5">
          {isAr
            ? 'احصائيات الحضور والغياب والتأخير للعام الدراسي المحدد'
            : 'Attendance rates, absence counts, and session log history'}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'نسبة الحضور:' : 'Attendance Rate:'}</span>
            <span className="text-lg font-bold text-emerald-600">
              {summaryQuery.isLoading ? '—' : `${summary?.overallAttendanceRate ?? 0}%`}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'أيام الحضور:' : 'Present Days:'}</span>
            <span className="text-lg font-bold text-text-primary">
              {summaryQuery.isLoading ? '—' : summary?.presentCount ?? 0}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'أيام الغياب:' : 'Absent Days:'}</span>
            <span className="text-lg font-bold text-red-600">
              {summaryQuery.isLoading ? '—' : summary?.absentCount ?? 0}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'مرات التأخير:' : 'Late Arrivals:'}</span>
            <span className="text-lg font-bold text-amber-600">
              {summaryQuery.isLoading ? '—' : summary?.lateCount ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden space-y-3 p-4">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'سجل أحداث الحضور والتأخير' : 'Attendance Event Logs'}
        </h3>

        {summaryQuery.isError || historyQuery.isError ? (
          <div className="p-8 text-center text-xs text-red-600">
            {isAr
              ? 'تعذر تحميل بيانات الحضور لهذا العام الدراسي. حاول مرة أخرى.'
              : 'Attendance data could not be loaded for this academic year. Please try again.'}
          </div>
        ) : historyQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل سجل الحضور…' : 'Loading attendance logs…'}
          </div>
        ) : historyData.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'لا توجد سجلات حضور مسجلة لهذا العام' : 'No attendance logs recorded for this academic year'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'وقت الدخول' : 'Check-in Time'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'وقت الخروج' : 'Check-out Time'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'ملاحظات' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {historyData.map((row) => (
                  <tr key={row.attendanceId} className="hover:bg-surface-tertiary/40">
                    <td className="px-4 py-2.5 font-semibold">
                      {row.recordDate ? new Date(row.recordDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          String(row.status || '').toUpperCase() === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-700'
                            : String(row.status || '').toUpperCase() === 'ABSENT'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{row.contextType || '—'}</td>
                    <td className="px-4 py-2.5">{row.subjectName || '—'}</td>
                    <td className="px-4 py-2.5 text-text-secondary">{row.className || '—'}</td>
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

export default AttendanceTab;
