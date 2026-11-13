"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";
import { useNotificationTemplates } from "@/lib/api/hooks/use-notifications";
import { DataTable } from "@/components/ui/data-table/DataTable";
import { useTemplateColumns } from "./columns";
import Button from "@/components/ui/button/Button";
import { TemplateForm } from "./TemplateForm";
import type { NotificationTemplateEntity } from "@/types/notifications";
import type { QueryNotificationTemplatesDto } from "@/types/notifications";

interface TemplateListProps {
  locale: string;
}

export function TemplateList({ locale }: TemplateListProps) {
  const t = useTranslations("notifications");
  const [filters, setFilters] = useState<QueryNotificationTemplatesDto>({ page: 1, limit: 10 });
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplateEntity | null>(null);
  const [showForm, setShowForm] = useState(false);

  const { data, isLoading } = useNotificationTemplates(filters);
  const templatesPayload = (data as any)?.data ?? data;
  const templates = templatesPayload?.data ?? [];
  const columns = useTemplateColumns(locale);

  // Inject onEdit into actions via columns wrapper
  const columnsWithHandlers = columns.map((col) => {
    if (col.id === "actions") {
      return {
        ...col,
        cell: ({ row }: { row: { original: NotificationTemplateEntity } }) => {
          const { TemplateActions } = require("./TemplateActions");
          return (
            <TemplateActions
              template={row.original}
              onEdit={(tpl: NotificationTemplateEntity) => {
                setEditingTemplate(tpl);
                setShowForm(true);
              }}
            />
          );
        },
      };
    }
    return col;
  });

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingTemplate(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">{t("template.listTitle")}</h2>
          <p className="text-sm text-text-muted mt-0.5">{t("template.listSubtitle")}</p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingTemplate(null);
            setShowForm(true);
          }}
        >
          <Plus className="h-4 w-4 me-1" />
          {t("template.create")}
        </Button>
      </div>

      {/* Inline form */}
      {showForm && (
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-text-primary">
              {editingTemplate ? t("template.editTitle") : t("template.createTitle")}
            </h3>
            <button
              onClick={handleCloseForm}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-secondary transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <TemplateForm
            initialData={editingTemplate ?? undefined}
            onSuccess={handleCloseForm}
            onCancel={handleCloseForm}
          />
        </div>
      )}

      {/* DataTable */}
      <DataTable
        data={templates}
        columns={columnsWithHandlers as any}
        getRowId={(row) => row.id}
        loading={isLoading}
        pagination={{
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          total: templatesPayload?.totalItems ?? templatesPayload?.meta?.total ?? 0,
          totalPages: templatesPayload?.totalPages ?? templatesPayload?.meta?.totalPages ?? 1,
        }}
        onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        onPageSizeChange={(limit) => setFilters((f) => ({ ...f, limit, page: 1 }))}
        emptyState={{
          title: t("template.empty"),
        }}
      />
    </div>
  );
}
