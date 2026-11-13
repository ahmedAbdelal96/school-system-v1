"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { useDeleteMedicalRecord } from "@/lib/api/hooks/use-medical-records";
import type { MedicalRecordEntity } from "@/types/medical-records";

export interface MedicalActionsProps {
  record: MedicalRecordEntity;
  basePath?: string; // override edit path prefix
}

export function MedicalActions({ record, basePath }: MedicalActionsProps) {
  const t = useTranslations("medicalRecords");
  const router = useRouter();
  const pathname = usePathname();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deleteMutation = useDeleteMedicalRecord();

  // Derive edit path: either provided basePath or infer from current route
  const editPath = basePath
    ? `${basePath}/${record.id}/edit`
    : `${pathname.replace(/\/[^/]+$/, "")}/${record.id}/edit`;

  const handleDelete = () => {
    deleteMutation.mutate(record.id, {
      onSuccess: () => setConfirmOpen(false),
    });
  };

  return (
    <div className="flex items-center justify-center gap-1">
      <DataTableActionButton
        icon={<Pencil className="h-3.5 w-3.5" />}
        label={t("actions.edit")}
        onClick={() => router.push(editPath)}
      />
      <DataTableActionButton
        icon={<Trash2 className="h-3.5 w-3.5" />}
        label={t("actions.delete")}
        tone="danger"
        onClick={() => setConfirmOpen(true)}
      />

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        title={t("confirm.deleteTitle")}
        message={t("confirm.delete")}
        confirmText={t("actions.delete")}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
