"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, AlertTriangle, ShieldCheck, Check } from "lucide-react";
import Button from "@/components/ui/button/Button";
import type {
  SchoolSetupSnapshot,
  SchoolSetupStep,
} from "@/lib/api/school-setup";

interface SetupStepReviewProps {
  setupData: SchoolSetupSnapshot;
  onComplete: () => void;
  isCompleting: boolean;
  onNavigateStep: (index: number) => void;
  steps: SchoolSetupStep[];
}

export default function SetupStepReview({
  setupData,
  onComplete,
  isCompleting,
  onNavigateStep,
  steps,
}: SetupStepReviewProps) {
  const t = useTranslations("schoolSetup");
  const { checks, ready, operationalReadiness } = setupData;
  const readinessStatus =
    operationalReadiness?.status ?? (ready ? "ready" : "incomplete");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">
          {t("steps.review")}
        </h3>
        <p className="text-sm text-text-secondary mt-1">
          {t("stepDesc.review")}
        </p>
      </div>

      {/* Overall Readiness Card */}
      <div
        className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          ready
            ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200"
            : "border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200"
        }`}
      >
        <div className="flex items-center gap-3">
          {ready ? (
            <ShieldCheck className="h-8 w-8 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-8 w-8 text-amber-600 dark:text-amber-400 shrink-0" />
          )}
          <div>
            <h4 className="font-bold text-base">
              {ready
                ? t("readiness.readyTitle")
                : t("readiness.incompleteTitle")}
            </h4>
            <p className="text-xs opacity-80 mt-0.5">
              {ready
                ? t("readiness.readyDescription")
                : t("readiness.incompleteDescription")}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={onComplete}
          isLoading={isCompleting}
          disabled={!ready || isCompleting}
          startIcon={<Check className="h-4 w-4" />}
          className={
            ready ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
          }
        >
          {t("complete")}
        </Button>
      </div>

      <div className="rounded-xl border border-border-light bg-surface-primary p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-text-primary">
            {t("readiness.todayLabel")}
          </span>
          <span className="text-sm text-text-secondary">
            {t(`readiness.statuses.${readinessStatus}`)}
          </span>
        </div>
        {operationalReadiness?.blockers?.length ? (
          <ul className="mt-3 list-disc space-y-1 ps-5 text-xs text-text-secondary">
            {operationalReadiness.blockers.map((blocker) => (
              <li key={blocker}>{t(`readiness.blockers.${blocker}`)}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Checklist Table */}
      <div className="rounded-xl border border-border-strong bg-surface-primary overflow-hidden">
        <div className="border-b border-border-light bg-surface-tertiary px-4 py-3 text-xs font-bold uppercase tracking-wider text-text-secondary">
          {t("summaryTitle")}
        </div>
        <div className="divide-y divide-border-light">
          {steps.map((stepKey, idx) => {
            if (stepKey === "review") return null;
            const isValid = checks[stepKey];

            return (
              <div
                key={stepKey}
                className="flex items-center justify-between p-4 hover:bg-surface-tertiary/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isValid
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-text-primary">
                      {t(`steps.${stepKey}`)}
                    </div>
                    <div className="text-xs text-text-secondary">
                      {t(`stepDesc.${stepKey}`)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                      isValid
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                    }`}
                  >
                    {isValid ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {t("completedItems")}
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        {t("needsAttention")}
                      </>
                    )}
                  </span>

                  {!isValid && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onNavigateStep(idx)}
                    >
                      {t("openManager")}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
