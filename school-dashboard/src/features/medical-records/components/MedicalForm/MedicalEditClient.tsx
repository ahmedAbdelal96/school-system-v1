"use client";

import { useTranslations } from "next-intl";
import { useMedicalRecord } from "@/lib/api/hooks/use-medical-records";
import { MedicalForm } from "./MedicalForm";
import { MedicalRecordEntity } from "@/types/medical-records";

interface MedicalEditClientProps {
  id: string;
  redirectPath?: string;
}

export function MedicalEditClient({ id, redirectPath }: MedicalEditClientProps) {
  const t = useTranslations("medicalRecords");
  const { data: record, isLoading, isError } = useMedicalRecord(id);
  const normalizedRecord = ((record as any)?.data ?? record) as MedicalRecordEntity | undefined;

  if (isLoading) {
    return (
      <div className="space-y-6">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-tertiary" />
        ))}
      </div>
    );
  }

  if (isError || !normalizedRecord) {
    return (
      <div className="flex items-center justify-center py-16 text-text-muted">
        {t("errors.notFound")}
      </div>
    );
  }

  return <MedicalForm initialData={normalizedRecord} redirectPath={redirectPath} />;
}
