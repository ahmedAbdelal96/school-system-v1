"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { Eye, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MaterialTypeIcon } from "../MaterialTypeIcon";
import type { SubjectMaterialEntity, MaterialType } from "@/types/subject-materials";

const TYPE_BADGE_COLORS: Record<MaterialType, string> = {
  PDF: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
  Video: "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400",
  Image: "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  Link: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400",
  Document: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
};

export function useMaterialColumns(
  locale: string,
  ActionsComponent: React.ComponentType<{ material: SubjectMaterialEntity }>
): ColumnDef<SubjectMaterialEntity>[] {
  const t = useTranslations("subjectMaterials");
  const isAr = locale === "ar";

  return [
    {
      id: "material",
      header: t("columns.material"),
      cell: ({ row }) => {
        const m = row.original;
        const title = isAr && m.titleAr ? m.titleAr : m.title;
        const subtitle = isAr && m.titleAr ? m.title : m.titleAr;
        return (
          <div className="flex items-start gap-3 min-w-0">
            <MaterialTypeIcon type={m.materialType} size="sm" />
            <div className="min-w-0">
              <p className="font-medium text-text-primary truncate max-w-48">{title}</p>
              {subtitle && (
                <p className="text-xs text-text-muted truncate max-w-48" dir={isAr ? "ltr" : "rtl"}>
                  {subtitle}
                </p>
              )}
              {m.description && (
                <p className="text-xs text-text-muted mt-0.5 line-clamp-1">{m.description}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "type",
      header: t("columns.type"),
      cell: ({ row }) => {
        const type = row.original.materialType;
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_BADGE_COLORS[type]}`}
          >
            {t(`types.${type}`)}
          </span>
        );
      },
    },
    {
      id: "subject",
      header: t("columns.subject"),
      cell: ({ row }) => {
        const m = row.original;
        const name = isAr && m.subjectNameAr ? m.subjectNameAr : m.subjectName;
        return name ? (
          <span className="text-sm text-text-secondary">{name}</span>
        ) : (
          <span className="text-sm text-text-muted">—</span>
        );
      },
    },
    {
      id: "teacher",
      header: t("columns.teacher"),
      cell: ({ row }) => {
        const m = row.original;
        const name = isAr && m.teacherNameAr ? m.teacherNameAr : m.teacherName;
        return name ? (
          <span className="text-sm text-text-secondary">{name}</span>
        ) : (
          <span className="text-sm text-text-muted">—</span>
        );
      },
    },
    {
      id: "stats",
      header: t("columns.stats"),
      cell: ({ row }) => {
        const m = row.original;
        return (
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {(m.viewCount ?? 0).toLocaleString()}
            </span>
            <span className="flex items-center gap-1">
              <Download className="h-3 w-3" />
              {(m.downloadCount ?? 0).toLocaleString()}
            </span>
          </div>
        );
      },
    },
    {
      id: "visibility",
      header: t("columns.visibility"),
      cell: ({ row }) => {
        const isVisible = row.original.isVisible !== false;
        return (
          <Badge variant={isVisible ? "success" : "secondary"} size="sm">
            {isVisible ? t("visible") : t("hidden")}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: ({ row }) => <ActionsComponent material={row.original} />,
    },
  ];
}
