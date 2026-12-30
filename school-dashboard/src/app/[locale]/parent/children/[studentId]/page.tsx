"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { notFound } from "next/navigation";
import { useChildOverview } from "@/lib/api/hooks/use-parents";
import { StudentProfileHeader } from "@/features/parent-dashboard/components/profile/StudentProfileHeader";
import { StudentInfoCard } from "@/features/parent-dashboard/components/profile/StudentInfoCard";
import { RecentGradesWidget } from "@/features/parent-dashboard/components/widgets/RecentGradesWidget";
import { UpcomingExamsWidget } from "@/features/parent-dashboard/components/widgets/UpcomingExamsWidget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import { BookOpen, GraduationCap, Users, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface PageProps {
  params: Promise<{
    locale: string;
    studentId: string;
  }>;
}

export default function ChildProfilePage({ params }: PageProps) {
  const { studentId } = React.use(params);
  const { data: student, isLoading, error } = useChildOverview(studentId);
  const t = useTranslations("parents");
  const tTimetable = useTranslations("timetables.portal");
  const tAnnouncements = useTranslations("announcements.portal");
  const locale = useLocale();

  const relationshipLabel = student?.relationship
    ? (() => {
        const key = student.relationship.toLowerCase() as "father" | "mother" | "guardian";
        try {
          return t(key);
        } catch {
          return student.relationship;
        }
      })()
    : "-";

  const statusKey = student?.status?.toLowerCase() || "";
  const statusLabel =
    statusKey === "active"
      ? t("active")
      : statusKey === "inactive"
        ? t("inactive")
        : student?.status || "-";

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-border-light bg-surface-elevated p-6 text-center shadow-theme-xs">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-error-500" />
          <h2 className="text-lg font-semibold text-text-primary">{t("loadError")}</h2>
          <p className="mt-2 text-sm text-text-secondary">{t("loadError")}</p>
        </div>
      </div>
    );
  }

  if (!student) {
    notFound();
  }

  return (
    <div className="space-y-6 p-6">
      <StudentProfileHeader student={student} />
      <div className="flex flex-wrap gap-3">
        <Link href={`/${locale}/parent/children/${studentId}/homework`} className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-elevated px-4 font-semibold text-primary">{locale === "ar" ? "واجبات الطالب" : "Student homework"}</Link>
        <Link href={`/${locale}/parent/children/${studentId}/timetable`} className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-elevated px-4 font-semibold text-primary">{tTimetable("parentTitle")}</Link>
        <Link href={`/${locale}/parent/announcements`} className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-elevated px-4 font-semibold text-primary">{tAnnouncements("title")}</Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <StudentInfoCard student={student} />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="h-5 w-5 text-accent" />
                {t("academicOverview")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-surface-secondary p-3">
                <div className="rounded-full bg-success-100 p-2">
                  <BookOpen className="h-4 w-4 text-success-600" />
                </div>
                <div>
                  <p className="text-xs text-text-muted">{t("attendanceRate")}</p>
                  <p className="text-sm font-bold text-text-primary">{student.attendanceRate}%</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg bg-surface-secondary p-3">
                <div className="rounded-full bg-primary-100 p-2">
                  <Users className="h-4 w-4 text-primary-600" />
                </div>
                <div>
                  <p className="text-xs text-text-muted">{t("relationship")}</p>
                  <p className="text-sm font-bold text-text-primary">{relationshipLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg bg-surface-secondary p-3">
                <div className="rounded-full bg-warning-100 p-2">
                  <GraduationCap className="h-4 w-4 text-warning-600" />
                </div>
                <div>
                  <p className="text-xs text-text-muted">{t("status")}</p>
                  <p className="text-sm font-bold text-text-primary">{statusLabel}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <RecentGradesWidget />
            <UpcomingExamsWidget />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-48 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
