"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Lock, Globe, GraduationCap } from "lucide-react";
import type { ColumnDef } from "@/components/ui/data-table/types";
import type { TeacherNoteEntity } from "@/types/teacher-notes";

interface UseColumnsOptions {
  locale: string;
  ActionsComponent: React.ComponentType<{ note: TeacherNoteEntity }>;
}

export function useNoteColumns({ locale, ActionsComponent }: UseColumnsOptions): ColumnDef<TeacherNoteEntity>[] {
  const t = useTranslations("teacherNotes");
  const isAr = locale === "ar";

  return [
    // Student column
    {
      id: "student",
      header: t("columns.student"),
      accessor: (row) => row.studentName ?? row.studentId ?? "—",
      cell: (row) => {
        const name = isAr && row.studentNameAr ? row.studentNameAr : row.studentName;
        return (
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 flex-shrink-0 text-brand-500" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text-primary">{name ?? "—"}</p>
              {row.studentCode && <p className="text-xs text-text-muted"><bdi>{row.studentCode}</bdi></p>}
              {row.studentClassName && (
                <p className="text-xs text-text-muted">{row.studentClassName}</p>
              )}
            </div>
          </div>
        );
      },
    },

    // Note content (truncated)
    {
      id: "note",
      header: t("columns.note"),
      accessor: (row) => row.note,
      cell: (row) => (
        <p className="max-w-[260px] truncate text-sm text-text-secondary" title={row.note}>
          {row.note}
        </p>
      ),
    },

    // Teacher
    {
      id: "teacher",
      header: t("columns.teacher"),
      accessor: (row) => row.teacherName ?? "—",
      cell: (row) => {
        const name = isAr && row.teacherNameAr ? row.teacherNameAr : row.teacherName;
        return <span className="text-sm text-text-secondary">{name ?? "—"}</span>;
      },
    },

    // Privacy
    {
      id: "privacy",
      header: t("columns.privacy"),
      accessor: (row) => String(row.isPrivate),
      cell: (row) => {
        const isPrivate = row.isPrivate ?? true;
        return (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            isPrivate
              ? "bg-warning-500/10 text-warning-600"
              : "bg-success-500/10 text-success-600"
          }`}>
            {isPrivate
              ? <><Lock className="h-2.5 w-2.5" />{t("privacy.private")}</>
              : <><Globe className="h-2.5 w-2.5" />{t("privacy.public")}</>
            }
          </span>
        );
      },
    },

    // Date
    {
      id: "date",
      header: t("columns.date"),
      accessor: (row) => row.date ?? "",
      cell: (row) => (
        <span className="whitespace-nowrap text-sm text-text-muted">
          {row.date ? format(new Date(row.date), "MMM d, yyyy") : "—"}
        </span>
      ),
    },

    // Actions
    {
      id: "actions",
      header: t("columns.actions"),
      align: "center",
      headerClassName: "text-center",
      cell: (row) => <ActionsComponent note={row} />,
    },
  ];
}
