"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Eye, Download, ExternalLink } from "lucide-react";
import { MaterialTypeIcon, getMaterialTypeConfig } from "./MaterialTypeIcon";
import { useTrackDownload } from "@/lib/api/hooks/use-subject-materials";
import type { SubjectMaterialEntity } from "@/types/subject-materials";

interface MaterialCardProps {
  material: SubjectMaterialEntity;
  locale: string;
}

function formatFileSize(bytes?: number): string | null {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MaterialCard({ material, locale }: MaterialCardProps) {
  const t = useTranslations("subjectMaterials");
  const isAr = locale === "ar";
  const trackDownload = useTrackDownload();

  const title = isAr && material.titleAr ? material.titleAr : material.title;
  const subtitle = isAr && material.titleAr ? material.title : material.titleAr;
  const config = getMaterialTypeConfig(material.materialType);
  const fileSize = formatFileSize(material.fileSize ?? undefined);

  const url = material.externalUrl || material.fileUrl;
  const isLink = material.materialType === "Link";
  const isExternal = !!material.externalUrl;

  const handleOpen = () => {
    if (!url) return;
    if (!isLink) {
      // Track download for file types
      trackDownload.mutate(material.id);
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="group flex flex-col rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs hover:shadow-theme-md hover:border-border-strong transition-all duration-200 overflow-hidden">
      {/* Color banner based on type */}
      <div className={`h-1.5 w-full ${config.bg.replace("bg-", "bg-").replace("-50", "-200").replace("/20", "")}`} />

      <div className="p-5 flex flex-col flex-1 gap-4">
        {/* Icon + type */}
        <div className="flex items-start justify-between gap-3">
          <MaterialTypeIcon type={material.materialType} size="md" />
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${config.bg} ${config.color}`}
          >
            {t(`types.${material.materialType}`)}
          </span>
        </div>

        {/* Title + subtitle */}
        <div className="flex-1 min-h-0">
          <h3 className="font-semibold text-text-primary text-sm leading-snug line-clamp-2">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-text-muted mt-0.5 line-clamp-1" dir={isAr ? "ltr" : "rtl"}>
              {subtitle}
            </p>
          )}
          {material.description && (
            <p className="text-xs text-text-muted mt-2 line-clamp-2 leading-relaxed">
              {material.description}
            </p>
          )}
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-3 text-xs text-text-muted">
          {material.subjectName && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-surface-secondary px-2 py-1 font-medium text-text-secondary">
              {isAr && material.subjectNameAr ? material.subjectNameAr : material.subjectName}
            </span>
          )}
          {fileSize && (
            <span className="ms-auto">{fileSize}</span>
          )}
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-4 text-xs text-text-muted border-t border-border-light pt-3">
          <span className="flex items-center gap-1">
            <Eye className="h-3 w-3" />
            {(material.viewCount ?? 0).toLocaleString()}
          </span>
          <span className="flex items-center gap-1">
            <Download className="h-3 w-3" />
            {(material.downloadCount ?? 0).toLocaleString()}
          </span>
          {material.teacherName && (
            <span className="ms-auto truncate max-w-24">
              {isAr && material.teacherNameAr ? material.teacherNameAr : material.teacherName}
            </span>
          )}
        </div>

        {/* Action button */}
        {url ? (
          <button
            onClick={handleOpen}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors duration-150 ${config.bg} ${config.color} hover:opacity-80`}
          >
            {isLink || isExternal ? (
              <>
                <ExternalLink className="h-4 w-4" />
                {t("student.openLink")}
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                {t("student.download")}
              </>
            )}
          </button>
        ) : (
          <div className="flex w-full items-center justify-center rounded-xl py-2.5 text-xs text-text-muted bg-surface-secondary">
            {t("student.noFile")}
          </div>
        )}
      </div>
    </div>
  );
}
