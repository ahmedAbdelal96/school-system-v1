"use client";

import React, { useMemo, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Input from "@/components/ui/input";
import Select from "@/components/form/Select";
import Button from "@/components/ui/button/Button";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTablePagination } from "@/components/ui/data-table/DataTablePagination";
import { ListKpiBar } from "@/components/ui/kpi/ListKpiBar";
import { useBookList, useLibraryStats } from "@/lib/api/hooks/use-library";
import { useBookColumns } from "./columns";
import { BookActions } from "./BookActions";
import type { QueryBooksDto } from "@/types/library";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

interface BookListProps {
  basePath: string;
}

export function BookList({ basePath }: BookListProps) {
  const t = useTranslations("library");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [filters, setFilters] = useState<QueryBooksDto>({
    page: 1,
    limit: 10,
    sortBy: "title",
    sortOrder: "asc",
  });

  const { data, isLoading, isError } = useBookList(filters);
  const { data: stats, isLoading: statsLoading } = useLibraryStats();

  const booksPayload = (data as any)?.data ?? data;
  const statsPayload = (stats as any)?.data ?? stats;

  const books = booksPayload?.data ?? [];
  const totalItems = booksPayload?.totalItems ?? booksPayload?.meta?.total ?? 0;
  const totalPages = booksPayload?.totalPages ?? booksPayload?.meta?.totalPages ?? 1;

  const columns = useBookColumns(locale, BookActions);

  const setFilter = <K extends keyof QueryBooksDto>(key: K, val: QueryBooksDto[K]) =>
    setFilters((prev) => ({ ...prev, [key]: val, page: 1 }));

  const clearFilters = () =>
    setFilters({
      page: 1,
      limit: filters.limit,
      sortBy: "title",
      sortOrder: "asc",
    });

  const hasActiveFilters = !!(filters.search || filters.available !== undefined || filters.author || filters.isbn);

  const kpiItems = [
    { key: "total", label: t("kpi.totalBooks"), value: statsPayload?.totalBooks ?? 0, tone: "info" as const },
    { key: "available", label: t("kpi.available"), value: statsPayload?.availableBooks ?? 0, tone: "success" as const },
    { key: "borrowed", label: t("kpi.borrowed"), value: statsPayload?.borrowedBooks ?? 0, tone: "warning" as const },
    { key: "overdue", label: t("kpi.overdue"), value: statsPayload?.overdueBooks ?? 0, tone: "destructive" as const },
  ];

  const sortOptions = useMemo(
    () => [
      { value: "title", label: t("workspace.books.sort.title") },
      { value: "author", label: t("workspace.books.sort.author") },
      { value: "isbn", label: t("workspace.books.sort.isbn") },
      { value: "available", label: t("workspace.books.sort.availability") },
      { value: "createdAt", label: t("workspace.books.sort.createdAt") },
      { value: "updatedAt", label: t("workspace.books.sort.updatedAt") },
    ],
    [t],
  );

  return (
    <div className="space-y-6">
      <ListKpiBar items={kpiItems} loading={statsLoading} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="form-field w-full max-w-sm">
          <label className="form-label">{tCommon("actions.search")}</label>
          <Input
            type="text"
            placeholder={t("filters.searchBooks")}
            value={filters.search ?? ""}
            onChange={(e) => setFilter("search", e.target.value || undefined)}
          />
        </div>

        <Button
          onClick={() => router.push(`${basePath}/new`)}
          startIcon={<Plus className="h-4 w-4" />}
        >
          {t("actions.addBook")}
        </Button>
      </div>

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <Select
            label={t("filters.availability")}
            value={filters.available === undefined ? "" : String(filters.available)}
            onChange={(value) =>
              setFilter("available", value === "" ? undefined : value === "true")
            }
            options={[
              { value: "", label: t("filters.allAvailability") },
              { value: "true", label: t("availability.available") },
              { value: "false", label: t("availability.borrowed") },
            ]}
          />

          <div className="form-field">
            <label className="form-label">{t("filters.author")}</label>
            <Input
              type="text"
              value={filters.author ?? ""}
              onChange={(e) => setFilter("author", e.target.value || undefined)}
              placeholder={t("filters.authorPlaceholder")}
            />
          </div>

          <div className="form-field">
            <label className="form-label">{t("columns.isbn")}</label>
            <Input
              type="text"
              value={filters.isbn ?? ""}
              onChange={(e) => setFilter("isbn", e.target.value || undefined)}
              placeholder={t("workspace.books.isbnPlaceholder")}
            />
          </div>

          <Select
            label={t("workspace.sortBy")}
            value={filters.sortBy ?? "title"}
            onChange={(value) => setFilter("sortBy", value)}
            options={sortOptions}
          />

          <Select
            label={t("workspace.order")}
            value={filters.sortOrder ?? "asc"}
            onChange={(value) => setFilter("sortOrder", value as "asc" | "desc")}
            options={[
              { value: "asc", label: t("workspace.asc") },
              { value: "desc", label: t("workspace.desc") },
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
        data={books}
        loading={isLoading}
        error={isError ? t("errors.loadFailed") : null}
        emptyState={{ title: t("empty.noBooks") }}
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
