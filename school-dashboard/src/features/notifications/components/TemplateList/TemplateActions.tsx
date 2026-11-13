"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Edit, Trash2 } from "lucide-react";
import { useDeleteNotificationTemplate } from "@/lib/api/hooks/use-notifications";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import type { NotificationTemplateEntity } from "@/types/notifications";

interface TemplateActionsProps {
  template: NotificationTemplateEntity;
  onEdit?: (template: NotificationTemplateEntity) => void;
}

export function TemplateActions({ template, onEdit }: TemplateActionsProps) {
  const t = useTranslations("notifications");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteTemplate = useDeleteNotificationTemplate();

  const handleDelete = () => {
    deleteTemplate.mutate(template.id, {
      onSuccess: () => setConfirmOpen(false),
    });
  };

  return (
    <>
      <div className="flex items-center justify-center gap-2">
        <DataTableActionButton
          icon={<Edit />}
          label={t("edit")}
          onClick={() => onEdit?.(template)}
        />
        <DataTableActionButton
          icon={<Trash2 />}
          label={t("delete")}
          tone="danger"
          onClick={() => setConfirmOpen(true)}
          disabled={deleteTemplate.isPending}
        />
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        title={t("template.deleteTitle")}
        message={t("template.deleteDescription")}
        confirmText={t("delete")}
        isLoading={deleteTemplate.isPending}
        variant="danger"
      />
    </>
  );
}
