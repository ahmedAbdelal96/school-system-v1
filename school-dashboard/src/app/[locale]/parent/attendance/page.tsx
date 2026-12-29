"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { useParentContext } from "@/features/parent-dashboard/context/ParentContext";
import { ChildSelector } from "@/features/parent-dashboard/components/ChildSelector";
import { AttendanceStats } from "@/features/parent-dashboard/components/attendance/AttendanceStats";
import { AttendanceCalendar } from "@/features/parent-dashboard/components/attendance/AttendanceCalendar";
import { useChildAttendance, useChildMonthlyAttendance } from "@/lib/api/hooks/use-parents";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Clock, GraduationCap } from "lucide-react";
import { useParams } from "next/navigation";

// ──────────────────────────────────────────────
// Monthly trend bar chart (minimal)
// ──────────────────────────────────────────────
function MonthlyTrend({ studentId, year }: { studentId: string; year: number }) {
  const { data: monthly, isLoading } = useChildMonthlyAttendance(studentId, year);
  const t = useTranslations("parents");

  if (isLoading) return <Skeleton className="h-28 w-full rounded-xl" />;
  if (!monthly || monthly.length === 0) return null;

  const maxTotal = Math.max(...monthly.map((m) => m.total), 1);

  return (
    <Card className="shadow-theme-xs">
      <CardContent className="p-5">
        <p className="mb-4 text-sm font-semibold text-text-primary">{t("attendanceHistory")}</p>
        <div className="flex items-end gap-1 h-16">
          {monthly.map((m, i) => {
            const pct = m.total > 0 ? (m.present / m.total) * 100 : 0;
            const height = `${Math.max(4, (m.total / maxTotal) * 100)}%`;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-sm"
                  style={{
                    height,
                    background:
                      pct >= 95
                        ? "var(--success-500)"
                        : pct >= 85
                          ? "var(--warning-500)"
                          : "var(--error-500)",
                  }}
                  title={`Month ${m.month}: ${pct.toFixed(0)}%`}
                />
                <span className="text-[10px] text-text-muted">{m.month}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ──────────────────────────────────────────────
// Page
// ──────────────────────────────────────────────
export default function ParentAttendancePage() {
  const t = useTranslations("parents");
  const params = useParams();
  const locale = params.locale as string;
  const { selectedChild, selectedChildId, isLoading: ctxLoading, error: ctxError } = useParentContext();

  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());

  const dateFrom = new Date(year, month, 1).toISOString();
  const dateTo = new Date(year, month + 1, 0).toISOString();

  const { data: attendance, isLoading: attLoading, error: attError } = useChildAttendance(selectedChildId ?? "", {
    dateFrom,
    dateTo,
    limit: 100,
  });

  const isLoading = ctxLoading || attLoading;

  // Month names
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Date(0, i).toLocaleString(locale, { month: "long" }),
  );

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!selectedChild) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <GraduationCap className="mb-3 h-10 w-10 text-text-muted opacity-50" />
        <p className="text-text-secondary">{t("selectChildPrompt")}</p>
        <div className="mt-4">
          <ChildSelector />
        </div>
      </div>
    );
  }

  if (ctxError || attError) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-border-light bg-surface-elevated p-6 text-center shadow-theme-xs">
          <Clock className="mx-auto mb-3 h-10 w-10 text-error-500" />
          <h2 className="text-lg font-semibold text-text-primary">{t('loadError')}</h2>
          <p className="mt-2 text-sm text-text-secondary">{t('loadError')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t("attendanceHistory")}</h1>
          <p className="text-sm text-text-secondary"><StudentNameWithCode name={locale === 'ar' ? selectedChild.studentNameAr || selectedChild.studentName : selectedChild.studentName} code={selectedChild.studentCode} /></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder={t("selectMonth")} />
            </SelectTrigger>
            <SelectContent>
              {monthNames.map((name, i) => (
                <SelectItem key={i} value={i.toString()}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue placeholder={t("selectYear")} />
            </SelectTrigger>
            <SelectContent>
              {[year, year - 1, year - 2].map((y) => (
                <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ChildSelector />
        </div>
      </div>

      {/* Attendance rate badge */}
      <div className="flex items-center gap-3 rounded-2xl border border-border-light bg-surface-elevated px-5 py-4 shadow-theme-xs">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 dark:bg-success-500/10">
          <Clock className="h-5 w-5 text-success-600" />
        </div>
        <div>
          <p className="text-sm text-text-secondary">{t("attendanceRate")}</p>
          <p
            className={`text-xl font-bold ${
              selectedChild.attendanceRate >= 95
                ? "text-success-600"
                : selectedChild.attendanceRate >= 85
                  ? "text-warning-600"
                  : "text-error-600"
            }`}
          >
            {selectedChild.attendanceRate}%
          </p>
        </div>
      </div>

      {/* Monthly trend */}
      {selectedChildId && <MonthlyTrend studentId={selectedChildId} year={year} />}

      {/* Stats cards */}
      {attendance?.summary && <AttendanceStats summary={attendance.summary} />}

      {/* Calendar */}
      {attendance?.records && <AttendanceCalendar records={attendance.records} />}

      {!attendance && !attLoading && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-16 text-center">
          <Clock className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">{t("noAttendanceData")}</p>
        </div>
      )}
    </div>
  );
}
