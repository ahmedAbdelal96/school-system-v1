"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Stethoscope, Pill, UserRound, Calendar, ClipboardList, AlertTriangle } from "lucide-react";
import { useChildMedicalRecords, useChildMedicalSummary } from "@/lib/api/hooks/use-medical-records";
import { StudentMedicalSummary } from "./StudentMedicalSummary";
import type { MedicalRecordEntity } from "@/types/medical-records";
import { Card, CardContent } from "@/components/ui/card";

interface ParentMedicalViewProps {
  childId: string;
}

export function ParentMedicalView({ childId }: ParentMedicalViewProps) {
  const t = useTranslations("medicalRecords");
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data: recordsData, isLoading: recordsLoading, error: recordsError } = useChildMedicalRecords(childId, { page, limit });
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useChildMedicalSummary(childId);

  const recordsPayload = (recordsData as any)?.data ?? recordsData;
  const summaryPayload = (summary as any)?.data ?? summary;

  const records: MedicalRecordEntity[] = Array.isArray(recordsPayload?.data) ? recordsPayload.data : [];
  const totalPages = recordsPayload?.totalPages ?? recordsPayload?.meta?.totalPages ?? 1;

  if (summaryLoading || recordsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      </div>
    );
  }

  if (recordsError || summaryError) {
    return (
      <Card className="border-error-200 bg-error-50/40">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <AlertTriangle className="h-10 w-10 text-error-500" />
          <p className="text-sm font-medium text-text-primary">{t("errors.loadFailed")}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      {summaryPayload && <StudentMedicalSummary summary={summaryPayload} />}

      {/* Records list */}
      <div className="rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs">
        <div className="flex items-center gap-2 border-b border-border-light px-5 py-4">
          <ClipboardList className="h-4 w-4 text-text-muted" />
          <h3 className="text-sm font-semibold text-text-primary">{t("parent.visitHistory")}</h3>
          <span className="ms-auto text-xs text-text-muted">
            {(recordsPayload?.totalItems ?? recordsPayload?.meta?.total ?? 0)} {t("parent.totalRecords")}
          </span>
        </div>

        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
              <Stethoscope className="h-6 w-6 text-text-muted" />
            </div>
            <p className="text-sm font-medium text-text-secondary">{t("empty.noRecords")}</p>
          </div>
        ) : (
          <div className="divide-y divide-border-light">
            {records.map((record) => (
              <MedicalRecordCard key={record.id} record={record} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 border-t border-border-light px-5 py-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
            >
              {t("pagination.previous")}
            </button>
            <span className="text-sm text-text-muted">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
            >
              {t("pagination.next")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Individual record card ────────────────────────────────────────────────

function MedicalRecordCard({ record }: { record: MedicalRecordEntity }) {
  const t = useTranslations("medicalRecords");

  return (
    <div className="px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        {/* Date badge */}
        <div className="flex-shrink-0 text-center">
          <div className="flex h-10 w-10 flex-col items-center justify-center rounded-xl bg-info-500/10 text-info-600">
            <span className="text-[10px] font-medium leading-none">
              {record.date ? format(new Date(record.date), "MMM") : "—"}
            </span>
            <span className="text-sm font-bold leading-none">
              {record.date ? format(new Date(record.date), "d") : "—"}
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {/* Diagnosis */}
          <div className="flex items-start gap-2">
            <Stethoscope className="mt-0.5 h-4 w-4 flex-shrink-0 text-info-500" />
            <div>
              <p className="text-xs font-medium text-text-muted">{t("columns.diagnosis")}</p>
              <p className="text-sm font-medium text-text-primary">{record.diagnosis}</p>
            </div>
          </div>

          {/* Treatment */}
          {record.treatment && (
            <div className="flex items-start gap-2">
              <Pill className="mt-0.5 h-4 w-4 flex-shrink-0 text-success-500" />
              <div>
                <p className="text-xs font-medium text-text-muted">{t("columns.treatment")}</p>
                <p className="text-sm text-text-secondary">{record.treatment}</p>
              </div>
            </div>
          )}

          {/* Doctor */}
          {record.doctorName && (
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 flex-shrink-0 text-text-muted" />
              <p className="text-sm text-text-muted">{record.doctorName}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
