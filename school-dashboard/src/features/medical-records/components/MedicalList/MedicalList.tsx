"use client";

import React, { useCallback, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Search, Plus, SlidersHorizontal, X } from "lucide-react";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTablePagination } from "@/components/ui/data-table/DataTablePagination";
import { ListKpiBar } from "@/components/ui/kpi/ListKpiBar";
import { useMedicalRecordList, useMedicalStats } from "@/lib/api/hooks/use-medical-records";
import { useMedicalColumns } from "./columns";
import { MedicalActions } from "./MedicalActions";
import type { QueryMedicalRecordsDto } from "@/types/medical-records";
import Input from "@/components/ui/input";
import Select from "@/components/form/Select";
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import { searchStudentOptions } from "@/lib/api/entity-lookups";

interface MedicalListProps {
  /** Prefix used for edit links, e.g. "/en/admin/medical-records" */
  basePath: string;
  /** If true, hide the New Record button (e.g. read-only views) */
  readOnly?: boolean;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export function MedicalList({ basePath, readOnly = false }: MedicalListProps) {
  const t = useTranslations("medicalRecords");
  const locale = useLocale();
  const router = useRouter();

  const [filters, setFilters] = useState<QueryMedicalRecordsDto>({
    page: 1,
    limit: 10,
    sortBy: "date",
    sortOrder: "desc",
  });
  const [showFilters, setShowFilters] = useState(false);

  const [studentLabel, setStudentLabel] = useState("");
  const { data, isLoading, isError } = useMedicalRecordList(filters);
  const { data: stats, isLoading: statsLoading } = useMedicalStats();

  const recordsPayload = (data as any)?.data ?? data;
  const statsPayload = (stats as any)?.data ?? stats;

  const records = recordsPayload?.data ?? [];

  const loadStudentOptions = useCallback(
    (search: string) => searchStudentOptions(search, locale === "ar"),
    [locale],
  );
  const totalItems = recordsPayload?.totalItems ?? recordsPayload?.meta?.total ?? 0;
  const totalPages = recordsPayload?.totalPages ?? recordsPayload?.meta?.totalPages ?? 1;

  const columns = useMedicalColumns({ locale, ActionsComponent: MedicalActions });

  const setFilter = <K extends keyof QueryMedicalRecordsDto>(key: K, value: QueryMedicalRecordsDto[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const clearFilters = () => {
    setStudentLabel("");
    setFilters({
      page: 1,
      limit: filters.limit,
      sortBy: "date",
      sortOrder: "desc",
    });
  };

  const hasActiveFilters = !!(
    filters.search ||
    filters.startDate ||
    filters.endDate ||
    filters.doctorName ||
    filters.studentId ||
    (filters.sortBy && filters.sortBy !== "date")
  );

  const kpiItems = [
    {
      key: "total",
      label: t("kpi.total"),
      value: statsPayload?.totalRecords ?? 0,
      tone: "info" as const,
    },
    {
      key: "students",
      label: t("kpi.students"),
      value: statsPayload?.studentsWithRecords ?? 0,
      tone: "success" as const,
    },
    {
      key: "thisMonth",
      label: t("kpi.thisMonth"),
      value: statsPayload?.recordsThisMonth ?? 0,
      tone: "default" as const,
    },
    {
      key: "emergency",
      label: t("kpi.emergency"),
      value: statsPayload?.emergencyCases ?? "—",
      tone: "destructive" as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <ListKpiBar items={kpiItems} loading={statsLoading} />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            type="text"
            placeholder={t("filters.search")}
            value={filters.search ?? ""}
            onChange={(e) => setFilter("search", e.target.value || undefined)}
            className="ps-9"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Filters toggle */}
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
              showFilters || hasActiveFilters
                ? "border-brand-500 bg-brand-500/10 text-brand-600"
                : "border-border-light bg-surface-elevated text-text-secondary hover:bg-surface-secondary"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {t("filters.filters")}
            {hasActiveFilters && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-[10px] font-bold text-white">
                !
              </span>
            )}
          </button>

          {/* New record button */}
          {!readOnly && (
            <button
              onClick={() => router.push(`${basePath}/new`)}
              className="flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600"
            >
              <Plus className="h-4 w-4" />
              {t("actions.new")}
            </button>
          )}
        </div>
      </div>

      {/* Advanced filters panel */}
      {showFilters && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-border-light bg-surface-elevated p-4 sm:grid-cols-2 xl:grid-cols-5">
          <AsyncFilterCombobox
            label={t("filters.student")}
            value={filters.studentId ?? ""}
            valueLabel={studentLabel}
            placeholder={t("filters.allStudents")}
            searchPlaceholder={t("filters.studentSearch")}
            loadOptions={loadStudentOptions}
            onChange={(value, option) => {
              setStudentLabel(value ? option?.label || "" : "");
              setFilter("studentId", value || undefined);
            }}
            allowClear
          />

          {/* Start date */}
          <div className="form-field">
            <label className="form-label">{t("filters.startDate")}</label>
            <Input
              type="date"
              value={filters.startDate ?? ""}
              onChange={(e) => setFilter("startDate", e.target.value || undefined)}
            />
          </div>

          {/* End date */}
          <div className="form-field">
            <label className="form-label">{t("filters.endDate")}</label>
            <Input
              type="date"
              value={filters.endDate ?? ""}
              onChange={(e) => setFilter("endDate", e.target.value || undefined)}
            />
          </div>

          {/* Doctor filter */}
          <div className="form-field">
            <label className="form-label">{t("filters.doctor")}</label>
            <Input
              type="text"
              value={filters.doctorName ?? ""}
              onChange={(e) => setFilter("doctorName", e.target.value || undefined)}
              placeholder={t("filters.doctorPlaceholder")}
            />
          </div>

          <Select
            label={t("filters.sortBy")}
            value={filters.sortBy ?? "date"}
            onChange={(value) =>
              setFilter("sortBy", value as QueryMedicalRecordsDto["sortBy"])
            }
            options={[
              { value: "date", label: t("columns.date") },
              { value: "diagnosis", label: t("columns.diagnosis") },
              { value: "doctorName", label: t("columns.doctor") },
              { value: "createdAt", label: t("filters.createdDate") },
            ]}
          />

          {/* Sort */}
          <Select
            label={t("filters.sortOrder")}
            value={filters.sortOrder ?? "desc"}
            onChange={(value) =>
              setFilter("sortOrder", value as QueryMedicalRecordsDto["sortOrder"])
            }
            options={[
              { value: "desc", label: t("filters.newest") },
              { value: "asc", label: t("filters.oldest") },
            ]}
          />

          {/* Clear */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 self-end rounded-lg border border-border-light px-3 py-2 text-sm text-text-muted hover:bg-surface-secondary sm:col-span-2 xl:col-span-5"
            >
              <X className="h-3.5 w-3.5" />
              {t("filters.clear")}
            </button>
          )}
        </div>
      )}

      {/* Common diagnoses banner (from stats) */}
      {statsPayload?.commonDiagnoses && statsPayload.commonDiagnoses.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-info-500/20 bg-info-500/5 px-4 py-3">
          <span className="text-xs font-medium text-info-600">{t("stats.commonDiagnoses")}:</span>
          {statsPayload.commonDiagnoses.slice(0, 5).map((item: any) => (
            <button
              key={item.diagnosis}
              onClick={() => setFilter("search", item.diagnosis)}
              className="inline-flex items-center gap-1 rounded-full bg-info-500/15 px-2.5 py-0.5 text-xs font-medium text-info-700 transition-colors hover:bg-info-500/25"
            >
              {item.diagnosis}
              <span className="text-info-500">({item.count})</span>
            </button>
          ))}
        </div>
      )}

      {/* Table */}
      <DataTable
        columns={columns}
        getRowId={(row) => row.id}
        data={records}
        loading={isLoading}
        error={isError ? t("errors.loadFailed") : null}
        emptyState={{
          title: t("empty.noRecords"),
          description: undefined,
        }}
      />

      {/* Pagination */}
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
