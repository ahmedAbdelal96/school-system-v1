"use client";

import { useTranslations } from "next-intl";
import { use } from "react";
import { HeartPulse } from "lucide-react";
import { ParentMedicalView } from "@/features/medical-records/components/ParentMedicalView";

interface PageProps {
  params: Promise<{
    locale: string;
    studentId: string;
  }>;
}

export default function ParentChildMedicalPage({ params }: PageProps) {
  const { studentId } = use(params);
  const t = useTranslations("medicalRecords");

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-error-500/10">
          <HeartPulse className="h-5 w-5 text-error-500" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text-primary">{t("parent.title")}</h1>
          <p className="text-sm text-text-muted">{t("parent.description")}</p>
        </div>
      </div>

      <ParentMedicalView childId={studentId} />
    </div>
  );
}
