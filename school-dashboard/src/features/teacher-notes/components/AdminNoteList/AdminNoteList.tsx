"use client";

import React, { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Search, Plus, SlidersHorizontal, X, FileText } from "lucide-react";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTablePagination } from "@/components/ui/data-table/DataTablePagination";
import { ListKpiBar } from "@/components/ui/kpi/ListKpiBar";
import { useTeacherNoteList, useTeacherNoteStats } from "@/lib/api/hooks/use-teacher-notes";
import { useNoteColumns } from "./columns";
import { NoteActions } from "./NoteActions";
import { NoteForm } from "../NoteForm";
import type { QueryTeacherNotesDto } from "@/types/teacher-notes";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export function AdminNoteList() {
  const t = useTranslations("teacherNotes");
  const locale = useLocale();

  const [filters, setFilters] = useState<QueryTeacherNotesDto>({
    page: 1,
    limit: 10,
    sortBy: "date",
    sortOrder: "desc",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const { data, isLoading, isError } = useTeacherNoteList(filters);
  const { data: stats, isLoading: statsLoading } = useTeacherNoteStats();
  const notesPayload = (data as any)?.data ?? data;
  const statsPayload = (stats as any)?.data ?? stats;

  const notes = notesPayload?.data ?? [];
  const total = notesPayload?.total ?? notesPayload?.meta?.total ?? 0;
  const totalPages = Math.ceil(total / (filters.limit ?? 10));

  const columns = useNoteColumns({ locale, ActionsComponent: NoteActions });

  const setFilter = <K extends keyof QueryTeacherNotesDto>(key: K, val: QueryTeacherNotesDto[K]) => {
    setFilters((prev) => ({ ...prev, [key]: val, page: 1 }));
  };

  const clearFilters = () =>
    setFilters({ page: 1, limit: filters.limit, sortBy: "date", sortOrder: "desc" });

  const hasActiveFilters = !!(
    filters.search || filters.isPrivate !== undefined || filters.dateFrom || filters.dateTo
  );

  const kpiItems = [
    { key: "total", label: t("kpi.total"), value: statsPayload?.totalNotes ?? 0, tone: "info" as const },
    { key: "private", label: t("kpi.private"), value: statsPayload?.privateNotes ?? 0, tone: "warning" as const },
    { key: "public", label: t("kpi.public"), value: statsPayload?.publicNotes ?? 0, tone: "success" as const },
    { key: "teachers", label: t("kpi.teachers"), value: statsPayload?.notesByTeacher?.length ?? 0, tone: "default" as const },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <ListKpiBar items={kpiItems} loading={statsLoading} />

      {/* Create form panel */}
      {showCreateForm && (
        <NoteForm onClose={() => setShowCreateForm(false)} />
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder={t("filters.search")}
            value={filters.search ?? ""}
            onChange={(e) => setFilter("search", e.target.value || undefined)}
            className="w-full rounded-xl border border-border-light bg-surface-elevated py-2.5 ps-9 pe-4 text-sm text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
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
          </button>

          <button
            onClick={() => { setShowCreateForm((v) => !v); setShowFilters(false); }}
            className="flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600"
          >
            <Plus className="h-4 w-4" />
            {t("actions.new")}
          </button>
        </div>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-border-light bg-surface-elevated p-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Privacy filter */}
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t("filters.privacy")}
            </label>
            <select
              value={filters.isPrivate === undefined ? "" : String(filters.isPrivate)}
              onChange={(e) =>
                setFilter(
                  "isPrivate",
                  e.target.value === "" ? undefined : e.target.value === "true",
                )
              }
              className="w-full rounded-lg border border-border-light bg-surface-elevated px-3 py-2 text-sm text-text-primary focus:border-brand-500 focus:outline-none"
            >
              <option value="">{t("filters.allPrivacy")}</option>
              <option value="true">{t("privacy.private")}</option>
              <option value="false">{t("privacy.public")}</option>
            </select>
          </div>

          {/* Date from */}
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t("filters.dateFrom")}
            </label>
            <input
              type="date"
              value={filters.dateFrom ?? ""}
              onChange={(e) => setFilter("dateFrom", e.target.value || undefined)}
              className="w-full rounded-lg border border-border-light bg-surface-elevated px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          {/* Date to */}
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t("filters.dateTo")}
            </label>
            <input
              type="date"
              value={filters.dateTo ?? ""}
              onChange={(e) => setFilter("dateTo", e.target.value || undefined)}
              className="w-full rounded-lg border border-border-light bg-surface-elevated px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          {/* Sort */}
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t("filters.sortBy")}
            </label>
            <select
              value={`${filters.sortBy ?? "date"}-${filters.sortOrder ?? "desc"}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split("-");
                setFilter("sortBy", by as QueryTeacherNotesDto["sortBy"]);
                setFilter("sortOrder", order as "asc" | "desc");
              }}
              className="w-full rounded-lg border border-border-light bg-surface-elevated px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="date-desc">{t("filters.newestFirst")}</option>
              <option value="date-asc">{t("filters.oldestFirst")}</option>
              <option value="studentName-asc">{t("filters.byStudent")}</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 self-end rounded-lg border border-border-light px-3 py-2 text-sm text-text-muted hover:bg-surface-secondary sm:col-span-2 lg:col-span-4"
            >
              <X className="h-3.5 w-3.5" />
              {t("filters.clear")}
            </button>
          )}
        </div>
      )}

      {/* Monthly activity — quick glance */}
      {statsPayload?.notesByMonth && Object.keys(statsPayload.notesByMonth).length > 0 && (
        <MonthlyActivity notesByMonth={statsPayload.notesByMonth} label={t("stats.monthlyActivity")} />
      )}

      {/* Table */}
      <DataTable
        columns={columns as any}
        getRowId={(row) => row.id}
        data={notes}
        loading={isLoading}
        error={isError ? t("errors.loadFailed") : null}
        emptyState={{
          title: t("empty.noNotes"),
          description: undefined,
        }}
      />

      <DataTablePagination
        pagination={{
          page: filters.page ?? 1,
          totalPages,
          limit: filters.limit ?? 10,
          total,
        }}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
      />
    </div>
  );
}

// ─── Monthly activity mini-bar chart ─────────────────────────────────────

function MonthlyActivity({ notesByMonth, label }: { notesByMonth: Record<string, number>; label: string }) {
  const entries = Object.entries(notesByMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6); // last 6 months

  const max = Math.max(...entries.map(([, v]) => v), 1);

  return (
    <div className="flex items-end gap-2 rounded-xl border border-border-light bg-surface-elevated px-4 py-3">
      <span className="me-2 flex-shrink-0 text-xs font-medium text-text-muted">{label}:</span>
      {entries.map(([month, count]) => (
        <div key={month} className="flex flex-col items-center gap-1">
          <span className="text-[10px] font-bold text-brand-500">{count}</span>
          <div
            className="w-6 rounded-sm bg-brand-500/40 transition-all"
            style={{ height: `${Math.max(4, (count / max) * 32)}px` }}
          />
          <span className="text-[9px] text-text-muted">
            {month.slice(5)} {/* show MM part */}
          </span>
        </div>
      ))}
    </div>
  );
}
