"use client";

import React from "react";
import { useLocale } from "next-intl";
import { useMyTeacherSubjects } from "@/lib/api/hooks/use-teacher-subjects";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Users } from "lucide-react";

export default function TeacherMySubjectsPage() {
  const locale = useLocale();
  const { data, isLoading, isError } = useMyTeacherSubjects();

  const list = data ?? [];

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6 p-6">
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-700">
          {locale === "ar"
            ? "تعذر تحميل المواد المرتبطة بحسابك."
            : "Failed to load the subjects assigned to your account."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {locale === "ar" ? "مادتي الدراسية" : "My Subjects"}
        </h1>
        <p className="text-sm text-text-secondary">
          {locale === "ar" ? `${list.length} مادة` : `${list.length} subjects`}
        </p>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <BookOpen className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {locale === "ar"
              ? "لا توجد مواد مسندة إليك"
              : "No subjects are currently assigned to you"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((ts) => {
            const subjectName =
              locale === "ar"
                ? ts.subjects?.nameAr ?? ts.subjects?.name
                : ts.subjects?.name ?? ts.subjects?.nameAr ?? "";
            const subjectCode = ts.subjects?.code;

            return (
              <Card key={ts.id} className="shadow-theme-xs">
                <CardContent className="p-5">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/10">
                    <BookOpen className="h-5 w-5 text-blue-600" />
                  </div>
                  <p className="text-base font-semibold text-text-primary">
                    {subjectName || "—"}
                  </p>
                  {subjectCode && (
                    <p className="mt-1 text-xs text-text-muted">{subjectCode}</p>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <Badge variant="light" size="sm" color={ts.isActive ? "success" : "light"}>
                      {ts.isActive
                        ? locale === "ar"
                          ? "نشط"
                          : "Active"
                        : locale === "ar"
                          ? "غير نشط"
                          : "Inactive"}
                    </Badge>
                    {ts.users?.fullName && (
                      <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                        <Users className="h-3.5 w-3.5" />
                        {ts.users.fullName}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
