"use client";

import { useLocale, useTranslations } from "next-intl";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { HeartPulse, GraduationCap } from "lucide-react";
import { useParentContext } from "@/features/parent-dashboard/context/ParentContext";
import { ChildSelector } from "@/features/parent-dashboard/components/ChildSelector";
import { ParentMedicalView } from "@/features/medical-records/components/ParentMedicalView";
import { Skeleton } from "@/components/ui/skeleton";

export default function ParentMedicalPage() {
  const locale = useLocale();
  const t = useTranslations("parents");
  const tMedical = useTranslations("medicalRecords");
  const { selectedChild, selectedChildId, isLoading } = useParentContext();

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-8 w-56" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!selectedChild || !selectedChildId) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <GraduationCap className="mb-3 h-10 w-10 text-text-muted opacity-50" />
        <p className="text-text-secondary">{t("selectChildPrompt")}</p>
        <div className="mt-4">
          <ChildSelector />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-error-500/10">
            <HeartPulse className="h-5 w-5 text-error-500" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">{tMedical("parent.title")}</h1>
            <p className="text-sm text-text-muted"><StudentNameWithCode name={locale === 'ar' ? selectedChild.studentNameAr || selectedChild.studentName : selectedChild.studentName} code={selectedChild.studentCode} /></p>
          </div>
        </div>
        <ChildSelector />
      </div>

      <ParentMedicalView childId={selectedChildId} />
    </div>
  );
}
