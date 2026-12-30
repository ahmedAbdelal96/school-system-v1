"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Clock, MapPin, User } from "lucide-react";
import httpClient from "@/lib/api/http-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PortalEmpty, PortalError, PortalHeader, PortalSkeleton } from "./portal-states";

type TimetableEntry = {
  id: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: { name: string; nameAr: string | null } | null;
  teacherName: string | null;
  location: string | null;
};

type TimetableDay = {
  dayOfWeek: string;
  entries: TimetableEntry[];
};

type TimetableResponse = {
  data: {
    class: { id: string; name: string; nameAr: string | null } | null;
    academicYear: string | number | null;
    term: string | number | null;
    days: TimetableDay[];
  };
};

const WEEK_ORDER = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/**
 * Weekly class timetable shared by the student screen and the parent's
 * per-child screen. Today's lessons come first, then the rest of the week.
 */
export function TimetableView({
  endpoint,
  queryKey,
  variant,
}: {
  endpoint: string;
  queryKey: string[];
  variant: "student" | "parent";
}) {
  const locale = useLocale();
  const ar = locale === "ar";
  const t = useTranslations("timetables.portal");
  const tDays = useTranslations("timetables.grid.days");

  const query = useQuery({
    queryKey,
    queryFn: async () => (await httpClient.get<TimetableResponse>(endpoint)).data.data,
  });

  const todayName = useMemo(
    () => new Date().toLocaleDateString("en-US", { weekday: "long" }),
    [],
  );

  const { today, restOfWeek, hasAnyEntries } = useMemo(() => {
    const days = [...(query.data?.days ?? [])].sort(
      (a, b) => WEEK_ORDER.indexOf(a.dayOfWeek) - WEEK_ORDER.indexOf(b.dayOfWeek),
    );
    for (const day of days) {
      day.entries = [...day.entries].sort((a, b) => a.periodNumber - b.periodNumber);
    }
    return {
      today: days.find((day) => day.dayOfWeek === todayName) ?? null,
      restOfWeek: days.filter((day) => day.dayOfWeek !== todayName),
      hasAnyEntries: days.some((day) => day.entries.length > 0),
    };
  }, [query.data, todayName]);

  const formatTime = (value: string) => {
    const [hours, minutes] = value.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  };

  const dayLabel = (dayOfWeek: string) =>
    WEEK_ORDER.includes(dayOfWeek) ? tDays(dayOfWeek) : dayOfWeek;

  const renderEntries = (entries: TimetableEntry[]) => (
    <ul className="divide-y divide-border-light">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
          <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people">
            <span className="text-[10px] leading-none">{t("period")}</span>
            <span className="text-base font-bold leading-tight">
              {entry.periodNumber.toLocaleString(locale)}
            </span>
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold text-text-primary">
              {entry.subject
                ? ar && entry.subject.nameAr
                  ? entry.subject.nameAr
                  : entry.subject.name
                : t("noSubject")}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4" aria-hidden />
                {formatTime(entry.startTime)} – {formatTime(entry.endTime)}
              </span>
              {entry.teacherName && (
                <span className="inline-flex items-center gap-1">
                  <User className="h-4 w-4" aria-hidden />
                  {entry.teacherName}
                </span>
              )}
              {entry.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" aria-hidden />
                  {entry.location}
                </span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );

  const data = query.data;
  const className = data?.class
    ? ar && data.class.nameAr
      ? data.class.nameAr
      : data.class.name
    : null;
  const metaParts = [
    className ? `${t("classLabel")}: ${className}` : null,
    data?.academicYear ? `${t("academicYear")}: ${data.academicYear}` : null,
    data?.term ? `${t("term")}: ${data.term}` : null,
  ].filter(Boolean);

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <PortalHeader
        title={variant === "student" ? t("studentTitle") : t("parentTitle")}
        subtitle={metaParts.length > 0 ? metaParts.join(" · ") : t("subtitle")}
      />

      {query.isLoading ? (
        <PortalSkeleton label={t("loading")} />
      ) : query.isError ? (
        <PortalError
          message={t("loadError")}
          retryLabel={t("retry")}
          onRetry={() => void query.refetch()}
        />
      ) : !data?.class || !hasAnyEntries ? (
        <PortalEmpty message={t("empty")} />
      ) : (
        <>
          <Card className="border-domain-people-border">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                {t("todayTitle", { day: dayLabel(todayName) })}
                <Badge variant="info">{t("todayBadge")}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {today && today.entries.length > 0 ? (
                renderEntries(today.entries)
              ) : (
                <p className="py-2 text-text-muted">{t("noLessonsToday")}</p>
              )}
            </CardContent>
          </Card>

          {restOfWeek.length > 0 && (
            <section aria-label={t("weekTitle")} className="space-y-4">
              <h2 className="text-lg font-bold text-text-primary">{t("weekTitle")}</h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {restOfWeek.map((day) => (
                  <Card key={day.dayOfWeek}>
                    <CardHeader>
                      <CardTitle className="text-base">{dayLabel(day.dayOfWeek)}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {day.entries.length > 0 ? (
                        renderEntries(day.entries)
                      ) : (
                        <p className="py-2 text-sm text-text-muted">{t("noLessonsDay")}</p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
