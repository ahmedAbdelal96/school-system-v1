"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Edit, Trash2, Eye, EyeOff } from "lucide-react";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { useDeleteSubjectMaterial, useToggleVisibility } from "@/lib/api/hooks/use-subject-materials";
import type { SubjectMaterialEntity } from "@/types/subject-materials";

interface MaterialActionsProps {
  material: SubjectMaterialEntity;
  basePath?: string; // e.g. "/admin/academics/subject-materials" or "/teacher/subject-materials"
}

export function MaterialActions({ material, basePath = "/admin/academics/subject-materials" }: MaterialActionsProps) {
  const t = useTranslations("subjectMaterials");
  const router = useRouter();
  const locale = useLocale();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deleteMutation = useDeleteSubjectMaterial();
  const toggleVisibility = useToggleVisibility();

  const isVisible = material.isVisible !== false;

  const handleDelete = () => {
    deleteMutation.mutate(material.id, {
      onSuccess: () => setConfirmOpen(false),
    });
  };

  const handleToggleVisibility = () => {
    toggleVisibility.mutate({ id: material.id, isVisible: !isVisible });
  };

  return (
    <>
      <div className="flex items-center justify-center gap-1">
        {/* Toggle visibility */}
        <DataTableActionButton
          icon={isVisible ? <EyeOff /> : <Eye />}
          label={isVisible ? t("actions.hide") : t("actions.show")}
          tone={isVisible ? "warning" : "success"}
          onClick={handleToggleVisibility}
          disabled={toggleVisibility.isPending}
        />
        {/* Edit */}
        <DataTableActionButton
          icon={<Edit />}
          label={t("actions.edit")}
          onClick={() => router.push(`/${locale}${basePath}/${material.id}/edit`)}
        />
        {/* Delete */}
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
        onConfirm={handleDelete}
        title={t("deleteModal.title")}
        message={t("deleteModal.message")}
        confirmText={t("deleteModal.confirm")}
        isLoading={deleteMutation.isPending}
        variant="danger"
      />
    </>
  );
}
