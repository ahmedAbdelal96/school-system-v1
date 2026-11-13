"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { BookOpen } from "lucide-react";
import type { ColumnDef } from "@/components/ui/data-table/types";
import type { BookEntity } from "@/types/library";
import { AvailabilityBadge } from "../BorrowStatusBadge";

export function useBookColumns(
  locale: string,
  ActionsComponent: React.ComponentType<{ book: BookEntity }>,
): ColumnDef<BookEntity>[] {
  const t = useTranslations("library");
  const isAr = locale === "ar";

  return [
    {
      id: "book",
      header: t("columns.book"),
      accessor: (row) => row.title,
      cell: (row) => {
        const title = isAr && row.titleAr ? row.titleAr : row.title;
        const subtitle = isAr ? row.title : row.titleAr;
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-brand-500/10">
              <BookOpen className="h-4 w-4 text-brand-500" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text-primary">{title}</p>
              {subtitle && (
                <p className="truncate text-xs text-text-muted" dir={isAr ? "ltr" : "rtl"}>{subtitle}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "author",
      header: t("columns.author"),
      accessor: (row) => row.author ?? "—",
      cell: (row) => {
        const name = isAr && row.authorAr ? row.authorAr : row.author;
        return <span className="text-sm text-text-secondary">{name ?? "—"}</span>;
      },
    },
    {
      id: "isbn",
      header: t("columns.isbn"),
      accessor: (row) => row.isbn,
      cell: (row) => (
        <span className="font-mono text-xs text-text-muted">{row.isbn}</span>
      ),
    },
    {
      id: "borrowCount",
      header: t("columns.borrowCount"),
      accessor: (row) => row.borrowCount ?? 0,
      cell: (row) => (
        <span className="text-sm font-medium text-text-secondary">
          {(row.borrowCount ?? 0).toLocaleString()}
        </span>
      ),
    },
    {
      id: "availability",
      header: t("columns.availability"),
      accessor: (row) => String(row.available),
      cell: (row) => <AvailabilityBadge available={row.available} />,
    },
    {
      id: "actions",
      header: t("columns.actions"),
      align: "center",
      headerClassName: "text-center",
      cell: (row) => <ActionsComponent book={row} />,
    },
  ];
}
