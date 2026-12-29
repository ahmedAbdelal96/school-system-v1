"use client";

import React, { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { useAttendanceList } from "@/lib/api/hooks/use-attendance";
import { useTeacherClasses } from "@/lib/api/hooks/use-classes";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import Select from "@/components/form/Select";
import { Input } from "@/components/ui/input";
import { CheckCircle2, Clock, Search } from "lucide-react";
import { format } from "date-fns";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

const statusBadge = (status: string, locale: string) => {
  const map: Record<string, { color: "success" | "error" | "warning" | "light"; ar: string }> = {
    PRESENT: { color: "success", ar: "حاضر" },
    ABSENT: { color: "error", ar: "غائب" },
    LATE: { color: "warning", ar: "متأخر" },
    EXCUSED: { color: "light", ar: "بعذر" },
  };
  const cfg = map[status] ?? { color: "light", ar: status };
  return (
    <Badge variant="light" size="sm" color={cfg.color}>
      {locale === "ar" ? cfg.ar : status}
    </Badge>
  );
};

export default function AttendanceRecordsPage() {
  const locale = useLocale();
  const [classId, setClassId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 20;

  const {
    data: classesData,
    isLoading: isClassesLoading,
    isError: isClassesError,
  } = useTeacherClasses();
  const classes = classesData ?? [];

  const activeClassId = classId || classes[0]?.id || '';

  const classOptions = useMemo(
    () => [
      { value: "", label: locale === "ar" ? "اختر الفصل" : "Select class" },
      ...classes.map((c) => ({
        value: c.id,
        label: locale === "ar" ? c.nameAr ?? c.name : c.name,
      })),
    ],
    [classes, locale],
  );

  const { data: attendanceData, isLoading, isError } = useAttendanceList(
    {
      classId: activeClassId || undefined,
      page,
      limit,
    } as any,
    { enabled: !!activeClassId },
  );

  const records = attendanceData?.data ?? [];
  const total = attendanceData?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;

    return records.filter((record: any) => {
      const name = record.student?.fullName ?? record.studentName ?? "";
      const nameAr = record.student?.nameAr ?? "";
      const className = record.class?.name ?? record.className ?? "";
      return `${name} ${nameAr} ${className} ${record.studentCode ?? record.student?.studentCode ?? ''}`.toLowerCase().includes(term);
    });
  }, [records, search]);

  if (isClassesLoading || (activeClassId && isLoading)) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-72" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isClassesError || isError) {
    return (
      <div className="space-y-6 p-6">
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-700">
          {locale === "ar"
            ? "تعذر تحميل سجلات الحضور أو الفصول المرتبطة بك."
            : "Failed to load attendance records or your assigned classes."}
        </div>
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <CheckCircle2 className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {locale === "ar"
              ? "لا توجد فصول مرتبطة بحسابك"
              : "No classes are assigned to your account"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {locale === "ar" ? "سجلات الحضور" : "Attendance Records"}
        </h1>
        <p className="text-sm text-text-secondary">
          {locale === "ar" ? `${total} سجل` : `${total} records`}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-52">
          <Select
            options={classOptions}
            value={activeClassId}
            onChange={(value) => {
              setClassId(value);
              setPage(1);
            }}
            placeholder={locale === "ar" ? "الفصل" : "Class"}
          />
        </div>
        <div className="relative flex-1 min-w-48">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            className="ps-9"
            placeholder={locale === "ar" ? "البحث باسم الطالب..." : "Search by student..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-16 text-center">
          <CheckCircle2 className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {locale === "ar" ? "لا توجد سجلات مطابقة" : "No matching records found"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((record: any) => {
            const name =
              locale === "ar"
                ? record.student?.nameAr ?? record.student?.fullName ?? record.studentName ?? "—"
                : record.student?.fullName ?? record.studentName ?? "—";
            const date = record.date ?? record.checkInTime;
            const className =
              locale === "ar"
                ? record.class?.nameAr ?? record.class?.name ?? record.className
                : record.class?.name ?? record.className;

            return (
              <Card key={record.id} className="shadow-theme-xs">
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div>
                      <p className="text-sm font-semibold text-text-primary"><StudentNameWithCode name={name} code={record.studentCode ?? record.student?.studentCode} /></p>
                      <div className="flex items-center gap-2 text-xs text-text-muted">
                        {className && <span>{className}</span>}
                        {record.checkIn && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {record.checkIn}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {date && (
                      <span className="text-xs text-text-muted">
                        {format(new Date(date), "dd MMM yyyy")}
                      </span>
                    )}
                    {statusBadge(record.status, locale)}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-border-light px-4 py-2 text-sm disabled:opacity-40"
          >
            {locale === "ar" ? "السابق" : "Prev"}
          </button>
          <span className="text-sm text-text-secondary">
            {page} / {totalPages}
          </span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-border-light px-4 py-2 text-sm disabled:opacity-40"
          >
            {locale === "ar" ? "التالي" : "Next"}
          </button>
        </div>
      )}
    </div>
  );
}
