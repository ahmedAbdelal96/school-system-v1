"use client";

import React, { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter, useParams } from "next/navigation";
import { useTeacherClasses } from "@/lib/api/hooks/use-classes";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Search, GraduationCap, ChevronRight, BookOpen } from "lucide-react";

export default function TeacherMyClassesPage() {
  const locale = useLocale();
  const params = useParams();
  const localeParam = params.locale as string;
  const router = useRouter();
  const [search, setSearch] = useState("");

  const { data: classesData, isLoading, isError } = useTeacherClasses();
  const allClasses = classesData ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return allClasses;
    return allClasses.filter((cls) => {
      const name = locale === "ar" ? cls.nameAr ?? cls.name : cls.name;
      const grade = locale === "ar" ? cls.gradeLevels?.nameAr ?? cls.gradeLevels?.name : cls.gradeLevels?.name;
      return `${name} ${grade ?? ""}`.toLowerCase().includes(term);
    });
  }, [allClasses, locale, search]);

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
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
            ? "تعذر تحميل الفصول المرتبطة بك. حاول مرة أخرى."
            : "Failed to load your assigned classes. Please try again."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {locale === "ar" ? "فصولي الدراسية" : "My Classes"}
          </h1>
          <p className="text-sm text-text-secondary">
            {locale === "ar" ? `${filtered.length} فصل` : `${filtered.length} classes`}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            className="ps-9"
            placeholder={locale === "ar" ? "البحث عن فصل..." : "Search classes..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <Users className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">
            {search.trim()
              ? locale === "ar"
                ? "لا توجد نتائج مطابقة"
                : "No matching classes found"
              : locale === "ar"
                ? "لا توجد فصول مرتبطة بك"
                : "No assigned classes found"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cls) => {
            const name = locale === "ar" ? cls.nameAr ?? cls.name : cls.name;
            const grade = locale === "ar" ? cls.gradeLevels?.nameAr ?? cls.gradeLevels?.name : cls.gradeLevels?.name;

            return (
              <Card
                key={cls.id}
                className="cursor-pointer shadow-theme-xs transition-shadow hover:shadow-md"
                onClick={() =>
                  router.push(
                    `/${localeParam}/teacher/my-classes/students?classId=${cls.id}&className=${encodeURIComponent(name)}`,
                  )
                }
              >
                <CardContent className="p-5">
                  <div className="mb-3 flex items-start justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                      <GraduationCap className="h-5 w-5 text-primary" />
                    </div>
                    <ChevronRight className="h-4 w-4 text-text-muted" />
                  </div>
                  <p className="text-base font-semibold text-text-primary">{name}</p>
                  {grade && <p className="mt-0.5 text-xs text-text-muted">{grade}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {typeof cls.studentCount === "number" && (
                      <Badge variant="light" size="sm" color="primary">
                        <Users className="me-1 h-3 w-3" />
                        {cls.studentCount} {locale === "ar" ? "طالب" : "students"}
                      </Badge>
                    )}
                    {typeof cls.subjectsCount === "number" && (
                      <Badge variant="light" size="sm" color="light">
                        <BookOpen className="me-1 h-3 w-3" />
                        {cls.subjectsCount} {locale === "ar" ? "مادة" : "subjects"}
                      </Badge>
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
