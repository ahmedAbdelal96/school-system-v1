"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import Link from "next/link";
import { Plus, Eye, EyeOff, Edit, Trash2 } from "lucide-react";
import { useMyMaterials, useDeleteSubjectMaterial, useToggleVisibility } from "@/lib/api/hooks/use-subject-materials";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { Badge } from "@/components/ui/badge";
import { MaterialTypeIcon } from "./MaterialTypeIcon";
import Button from "@/components/ui/button/Button";
import Input from "@/components/ui/input";
import Select from "@/components/form/Select";
import { ColumnDef } from "@tanstack/react-table";
import type { SubjectMaterialEntity, QuerySubjectMaterialsDto, MaterialType } from "@/types/subject-materials";

const MATERIAL_TYPES: MaterialType[] = ["Link", "PDF", "Image", "Video", "Document"];

function TeacherMaterialActions({ material }: { material: SubjectMaterialEntity }) {
  const t = useTranslations("subjectMaterials");
  const locale = useLocale();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deleteMutation = useDeleteSubjectMaterial();
  const toggleVisibility = useToggleVisibility();

  const isVisible = material.isVisible !== false;

  return (
    <>
      <div className="flex items-center justify-center gap-1">
        <DataTableActionButton
          icon={isVisible ? <EyeOff /> : <Eye />}
          label={isVisible ? t("actions.toggleHidden") : t("actions.toggleVisible")}
          tone={isVisible ? "warning" : "success"}
          onClick={() => toggleVisibility.mutate({ id: material.id, isVisible: !isVisible })}
          disabled={toggleVisibility.isPending}
        />
        <DataTableActionButton
          icon={<Edit />}
          label={t("actions.edit")}
          onClick={() => {
            window.location.href = `/${locale}/teacher/subject-materials/${material.id}/edit`;
          }}
        />
        <DataTableActionButton
          icon={<Trash2 />}
          label={t("actions.delete")}
          tone="danger"
          onClick={() => setConfirmOpen(true)}
          disabled={deleteMutation.isPending}
        />
      </div>
      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate(material.id, { onSuccess: () => setConfirmOpen(false) })}
        title={t("confirm.deleteTitle")}
        message={t("confirm.delete")}
        confirmText={t("actions.delete")}
        isLoading={deleteMutation.isPending}
        variant="danger"
      />
    </>
  );
}

export function TeacherMaterialList() {
  const t = useTranslations("subjectMaterials");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const [filters, setFilters] = useState<QuerySubjectMaterialsDto>({
    page: 1,
    limit: 10,
    sortBy: "uploadedAt",
    sortOrder: "desc",
  });

  const { data, isLoading } = useMyMaterials(filters);
  const materialsPayload = (data as any)?.data ?? data;
  const materials = materialsPayload?.data ?? [];

  const setFilter = <K extends keyof QuerySubjectMaterialsDto>(key: K, value: QuerySubjectMaterialsDto[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));

  const clearFilters = () =>
    setFilters((prev) => ({
      page: 1,
      limit: prev.limit,
      sortBy: "uploadedAt",
      sortOrder: "desc",
    }));

  const hasActiveFilters = Boolean(
    filters.search || filters.materialType || filters.isVisible !== undefined || filters.subjectId,
  );

  const columns: ColumnDef<SubjectMaterialEntity>[] = [
    {
      id: "material",
      header: t("columns.material"),
      cell: ({ row }) => {
        const m = row.original;
        return (
          <div className="flex items-center gap-3">
            <MaterialTypeIcon type={m.materialType} size="sm" />
            <div>
              <p className="text-sm font-medium text-text-primary">{m.title}</p>
              {m.titleAr && (
                <p className="text-xs text-text-muted" dir="rtl">{m.titleAr}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "subject",
      header: t("columns.subject"),
      cell: ({ row }) => (
        <span className="text-sm text-text-secondary">{row.original.subjectName ?? "-"}</span>
      ),
    },
    {
      id: "views",
      header: t("kpis.totalViews"),
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-text-secondary">{(row.original.viewCount ?? 0).toLocaleString()}</span>
      ),
    },
    {
      id: "downloads",
      header: t("kpis.totalDownloads"),
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-text-secondary">{(row.original.downloadCount ?? 0).toLocaleString()}</span>
      ),
    },
    {
      id: "visibility",
      header: t("columns.visibility"),
      cell: ({ row }) => {
        const isVisible = row.original.isVisible !== false;
        return <Badge variant={isVisible ? "success" : "secondary"} size="sm">{isVisible ? t("visible") : t("hidden")}</Badge>;
      },
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: ({ row }) => <TeacherMaterialActions material={row.original} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">{t("teacher.title")}</h1>
          <p className="mt-0.5 text-sm text-text-muted">{t("teacher.description")}</p>
        </div>
        <Link href={`/${locale}/teacher/subject-materials/new`}>
          <Button size="sm">
            <Plus className="me-1.5 h-4 w-4" />
            {t("list.addNew")}
          </Button>
        </Link>
      </div>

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
          title: t("teacher.noMaterials"),
        }}
      />
    </div>
  );
}
