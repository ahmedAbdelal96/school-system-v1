"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, BookOpen } from "lucide-react";
import { useSubjectMaterialList } from "@/lib/api/hooks/use-subject-materials";
import { MaterialCard } from "./MaterialCard";
import type { MaterialType } from "@/types/subject-materials";

const MATERIAL_TYPES: MaterialType[] = ["PDF", "Video", "Image", "Document", "Link"];

interface StudentMaterialsViewProps {
  locale: string;
}

export function StudentMaterialsView({ locale }: StudentMaterialsViewProps) {
  const t = useTranslations("subjectMaterials");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<MaterialType | "">("");
  const [page, setPage] = useState(1);
  const limit = 12;

  const { data, isLoading } = useSubjectMaterialList({
    page,
    limit,
    search: search || undefined,
    materialType: typeFilter || undefined,
    isVisible: true,
  });

  const materials = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleTypeFilter = (type: MaterialType | "") => {
    setTypeFilter(type);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder={t("filters.search")}
            className="w-full rounded-xl border border-border-light bg-surface-elevated py-2.5 ps-9 pe-4 text-sm text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        {/* Type filter tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => handleTypeFilter("")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              typeFilter === ""
                ? "bg-brand-500 text-white"
                : "bg-surface-secondary text-text-muted hover:bg-surface-tertiary"
            }`}
          >
            {t("filters.allTypes")}
          </button>
          {MATERIAL_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => handleTypeFilter(type)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === type
                  ? "bg-brand-500 text-white"
                  : "bg-surface-secondary text-text-muted hover:bg-surface-tertiary"
              }`}
            >
              {t(`types.${type}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      {!isLoading && (
        <p className="text-xs text-text-muted">
          {t("student.showing", { count: materials.length, total })}
        </p>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl bg-surface-tertiary"
            />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-light bg-surface-elevated py-20 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-surface-secondary">
            <BookOpen className="h-7 w-7 text-text-muted" />
          </div>
          <p className="text-sm font-medium text-text-secondary">{t("student.noMaterials")}</p>
          <p className="mt-1 text-xs text-text-muted">{t("student.noMaterialsHint")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {materials.map((material) => (
            <MaterialCard key={material.id} material={material} locale={locale} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
          >
            {t("pagination.previous")}
          </button>
          <span className="text-sm text-text-muted">
            {t("pagination.pageOf", { page, total: totalPages })}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
          >
            {t("pagination.next")}
          </button>
        </div>
      )}
    </div>
  );
}
