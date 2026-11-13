"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useChildGradesSummary, useChildGrades } from "@/lib/api/hooks/use-parents";
import { useAcademicTerms, useAcademicYearList } from "@/lib/api/hooks/use-academic-years";
import { GradesSummary } from "@/features/parent-dashboard/components/grades/GradesSummary";
import { SubjectGradesList } from "@/features/parent-dashboard/components/grades/SubjectGradesList";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GraduationCap } from "lucide-react";

interface PageProps {
  params: Promise<{
    locale: string;
    studentId: string;
  }>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <Card className="w-full max-w-md border-border-light bg-surface-elevated shadow-theme-xs">
        <CardContent className="p-6 text-center">
          <GraduationCap className="mx-auto mb-3 h-10 w-10 text-text-muted opacity-50" />
          <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
          <p className="mt-2 text-sm text-text-secondary">{description}</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function GradesPage({ params }: PageProps) {
  const { studentId } = React.use(params);
  const t = useTranslations("parents");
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
    studentId,
    effectiveAcademicYearId,
    termId,
  );
  const { data: gradesData, isLoading: gradesLoading, error: gradesError } = useChildGrades(
    studentId,
    {
      academicYearId: effectiveAcademicYearId,
      termId,
      limit: 100,
    },
  );

  const isLoading = academicYearsQuery.isLoading || academicTermsQuery.isLoading || summaryLoading || gradesLoading;
  const hasError = academicYearsQuery.error || academicTermsQuery.error || summaryError || gradesError;

  if (isLoading) {
    return <GradesSkeleton />;
  }

  if (hasError) {
    return (
      <EmptyState
        title={t("loadError")}
        description={t("loadError")}
      />
    );
  }

  if (academicYears.length === 0) {
    return (
      <EmptyState
        title={t("noAcademicYears")}
        description={t("noAcademicYears")}
      />
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t("gradesAndReports")}</h1>
          <p className="text-sm text-text-secondary">{t("studentInformation")}</p>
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
        </div>
      </div>

      {summary && <GradesSummary summary={summary} />}

      {summary && gradesData && (
        <SubjectGradesList summary={summary} grades={gradesData.data || []} />
      )}

      {!summary && !summaryLoading && (
        <EmptyState
          title={t("noRecentGrades")}
          description={t("noRecentGrades")}
        />
      )}
    </div>
  );
}

function GradesSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-48" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>
      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
      </div>
    </div>
  );
}
