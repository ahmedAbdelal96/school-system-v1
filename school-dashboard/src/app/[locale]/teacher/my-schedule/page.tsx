"use client";

import React from "react";
import { useLocale } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useTeacherTimetable } from "@/lib/api/hooks/use-timetables";
import httpClient from "@/lib/api/http-client";
import type { TeacherEntity } from "@/types/teachers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Clock, BookOpen, GraduationCap } from "lucide-react";
import type { TimetableEntity } from "@/types/timetable";

const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_AR = ["Ø§Ù„Ø£Ø­Ø¯", "Ø§Ù„Ø§Ø«Ù†ÙŠÙ†", "Ø§Ù„Ø«Ù„Ø§Ø«Ø§Ø¡", "Ø§Ù„Ø£Ø±Ø¨Ø¹Ø§Ø¡", "Ø§Ù„Ø®Ù…ÙŠØ³", "Ø§Ù„Ø¬Ù…Ø¹Ø©", "Ø§Ù„Ø³Ø¨Øª"];

const DAY_COLORS = [
  "bg-blue-50 border-blue-200 dark:bg-blue-500/10",
  "bg-primary/5 border-primary/20",
  "bg-success-50 border-success-200 dark:bg-success-500/10",
  "bg-purple-50 border-purple-200 dark:bg-purple-500/10",
  "bg-warning-50 border-warning-200 dark:bg-warning-500/10",
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Hook to get current teacher record
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function useCurrentTeacher(userId: string | undefined) {
  return useQuery({
    queryKey: ["teachers", "current-user", userId],
    queryFn: async () => {
      const res = await httpClient.get<{ success: boolean; data: TeacherEntity }>(
        `/teachers/user/${userId}/school/current`,
      );
      return res.data?.data ?? res.data;
    },
    enabled: !!userId,
  });
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Slot Card
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SlotCard({ slot, locale, colorClass }: { slot: TimetableEntity; locale: string; colorClass: string }) {
  const subject = locale === "ar"
    ? slot.subject?.nameAr ?? slot.subject?.name ?? slot.subjectName ?? "â€”"
    : slot.subject?.name ?? slot.subjectName ?? "â€”";
  const className = locale === "ar"
    ? slot.class?.nameAr ?? slot.class?.name ?? slot.className ?? "â€”"
    : slot.class?.name ?? slot.className ?? "â€”";
  const start = slot.startTime?.slice(0, 5) ?? "";
  const end = slot.endTime?.slice(0, 5) ?? "";

  return (
    <div className={`rounded-xl border p-3 ${colorClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
            <p className="truncate text-sm font-semibold text-text-primary">{subject}</p>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-text-muted">
            <GraduationCap className="h-3 w-3" />
            <span>{className}</span>
          </div>
        </div>
        {start && end && (
          <div className="flex items-center gap-1 text-xs font-medium text-text-secondary whitespace-nowrap">
            <Clock className="h-3 w-3" />
            {start} â€“ {end}
          </div>
        )}
      </div>
      {slot.location && (
        <p className="mt-1.5 text-xs text-text-muted">
          {locale === "ar" ? "Ø§Ù„Ù‚Ø§Ø¹Ø©: " : "Room: "}
          {slot.location}
        </p>
      )}
    </div>
  );
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Page
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function TeacherSchedulePage() {
  const locale = useLocale();
  const { user } = useAuth();

  const { data: teacherRecord, isLoading: teacherLoading } = useCurrentTeacher(user?.id);
  const teacherId = (teacherRecord as any)?.id ?? "";

  const { data: timetableData, isLoading: ttLoading } = useTeacherTimetable(teacherId);
  const slots: TimetableEntity[] = Array.isArray(timetableData)
    ? timetableData
    : (timetableData as any)?.data ?? [];

  const isLoading = teacherLoading || ttLoading;

  // Group by day
  const grouped = DAYS_EN.reduce<Record<string, TimetableEntity[]>>((acc, day) => {
    acc[day] = slots
      .filter((s) => s.dayOfWeek?.toUpperCase() === day.toUpperCase())
      .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
    return acc;
  }, {});

  // Only show days that have slots (or all work days if empty)
  const activeDays = DAYS_EN.filter((d, i) => i >= 0 && i <= 4); // Monâ€“Fri typically

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <CalendarDays className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {locale === "ar" ? "Ø¬Ø¯ÙˆÙ„ÙŠ Ø§Ù„Ø£Ø³Ø¨ÙˆØ¹ÙŠ" : "My Weekly Schedule"}
          </h1>
          <p className="text-sm text-text-secondary">
            {locale === "ar"
              ? `${slots.length} Ø­ØµØ© Ù‡Ø°Ø§ Ø§Ù„Ø£Ø³Ø¨ÙˆØ¹`
              : `${slots.length} periods this week`}
          </p>
        </div>
      </div>

      {slots.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-20 text-center">
          <CalendarDays className="mb-3 h-10 w-10 text-text-muted opacity-40" />
          <p className="font-medium text-text-primary">
            {locale === "ar" ? "Ù„Ø§ ÙŠÙˆØ¬Ø¯ Ø¬Ø¯ÙˆÙ„ Ø­ØªÙ‰ Ø§Ù„Ø¢Ù†" : "No schedule yet"}
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {locale === "ar"
              ? "Ø³ÙŠØ¸Ù‡Ø± Ø¬Ø¯ÙˆÙ„Ùƒ Ù‡Ù†Ø§ Ø¹Ù†Ø¯ Ø¥Ù†Ø´Ø§Ø¦Ù‡ Ù…Ù† Ø§Ù„Ø¥Ø¯Ø§Ø±Ø©"
              : "Your schedule will appear here once set by administration"}
          </p>
        </div>
      ) : (
        /* Weekly Grid */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {activeDays.map((day, idx) => {
            const daySlots = grouped[day] ?? [];
            const dayLabel = locale === "ar" ? DAYS_AR[idx] : day;
            const colorClass = DAY_COLORS[idx % DAY_COLORS.length];

            return (
              <Card key={day} className="shadow-theme-xs">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>{dayLabel}</span>
                    {daySlots.length > 0 && (
                      <Badge variant="light" size="sm" color="primary">
                        {daySlots.length}
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {daySlots.length === 0 ? (
                    <p className="py-4 text-center text-xs text-text-muted">
                      {locale === "ar" ? "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø­ØµØµ" : "No classes"}
                    </p>
                  ) : (
                    daySlots.map((slot) => (
                      <SlotCard key={slot.id} slot={slot} locale={locale} colorClass={colorClass} />
                    ))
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

