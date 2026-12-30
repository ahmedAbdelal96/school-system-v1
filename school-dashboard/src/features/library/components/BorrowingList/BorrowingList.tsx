"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import {
  UserCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import Input from "@/components/ui/input";
import Select from "@/components/form/Select";
import Button from "@/components/ui/button/Button";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTablePagination } from "@/components/ui/data-table/DataTablePagination";
import { useBorrowingList, useSyncOverdue } from "@/lib/api/hooks/use-library";
import { BorrowStatusBadge } from "../BorrowStatusBadge";
import { BorrowingActions } from "./BorrowingActions";
import { BorrowForm } from "../BorrowForm";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import { resolveStudentLabel, searchBookOptions, searchStudentOptions } from "@/lib/api/entity-lookups";
import type { ColumnDef } from "@/components/ui/data-table/types";
import type {
  BorrowRecordEntity,
  QueryBorrowRecordsDto,
  BorrowStatus,
} from "@/types/library";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export function BorrowingList() {
  const t = useTranslations("library");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const isAr = locale === "ar";

  // Seed filters from the URL so "school day" cards land on a filtered list.
  const searchParams = useSearchParams();
  const seededStatus = searchParams.get("status");
  const seededStudentId = searchParams.get("studentId") || undefined;
  const [filters, setFilters] = useState<QueryBorrowRecordsDto>({
    page: 1,
    limit: 10,
    sortBy: "borrowDate",
    sortOrder: "desc",
    status: (["borrowed", "returned", "overdue"] as string[]).includes(seededStatus ?? "")
      ? (seededStatus as BorrowStatus)
      : undefined,
    studentId: seededStudentId,
  });
  const [showBorrowForm, setShowBorrowForm] = useState(false);
  const [studentLabel, setStudentLabel] = useState("");
  const [bookLabel, setBookLabel] = useState("");

  useEffect(() => {
    if (!seededStudentId) return;
    let cancelled = false;
    resolveStudentLabel(seededStudentId, isAr)
      .then((label) => {
        if (!cancelled && label) setStudentLabel(label);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [seededStudentId, isAr]);

  const loadStudentOptions = useCallback(
    (search: string) => searchStudentOptions(search, isAr),
    [isAr],
  );
  const loadBookOptions = useCallback(
    (search: string) => searchBookOptions(search, isAr),
    [isAr],
  );

  const { data, isLoading, isError } = useBorrowingList(filters);
  const syncMutation = useSyncOverdue();

  const recordsPayload = (data as any)?.data ?? data;
  const records = recordsPayload?.data ?? [];
  const totalItems = recordsPayload?.totalItems ?? recordsPayload?.meta?.total ?? 0;
  const totalPages = recordsPayload?.totalPages ?? recordsPayload?.meta?.totalPages ?? 1;

  const setFilter = <K extends keyof QueryBorrowRecordsDto>(
    key: K,
    val: QueryBorrowRecordsDto[K],
  ) => setFilters((prev) => ({ ...prev, [key]: val, page: 1 }));

  const clearFilters = () => {
    setStudentLabel("");
    setBookLabel("");
    setFilters({
      page: 1,
      limit: filters.limit,
      sortBy: "borrowDate",
      sortOrder: "desc",
    });
  };

  const hasActiveFilters = !!(
    filters.search ||
    filters.status ||
    filters.studentId ||
    filters.bookId
  );

  const columns: ColumnDef<BorrowRecordEntity>[] = [
    {
      id: "student",
      header: t("columns.student"),
      accessor: (row) => row.student?.fullName ?? "-",
      cell: (row) => {
        const name =
          isAr && row.student?.nameAr ? row.student.nameAr : row.student?.fullName;
        const cls =
          isAr && row.student?.class?.nameAr
            ? row.student.class.nameAr
            : row.student?.class?.name;
        return (
          <div className="flex items-center gap-2">
            {row.student?.avatar ? (
              <img
                src={row.student.avatar}
                alt={name}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-secondary">
                <UserCircle className="h-5 w-5 text-text-muted" />
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-text-primary"><StudentNameWithCode name={name || '-'} code={row.student?.studentCode} /></p>
              {cls && <p className="text-xs text-text-muted">{cls}</p>}
            </div>
          </div>
        );
      },
    },
    {
      id: "book",
      header: t("columns.book"),
      accessor: (row) => row.book?.title ?? "-",
      cell: (row) => {
        const title = isAr && row.book?.titleAr ? row.book.titleAr : row.book?.title;
        return (
          <div>
            <p className="text-sm font-medium text-text-primary">{title ?? "-"}</p>
            <p className="text-xs font-mono text-text-muted">{row.book?.isbn}</p>
          </div>
        );
      },
    },
    {
      id: "status",
      header: t("columns.status"),
      accessor: (row) => row.status,
      cell: (row) => <BorrowStatusBadge status={row.status} />,
    },
    {
      id: "dates",
      header: t("columns.dates"),
      accessor: (row) => row.borrowDate,
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-text-muted">
          <p>
            {t("columns.borrowed")}: {row.borrowDate ? format(new Date(row.borrowDate), "MMM d, yyyy") : "-"}
          </p>
          <p>
            {t("columns.due")}: {row.expectedReturnDate ? format(new Date(row.expectedReturnDate), "MMM d, yyyy") : "-"}
          </p>
          {row.returnDate && (
            <p className="text-success-600">
              {t("columns.returned")}: {format(new Date(row.returnDate), "MMM d, yyyy")}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "fine",
      header: t("columns.fine"),
      accessor: (row) => row.fineAmount ?? 0,
      cell: (row) =>
        row.status === "overdue" && (row.fineAmount ?? 0) > 0 ? (
          <div className="flex items-center gap-1 text-error-600">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="text-sm font-semibold">{row.fineAmount?.toFixed(2)}</span>
            <span className="text-xs">({row.daysOverdue}d)</span>
          </div>
        ) : (
          <span className="text-xs text-text-muted">-</span>
        ),
    },
    {
      id: "actions",
      header: t("columns.actions"),
      align: "center",
      headerClassName: "text-center",
      cell: (row) => <BorrowingActions record={row} />,
    },
  ];

  const statusOptions = useMemo(
    () => [
      { value: "", label: t("filters.all") },
      { value: "borrowed", label: t("status.borrowed") },
      { value: "overdue", label: t("status.overdue") },
      { value: "returned", label: t("status.returned") },
    ],
    [t],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="form-field w-full max-w-sm">
          <label className="form-label">{tCommon("actions.search")}</label>
          <Input
            type="text"
            placeholder={t("filters.searchBorrowings")}
            value={filters.search ?? ""}
            onChange={(e) => setFilter("search", e.target.value || undefined)}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            startIcon={<RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />}
          >
            {t("actions.syncOverdue")}
          </Button>
          <Button onClick={() => setShowBorrowForm((v) => !v)}>
            {t("actions.borrowBook")}
          </Button>
        </div>
      </div>

      {showBorrowForm && <BorrowForm onClose={() => setShowBorrowForm(false)} />}

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <Select
            label={t("columns.status")}
            value={filters.status ?? ""}
            onChange={(value) => setFilter("status", (value || undefined) as BorrowStatus | undefined)}
            options={statusOptions}
          />

          <AsyncFilterCombobox
            label={t("workspace.borrowings.student")}
            value={filters.studentId ?? ""}
            valueLabel={studentLabel}
            placeholder={t("workspace.borrowings.allStudents")}
            searchPlaceholder={t("workspace.borrowings.studentSearch")}
            loadOptions={loadStudentOptions}
            onChange={(value, option) => {
              setStudentLabel(value ? option?.label || "" : "");
              setFilter("studentId", value || undefined);
            }}
            allowClear
          />

          <AsyncFilterCombobox
            label={t("workspace.borrowings.book")}
            value={filters.bookId ?? ""}
            valueLabel={bookLabel}
            placeholder={t("workspace.borrowings.allBooks")}
            searchPlaceholder={t("workspace.borrowings.bookSearch")}
            loadOptions={loadBookOptions}
            onChange={(value, option) => {
              setBookLabel(value ? option?.label || "" : "");
              setFilter("bookId", value || undefined);
            }}
            allowClear
          />

          <Select
            label={t("workspace.sortBy")}
            value={filters.sortBy ?? "borrowDate"}
            onChange={(value) => setFilter("sortBy", value)}
            options={[
              { value: "borrowDate", label: t("workspace.borrowings.sort.borrowDate") },
              { value: "expectedReturnDate", label: t("workspace.borrowings.sort.expectedReturnDate") },
              { value: "returnDate", label: t("workspace.borrowings.sort.returnDate") },
              { value: "status", label: t("columns.status") },
              { value: "renewCount", label: t("workspace.borrowings.sort.renewCount") },
              { value: "createdAt", label: t("workspace.borrowings.sort.createdAt") },
            ]}
          />

          <Select
            label={t("workspace.order")}
            value={filters.sortOrder ?? "desc"}
            onChange={(value) => setFilter("sortOrder", value as "asc" | "desc")}
            options={[
              { value: "desc", label: t("workspace.desc") },
              { value: "asc", label: t("workspace.asc") },
            ]}
          />

          <div className="flex items-end">
            <Button variant="outline" onClick={clearFilters} disabled={!hasActiveFilters}>
              {t("workspace.reset")}
            </Button>
          </div>
        </div>
      </section>

      <DataTable
        columns={columns}
        getRowId={(row) => row.id}
        data={records}
        loading={isLoading}
        error={isError ? t("errors.loadFailed") : null}
        emptyState={{ title: t("empty.noBorrowings") }}
      />

      <DataTablePagination
        pagination={{
          page: filters.page ?? 1,
          totalPages,
          limit: filters.limit ?? 10,
          total: totalItems,
        }}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
      />
    </div>
  );
}
