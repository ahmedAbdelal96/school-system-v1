"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useSubjectMaterialList, useSchoolMaterialStats } from "@/lib/api/hooks/use-subject-materials";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { useMaterialColumns } from "./columns";
import { MaterialActions } from "./MaterialActions";
import { ListKpiBar } from "@/components/ui/kpi/ListKpiBar";
import Button from "@/components/ui/button/Button";
import Input from "@/components/ui/input";
import Select from "@/components/form/Select";
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import type { QuerySubjectMaterialsDto, MaterialType } from "@/types/subject-materials";
import { subjectsApi } from "@/lib/api/subjects";
import { teachersApi } from "@/lib/api/teachers";
import type { ComboboxOption } from "@/components/ui/searchable-combobox";

const MATERIAL_TYPES: MaterialType[] = ["Link", "PDF", "Image", "Video", "Document"];

export function MaterialList() {
  const t = useTranslations("subjectMaterials");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const isAr = locale === "ar";

  const [filters, setFilters] = useState<QuerySubjectMaterialsDto>({
    page: 1,
    limit: 10,
    sortBy: "uploadedAt",
    sortOrder: "desc",
  });
  const [subjectLabel, setSubjectLabel] = useState("");
  const [teacherLabel, setTeacherLabel] = useState("");

  const { data, isLoading } = useSubjectMaterialList(filters);
  const { data: stats, isLoading: statsLoading } = useSchoolMaterialStats();

  const materialsPayload = (data as any)?.data ?? data;
  const statsPayload = (stats as any)?.data ?? stats;

  const materials = materialsPayload?.data ?? [];

  const setFilter = <K extends keyof QuerySubjectMaterialsDto>(key: K, value: QuerySubjectMaterialsDto[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));

  const clearFilters = () => {
    setSubjectLabel("");
    setTeacherLabel("");
    setFilters((prev) => ({
      page: 1,
      limit: prev.limit,
      sortBy: "uploadedAt",
      sortOrder: "desc",
    }));
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.subjectId ||
      filters.teacherId ||
      filters.materialType ||
      filters.isVisible !== undefined,
  );

  const columns = useMaterialColumns(locale, (props) => (
    <MaterialActions {...props} basePath="/admin/academics/subject-materials" />
  ));

  const kpis = [
    { key: "total", label: t("kpis.total"), value: statsPayload?.totalMaterials ?? 0, tone: "default" as const },
    { key: "visible", label: t("kpis.visible"), value: statsPayload?.visibleMaterials ?? 0, tone: "success" as const },
    { key: "hidden", label: t("kpis.hidden"), value: statsPayload?.hiddenMaterials ?? 0, tone: "warning" as const },
    { key: "views", label: t("kpis.totalViews"), value: (statsPayload?.totalViews ?? 0).toLocaleString(), tone: "info" as const },
    { key: "downloads", label: t("kpis.totalDownloads"), value: (statsPayload?.totalDownloads ?? 0).toLocaleString(), tone: "info" as const },
  ];

  const loadSubjectOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await subjectsApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        sortBy: "name",
        sortOrder: "asc",
      });

      return (response.data.data || []).map((subject: any) => ({
        value: subject.id,
        label: isAr ? subject.nameAr || subject.name : subject.name,
      }));
    },
    [isAr],
  );

  const loadTeacherOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await teachersApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        sortBy: "fullName",
        sortOrder: "asc",
        status: "active",
      });

      return (response.data.data || []).map((teacher: any) => ({
        value: teacher.id,
        label: isAr
          ? teacher.users?.nameAr || teacher.users?.fullName || "-"
          : teacher.users?.fullName || "-",
      }));
    },
    [isAr],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">{t("list.title")}</h1>
          <p className="mt-0.5 text-sm text-text-muted">{t("list.subtitle")}</p>
        </div>
        <Link href={`/${locale}/admin/academics/subject-materials/new`}>
          <Button size="sm">
            <Plus className="me-1.5 h-4 w-4" />
            {t("list.addNew")}
          </Button>
        </Link>
      </div>

      <ListKpiBar items={kpis} loading={statsLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon("actions.search")}</label>
            <Input
              type="text"
              value={filters.search ?? ""}
              onChange={(e) => setFilter("search", e.target.value || undefined)}
              placeholder={t("filters.search")}
            />
          </div>

          <AsyncFilterCombobox
            label={t("columns.subject")}
            value={filters.subjectId ?? ""}
            valueLabel={subjectLabel}
            placeholder={t("filters.allTypes")}
            searchPlaceholder={t("filters.search")}
            loadOptions={loadSubjectOptions}
            onChange={(value, option) => {
              setSubjectLabel(value ? option?.label || "" : "");
              setFilter("subjectId", value || undefined);
            }}
            allowClear
          />

          <AsyncFilterCombobox
            label={t("columns.teacher")}
            value={filters.teacherId ?? ""}
            valueLabel={teacherLabel}
            placeholder={t("filters.allTypes")}
            searchPlaceholder={t("filters.search")}
            loadOptions={loadTeacherOptions}
            onChange={(value, option) => {
              setTeacherLabel(value ? option?.label || "" : "");
              setFilter("teacherId", value || undefined);
            }}
            allowClear
          />

          <Select
            label={t("columns.type")}
            value={filters.materialType ?? ""}
            onChange={(value) => setFilter("materialType", (value || undefined) as MaterialType | undefined)}
            options={[
              { value: "", label: t("filters.allTypes") },
              ...MATERIAL_TYPES.map((type) => ({ value: type, label: t(`types.${type}`) })),
            ]}
          />

          <Select
            label={t("columns.visibility")}
            value={filters.isVisible === undefined ? "" : String(filters.isVisible)}
            onChange={(value) => setFilter("isVisible", value === "" ? undefined : value === "true")}
            options={[
              { value: "", label: t("filters.allVisibility") },
              { value: "true", label: t("visible") },
              { value: "false", label: t("hidden") },
            ]}
          />

          <Select
            label={t("filters.sortBy")}
            value={`${filters.sortBy ?? "uploadedAt"}_${filters.sortOrder ?? "desc"}`}
            onChange={(value) => {
              const [sortBy, sortOrder] = value.split("_") as [QuerySubjectMaterialsDto["sortBy"], "asc" | "desc"];
              setFilters((prev) => ({
                ...prev,
                sortBy: sortBy ?? "uploadedAt",
                sortOrder: sortOrder ?? "desc",
                page: 1,
              }));
            }}
            options={[
              { value: "uploadedAt_desc", label: t("filters.newestFirst") },
              { value: "uploadedAt_asc", label: t("filters.oldestFirst") },
              { value: "viewCount_desc", label: t("filters.mostViewed") },
              { value: "downloadCount_desc", label: t("filters.mostDownloaded") },
              { value: "title_asc", label: t("filters.titleAZ") },
            ]}
          />

          <div className="flex items-end">
            <Button variant="outline" onClick={clearFilters} disabled={!hasActiveFilters}>
              {tCommon("actions.reset")}
            </Button>
          </div>
        </div>
      </section>

      <DataTable
        data={materials}
        columns={columns as any}
        getRowId={(row) => row.id}
        loading={isLoading}
        pagination={{
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          total: materialsPayload?.total ?? materialsPayload?.meta?.total ?? 0,
          totalPages:
            materialsPayload?.totalPages ??
            materialsPayload?.meta?.totalPages ??
            Math.ceil((materialsPayload?.total ?? 0) / (filters.limit ?? 10)),
        }}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
        emptyState={{
          title: t("list.empty"),
        }}
      />
    </div>
  );
}
