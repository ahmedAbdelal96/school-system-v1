"use client";

import React, { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { useParentContext } from "@/features/parent-dashboard/context/ParentContext";
import { ChildSelector } from "@/features/parent-dashboard/components/ChildSelector";
import { GradesSummary } from "@/features/parent-dashboard/components/grades/GradesSummary";
import { SubjectGradesList } from "@/features/parent-dashboard/components/grades/SubjectGradesList";
import { useAcademicTerms, useAcademicYearList } from "@/lib/api/hooks/use-academic-years";
import { useChildGradesSummary, useChildGrades, useChildClassRanking } from "@/lib/api/hooks/use-parents";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GraduationCap, Trophy, AlertTriangle } from "lucide-react";

function ClassRankingCard({
  studentId,
  academicYearId,
  termId,
}: {
  studentId: string;
  academicYearId?: string;
  termId?: string;
}) {
  const t = useTranslations("parents");
  const { data: ranking, isLoading } = useChildClassRanking(studentId, academicYearId, termId);

  if (isLoading) return <Skeleton className="h-24 w-full rounded-xl" />;
  if (!ranking) return null;

  return (
    <Card className="border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-500/10 dark:to-yellow-500/10 shadow-theme-xs">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/20">
          <Trophy className="h-6 w-6 text-amber-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
            {t("classRanking")}
          </p>
          <p className="text-2xl font-bold text-amber-800 dark:text-amber-300">
            #{ranking.rank}{" "}
            <span className="text-sm font-normal text-amber-600">/ {ranking.totalStudents}</span>
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-500">
            {t("topPercentile")}: {ranking.percentile.toFixed(0)}% | {t("classAverage")}:{" "}
            {ranking.classAverage.toFixed(1)}%
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function StateCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6 text-center">
      <div className="max-w-md rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
          {icon}
        </div>
        <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
        <p className="mt-2 text-sm text-text-secondary">{description}</p>
      </div>
    </div>
  );
}

export default function ParentGradesPage() {
  const locale = useLocale();
  const t = useTranslations("parents");
  const { selectedChild, selectedChildId, isLoading: ctxLoading, error: ctxError } = useParentContext();
  const [academicYearId, setAcademicYearId] = useState<string | undefined>(undefined);
  const [termId, setTermId] = useState<string | undefined>(undefined);

  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const academicYears = academicYearsQuery.data?.data ?? [];
  const effectiveAcademicYearId =
    academicYearId && academicYears.some((year) => year.id === academicYearId)
      ? academicYearId
      : academicYears[0]?.id;
  const academicTermsQuery = useAcademicTerms(effectiveAcademicYearId);
  const academicTerms = academicTermsQuery.data?.data ?? [];
  const selectedAcademicYear = academicYears.find((year) => year.id === effectiveAcademicYearId) || null;

  const { data: summary, isLoading: summaryLoading, error: summaryError } = useChildGradesSummary(
    selectedChildId ?? "",
    effectiveAcademicYearId,
    termId,
  );
  const { data: gradesData, isLoading: gradesLoading, error: gradesError } = useChildGrades(
    selectedChildId ?? "",
    {
      academicYearId: effectiveAcademicYearId,
      termId,
      limit: 200,
    },
  );
  const { data: ranking, isLoading: rankingLoading, error: rankingError } = useChildClassRanking(
    selectedChildId ?? "",
    effectiveAcademicYearId,
    termId,
  );

  const isLoading =
    ctxLoading || academicYearsQuery.isLoading || academicTermsQuery.isLoading || summaryLoading || gradesLoading || rankingLoading;
  const hasError = ctxError || academicYearsQuery.error || academicTermsQuery.error || summaryError || gradesError || rankingError;

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-64" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <StateCard
        icon={<AlertTriangle className="h-5 w-5 text-error-500" />}
        title={t("loadError")}
        description={t("loadError")}
      />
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

  if (academicYears.length === 0) {
    return (
      <StateCard
        icon={<GraduationCap className="h-5 w-5 text-text-muted" />}
        title={t("noAcademicYears")}
        description={t("noAcademicYears")}
      />
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t("gradesAndReports")}</h1>
          <p className="text-sm text-text-secondary"><StudentNameWithCode name={locale === 'ar' ? selectedChild.studentNameAr || selectedChild.studentName : selectedChild.studentName} code={selectedChild.studentCode} /></p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={academicYearId ?? effectiveAcademicYearId ?? ""}
            onValueChange={(value) => {
              setAcademicYearId(value || undefined);
              setTermId(undefined);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder={t("selectAcademicYear")} />
            </SelectTrigger>
            <SelectContent>
              {academicYears.map((year) => (
                <SelectItem key={year.id} value={year.id}>
                  {year.nameAr || year.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

            <Select
              value={termId ?? "all"}
              onValueChange={(value) => setTermId(value === "all" ? undefined : value)}
              disabled={!selectedAcademicYear}
            >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder={t("selectAcademicTerm")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allTerms")}</SelectItem>
              {academicTerms.map((term) => (
                <SelectItem key={term.id} value={term.id}>
                  {term.nameAr || term.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ChildSelector />
        </div>
      </div>

      {/* Class Ranking */}
      {selectedChildId && (
        <ClassRankingCard studentId={selectedChildId} academicYearId={academicYearId} termId={termId} />
      )}

      {/* Summary cards */}
      {summary && <GradesSummary summary={summary} />}

      {/* Subject breakdown */}
      {summary && gradesData && (
        <SubjectGradesList summary={summary} grades={gradesData.data ?? []} />
      )}

      {!summary && !summaryLoading && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-16 text-center">
          <GraduationCap className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="text-text-secondary">{t("noRecentGrades")}</p>
        </div>
      )}
    </div>
  );
}
