"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AcademicYearEntity } from "@/types/academic-years";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import Badge from "@/components/ui/badge/Badge";
import { Pencil, Trash2, PlayCircle, Lock, Copy } from "lucide-react";
import { ColumnDef } from "@/components/ui/data-table/types";
import { format } from "date-fns";
import { getStatusBadgeVariant, toAppStatus } from "@/shared/ui/status-badge";

interface AcademicYearTableProps {
  data: AcademicYearEntity[];
  loading: boolean;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  onActivate?: (year: AcademicYearEntity) => void;
  onCloseYear?: (year: AcademicYearEntity) => void;
  onCopy?: (year: AcademicYearEntity) => void;
  basePath?: string;
}

export function AcademicYearTable({
  data,
  loading,
  total = 0,
  page = 1,
  limit = 10,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  onDelete,
  onActivate,
  onCloseYear,
  onCopy,
  basePath = "",
}: AcademicYearTableProps) {
  const t = useTranslations("academicYears");
  const router = useRouter();

  const getLifecycleStatus = (row: AcademicYearEntity) => {
    const status = String(row.status ?? "draft").toLowerCase();
    return ["draft", "active", "closed", "archived"].includes(status)
      ? status
      : "draft";
  };

  const columns = useMemo<ColumnDef<AcademicYearEntity>[]>(
    () => [
      {
        id: "name",
        header: t("table.name"),
        accessor: (row) => row.name,
        cell: (row) => (
          <div className="flex flex-col">
            <span className="font-medium text-text-primary">{row.name}</span>
            {row.nameAr && (
              <span className="text-xs text-text-secondary">{row.nameAr}</span>
            )}
          </div>
        ),
      },
      {
        id: "startDate",
        header: t("table.startDate"),
        accessor: (row) => row.startDate,
        cell: (row) => format(new Date(row.startDate), "MMM dd, yyyy"),
      },
      {
        id: "endDate",
        header: t("table.endDate"),
        accessor: (row) => row.endDate,
        cell: (row) => format(new Date(row.endDate), "MMM dd, yyyy"),
      },
      {
        id: "status",
        header: t("table.status"),
        cell: (row) => {
          const status = getLifecycleStatus(row);
          const appStatus =
            status === "active"
              ? "active"
              : status === "draft"
                ? "pending"
                : "archived";

          return (
            <Badge variant={getStatusBadgeVariant(toAppStatus(appStatus))}>
              {t(`status.${status}`)}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: t("table.actions"),
        align: "center",
        headerClassName: "text-center",
        cell: (row) => {
          const status = getLifecycleStatus(row);
          return (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(status === "draft" || status === "closed") && onActivate && (
              <button
                type="button"
                onClick={() => onActivate(row)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100"
              >
                <PlayCircle className="h-4 w-4" />
                {t("lifecycle.activate")}
              </button>
            )}
            {status === "active" && onCloseYear && (
              <button
                type="button"
                onClick={() => onCloseYear(row)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
              >
                <Lock className="h-4 w-4" />
                {t("lifecycle.close")}
              </button>
            )}
            {onCopy && (
              <button
                type="button"
                onClick={() => onCopy(row)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border-light bg-surface-primary px-2.5 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-tertiary"
              >
                <Copy className="h-4 w-4" />
                {t("lifecycle.copy")}
              </button>
            )}
            <DataTableActionButton
              label={t("actions.edit")}
              icon={<Pencil className="h-4 w-4" />}
              onClick={() =>
                router.push(`${basePath}/academic-years/${row.id}/edit`)
              }
            />
            <DataTableActionButton
              label={t("actions.delete")}
              tone="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => onDelete(row.id)}
            />
          </div>
          );
        },
      },
    ],
    [t, router, onDelete, onActivate, onCloseYear, onCopy, basePath],
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={{
        page,
        limit,
        total,
        totalPages,
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
