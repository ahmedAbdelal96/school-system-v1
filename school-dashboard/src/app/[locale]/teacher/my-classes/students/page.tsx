"use client";

import React, { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { useSearchParams, useParams, useRouter } from "next/navigation";
import { useTeacherClasses, useTeacherClassStudents } from "@/lib/api/hooks/use-classes";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Search, ArrowLeft } from "lucide-react";

export default function TeacherClassStudentsPage() {
  const locale = useLocale();
  const params = useParams();
  const localeParam = params.locale as string;
  const searchParams = useSearchParams();
  const router = useRouter();

  const classId = searchParams.get("classId") ?? "";
  const classNameParam = searchParams.get("className") ?? "";
  const [search, setSearch] = useState("");

  const {
    data: classesData,
    isLoading: isClassesLoading,
    isError: isClassesError,
  } = useTeacherClasses();
  const teacherClasses = classesData ?? [];
  const selectedClass = teacherClasses.find((item) => item.id === classId);

  const {
    data: studentsData,
    isLoading: isStudentsLoading,
    isError: isStudentsError,
  } = useTeacherClassStudents(classId, { enabled: !!classId });

  const students = studentsData?.data ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return students;

    return students.filter((student) => {
      const name = student.user?.fullName ?? "";
      const nameAr = student.user?.nameAr ?? "";
      const email = student.user?.email ?? "";
      const studentId = student.id ?? "";
      return `${name} ${nameAr} ${email} ${studentId}`.toLowerCase().includes(term);
    });
  }, [search, students]);

  if (!classId) {
    return (
      <div className="space-y-6 p-6">
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-8 text-center text-sm text-text-secondary">
          {locale === "ar"
            ? "اختر فصلاً من شاشة فصولي الدراسية لعرض الطلاب."
            : "Choose a class from My Classes to view its roster."}
        </div>
      </div>
    );
  }

  if (isClassesError || isStudentsError) {
    return (
      <div className="space-y-6 p-6">
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-700">
          {locale === "ar"
            ? "تعذر تحميل طلاب هذا الفصل أو التحقق من ملكيته. تأكد من أن الفصل مرتبط بحسابك."
            : "Failed to load this class roster or verify ownership. Make sure the class is assigned to your account."}
        </div>
      </div>
    );
  }

  if (isClassesLoading || isStudentsLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const displayClassName =
    locale === "ar"
      ? selectedClass?.nameAr ?? selectedClass?.name ?? classNameParam
      : selectedClass?.name ?? classNameParam;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(`/${localeParam}/teacher/my-classes`)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-light text-text-secondary hover:bg-surface-secondary"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              {displayClassName || (locale === "ar" ? "طلاب الفصل" : "Class Students")}
            </h1>
            <p className="text-sm text-text-secondary">
              {locale === "ar" ? `${filtered.length} طالب` : `${filtered.length} students`}
            </p>
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            className="ps-9"
            placeholder={locale === "ar" ? "البحث عن طالب..." : "Search students..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {students.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <Users className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {locale === "ar"
              ? "لا يوجد طلاب مسجلون في هذا الفصل"
              : "No students are assigned to this class"}
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <Users className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {locale === "ar"
              ? "لا توجد نتائج مطابقة للبحث الحالي"
              : "No students match the current search"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((student) => {
            const name = student.user?.fullName ?? "—";
            const nameAr = student.user?.nameAr;
            const displayName = locale === "ar" && nameAr ? nameAr : name;
            const avatar = student.user?.avatar;
            const status = student.status;

            return (
              <Card key={student.id} className="shadow-theme-xs">
                <CardContent className="flex items-center gap-3 p-4">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={avatar ?? ""} alt={displayName} />
                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                      {displayName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {displayName}
                    </p>
                    {student.user?.email && (
                      <p className="truncate text-xs text-text-muted">{student.user.email}</p>
                    )}
                  </div>
                  {status && (
                    <Badge
                      variant="light"
                      size="sm"
                      color={status === "Active" ? "success" : "light"}
                    >
                      {status}
                    </Badge>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
