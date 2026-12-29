"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { HeartPulse, Pill, Calendar, AlertTriangle, Activity } from "lucide-react";
import type { StudentMedicalSummaryEntity } from "@/types/medical-records";

interface StudentMedicalSummaryProps {
  summary: StudentMedicalSummaryEntity;
}

export function StudentMedicalSummary({ summary }: StudentMedicalSummaryProps) {
  const t = useTranslations("medicalRecords");

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Total records */}
      <SummaryCard
        icon={<Activity className="h-5 w-5" />}
        label={t("summary.totalRecords")}
        value={summary.totalRecords.toString()}
        tone="info"
      />

      {/* Last visit */}
      <SummaryCard
        icon={<Calendar className="h-5 w-5" />}
        label={t("summary.lastVisit")}
        value={
          summary.lastVisitDate
            ? format(new Date(summary.lastVisitDate), "MMM d, yyyy")
            : t("summary.never")
        }
        tone="default"
      />

      {/* Chronic conditions */}
      <div className="rounded-xl border border-warning-500/25 bg-warning-500/5 p-4">
        <div className="mb-3 flex items-center gap-2 text-warning-600">
          <AlertTriangle className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            {t("summary.chronicConditions")}
          </span>
        </div>
        {summary.chronicConditions === null ? (
          <p className="text-sm text-text-muted">{t("summary.unavailable")}</p>
        ) : summary.chronicConditions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {summary.chronicConditions.map((cond) => (
              <span
                key={cond}
                className="inline-flex rounded-full bg-warning-500/15 px-2.5 py-0.5 text-xs font-medium text-warning-700"
              >
                {cond}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">{t("summary.none")}</p>
        )}
      </div>

      {/* Current medications */}
      <div className="rounded-xl border border-success-500/25 bg-success-500/5 p-4">
        <div className="mb-3 flex items-center gap-2 text-success-600">
          <Pill className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            {t("summary.currentMedications")}
          </span>
        </div>
        {summary.currentMedications === null ? (
          <p className="text-sm text-text-muted">{t("summary.unavailable")}</p>
        ) : summary.currentMedications.length > 0 ? (
          <div className="flex flex-col gap-1">
            {summary.currentMedications.map((med) => (
              <span key={med} className="text-sm text-success-700">
                • {med}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">{t("summary.none")}</p>
        )}
      </div>
    </div>
  );
}

// ─── Helper card ──────────────────────────────────────────────────────────────

type Tone = "default" | "info" | "success" | "warning" | "destructive";

const toneMap: Record<Tone, string> = {
  default: "border-border-light bg-surface-elevated text-text-primary",
  info: "border-info-500/25 bg-info-500/5 text-info-600",
  success: "border-success-500/25 bg-success-500/5 text-success-600",
  warning: "border-warning-500/25 bg-warning-500/5 text-warning-600",
  destructive: "border-error-500/25 bg-error-500/5 text-error-600",
};

function SummaryCard({
  icon,
  label,
  value,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone?: Tone;
}) {
  return (
    <div className={`rounded-xl border p-4 ${toneMap[tone]}`}>
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-1 text-2xl font-bold tabular-nums text-text-primary">{value}</p>
    </div>
  );
}
