"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, BookOpenCheck } from "lucide-react";
import httpClient from "@/lib/api/http-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PortalEmpty, PortalError, PortalHeader, PortalSkeleton } from "./portal-states";

type Named = { name: string; nameAr: string | null } | null;

type StudentGrade = {
  id: string;
  subject: Named;
  exam: { name: string; nameAr: string | null; examDate: string | null } | null;
  examType: string | null;
  score: number | string;
  maxScore: number | string;
  gradeLabel: string | null;
  gradeLabelAr: string | null;
  remarks: string | null;
  remarksAr: string | null;
};

type GradesResponse = {
  data: StudentGrade[];
  meta?: { page: number; totalPages: number };
};

type SubjectPerformance = {
  subject: string | Named;
  averageScore: number | string | null;
  averageGpa: number | string | null;
  totalGrades: number;
};

type PerformanceResponse = {
  data: {
    totalGrades: number;
    overallAverage: number | string | null;
    overallGpa: number | string | null;
    subjects: SubjectPerformance[];
  };
};

const KNOWN_EXAM_TYPES = ["exam", "midterm", "quiz", "homework", "project", "participation"];

function localizedName(value: Named, ar: boolean): string {
  if (!value) return "";
  return ar && value.nameAr ? value.nameAr : value.name;
}

export function StudentGrades() {
  const locale = useLocale();
  const ar = locale === "ar";
  const t = useTranslations("grades.studentPortal");
  const tTypes = useTranslations("grades.types");
  const [page, setPage] = useState(1);

  const performance = useQuery({
    queryKey: ["student-self-performance"],
    queryFn: async () =>
      (await httpClient.get<PerformanceResponse>("/students/me/performance")).data.data,
  });
  const grades = useQuery({
    queryKey: ["student-self-grades", page],
    queryFn: async () =>
      (
        await httpClient.get<GradesResponse>("/students/me/grades", {
          params: { page, limit: 100 },
        })
      ).data,
  });

  const fmt = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );

  const grouped = useMemo(() => {
    const groups = new Map<string, StudentGrade[]>();
    for (const grade of grades.data?.data ?? []) {
      const subject = localizedName(grade.subject, ar) || t("unknownSubject");
      const list = groups.get(subject) ?? [];
      list.push(grade);
      groups.set(subject, list);
    }
    for (const list of groups.values()) {
      list.sort(
        (a, b) =>
          new Date(b.exam?.examDate ?? 0).getTime() -
          new Date(a.exam?.examDate ?? 0).getTime(),
      );
    }
    return [...groups.entries()];
  }, [grades.data, ar, t]);

  const perf = performance.data;
  const totalPages = grades.data?.meta?.totalPages ?? 1;

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <PortalHeader title={t("title")} subtitle={t("subtitle")} />

      {performance.isLoading || grades.isLoading ? (
        <PortalSkeleton label={t("loading")} />
      ) : grades.isError ? (
        <PortalError
          message={t("loadError")}
          retryLabel={t("retry")}
          onRetry={() => {
            void grades.refetch();
            void performance.refetch();
          }}
        />
      ) : (
        <>
          {perf && perf.totalGrades > 0 && (
            <section aria-label={t("summaryTitle")} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                  <CardContent className="flex items-center gap-3 p-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people">
                      <BarChart3 className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm text-text-muted">{t("overallAverage")}</p>
                      <p className="text-2xl font-bold text-text-primary">
                        {perf.overallAverage === null
                          ? "—"
                          : `${fmt.format(Number(perf.overallAverage))}%`}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-center gap-3 p-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people">
                      <Award className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm text-text-muted">{t("overallGpa")}</p>
                      <p className="text-2xl font-bold text-text-primary">
                        {perf.overallGpa === null ? "—" : fmt.format(Number(perf.overallGpa))}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-center gap-3 p-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people">
                      <BookOpenCheck className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm text-text-muted">{t("totalGrades")}</p>
                      <p className="text-2xl font-bold text-text-primary">
                        {fmt.format(perf.totalGrades)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {perf.subjects.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t("subjectAverages")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {perf.subjects.map((subject, index) => {
                        const name =
                          typeof subject.subject === "string"
                            ? subject.subject
                            : localizedName(subject.subject, ar);
                        const average =
                          subject.averageScore === null
                            ? null
                            : Number(subject.averageScore);
                        return (
                          <li key={`${name}-${index}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <span className="font-medium text-text-primary">{name}</span>
                              <span className="font-semibold text-text-primary">
                                {average === null ? "—" : `${fmt.format(average)}%`}
                              </span>
                            </div>
                            <div
                              className="h-2 overflow-hidden rounded-full bg-surface-secondary"
                              role="progressbar"
                              aria-valuenow={average === null ? undefined : Math.round(average)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={name}
                            >
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{
                                  width: `${average === null ? 0 : Math.min(100, Math.max(0, average))}%`,
                                }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </section>
          )}

          {grouped.length === 0 ? (
            <PortalEmpty message={t("empty")} />
          ) : (
            grouped.map(([subject, subjectGrades]) => (
              <Card key={subject}>
                <CardHeader>
                  <CardTitle className="text-lg">{subject}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-border-light">
                    {subjectGrades.map((grade) => {
                      const score = Number(grade.score);
                      const maxScore = Number(grade.maxScore);
                      const percent =
                        maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : null;
                      const label = ar && grade.gradeLabelAr ? grade.gradeLabelAr : grade.gradeLabel;
                      const remarks = ar && grade.remarksAr ? grade.remarksAr : grade.remarks;
                      const examTypeKey = (grade.examType ?? "").toLowerCase();
                      const examType = KNOWN_EXAM_TYPES.includes(examTypeKey)
                        ? tTypes(examTypeKey)
                        : examTypeKey === "final"
                          ? tTypes("exam")
                          : null;
                      return (
                        <li key={grade.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-text-primary">
                                {localizedName(grade.exam, ar) || t("unknownExam")}
                              </p>
                              <p className="text-sm text-text-muted">
                                {examType && <span>{examType}</span>}
                                {examType && grade.exam?.examDate && <span> · </span>}
                                {grade.exam?.examDate && (
                                  <span>
                                    {new Date(grade.exam.examDate).toLocaleDateString(locale)}
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {label && <Badge variant="info">{label}</Badge>}
                              <p className="text-lg font-bold text-text-primary">
                                {fmt.format(score)}
                                <span className="text-sm font-medium text-text-muted">
                                  {" / "}
                                  {fmt.format(maxScore)}
                                </span>
                                {percent !== null && (
                                  <span className="ms-2 text-sm font-semibold text-primary">
                                    {fmt.format(percent)}%
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          {percent !== null && (
                            <div
                              className="h-2 overflow-hidden rounded-full bg-surface-secondary"
                              role="progressbar"
                              aria-valuenow={Math.round(percent)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={localizedName(grade.exam, ar) || subject}
                            >
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                              />
                            </div>
                          )}
                          {remarks && <p className="text-sm text-text-muted">{remarks}</p>}
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            ))
          )}

          {totalPages > 1 && (
            <nav className="flex items-center gap-3" aria-label={t("pagesLabel")}>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                {t("previous")}
              </Button>
              <span>
                {fmt.format(page)} / {fmt.format(totalPages)}
              </span>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                {t("next")}
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
