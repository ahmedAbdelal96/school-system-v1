"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { BookOpen, CheckCircle, AlertTriangle } from "lucide-react";
import type { BorrowStatus } from "@/types/library";

const statusConfig: Record<BorrowStatus, { bg: string; text: string; Icon: React.ElementType }> = {
  borrowed: {
    bg: "bg-warning-500/10",
    text: "text-warning-600",
    Icon: BookOpen,
  },
  returned: {
    bg: "bg-success-500/10",
    text: "text-success-600",
    Icon: CheckCircle,
  },
  overdue: {
    bg: "bg-error-500/10",
    text: "text-error-600",
    Icon: AlertTriangle,
  },
};

function normalizeBorrowStatus(status?: string | null): BorrowStatus | null {
  const normalized = String(status || "").trim().toLowerCase();
  if (normalized === "borrowed" || normalized === "returned" || normalized === "overdue") {
    return normalized;
  }
  return null;
}

export function BorrowStatusBadge({ status }: { status?: string | null }) {
  const t = useTranslations("library");
  const normalizedStatus = normalizeBorrowStatus(status);
  const fallbackStatus: BorrowStatus = "borrowed";
  const safeStatus = normalizedStatus ?? fallbackStatus;
  const cfg = statusConfig[safeStatus] || statusConfig.borrowed;
  const label =
    normalizedStatus ? t(`status.${normalizedStatus}`) : String(status || "") || t("status.borrowed");

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}>
      <cfg.Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

export function AvailabilityBadge({ available }: { available: boolean }) {
  const t = useTranslations("library");
  return available ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-success-600">
      <CheckCircle className="h-3 w-3" />
      {t("availability.available")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-warning-600">
      <BookOpen className="h-3 w-3" />
      {t("availability.borrowed")}
    </span>
  );
}
