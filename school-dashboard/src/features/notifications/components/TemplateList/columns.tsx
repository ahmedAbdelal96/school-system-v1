"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { NotificationTemplateEntity } from "@/types/notifications";
import { TemplateActions } from "./TemplateActions";

export function useTemplateColumns(locale: string): ColumnDef<NotificationTemplateEntity>[] {
  const t = useTranslations("notifications");
  const isAr = locale === "ar";

  return [
    {
      id: "title",
      header: t("template.title"),
      cell: ({ row }) => {
        const tpl = row.original;
        return (
          <div>
            <p className="font-medium text-text-primary">{tpl.titleEn}</p>
            <p className="text-xs text-text-muted mt-0.5" dir="rtl">{tpl.titleAr}</p>
          </div>
        );
      },
    },
    {
      id: "type",
      header: t("type"),
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs">
          {t(`types.${row.original.type}`)}
        </Badge>
      ),
    },
    {
      id: "variables",
      header: t("template.variables"),
      cell: ({ row }) => {
        const vars = row.original.variables;
        if (!vars || vars.length === 0) return <span className="text-text-muted text-xs">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {vars.slice(0, 3).map((v) => (
              <code key={v} className="rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] text-primary">
                {`{{${v}}}`}
              </code>
            ))}
            {vars.length > 3 && (
              <span className="text-[10px] text-text-muted">+{vars.length - 3}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "status",
      header: t("status"),
      cell: ({ row }) => (
        <Badge
          variant={row.original.isActive ? "success" : "secondary"}
          className="text-xs"
        >
          {row.original.isActive ? t("active") : t("inactive")}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: t("actions"),
      cell: ({ row }) => <TemplateActions template={row.original} />,
    },
  ];
}
