"use client";

import { useTranslations } from "next-intl";
import { useSubjectMaterial } from "@/lib/api/hooks/use-subject-materials";
import { MaterialForm } from "./MaterialForm";

interface MaterialEditClientProps {
  id: string;
  redirectPath?: string;
}

export function MaterialEditClient({ id, redirectPath }: MaterialEditClientProps) {
  const t = useTranslations("subjectMaterials");
  const { data: material, isLoading, isError } = useSubjectMaterial(id);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-tertiary" />
        ))}
      </div>
    );
  }

  if (isError || !material) {
    return (
      <div className="flex items-center justify-center py-16 text-text-muted">
        {t("errors.notFound")}
      </div>
    );
  }

  return <MaterialForm initialData={material} redirectPath={redirectPath} />;
}
