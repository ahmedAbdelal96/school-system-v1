"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, RefreshCw } from "lucide-react";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { useReturnBook, useRenewBook } from "@/lib/api/hooks/use-library";
import type { BorrowRecordEntity } from "@/types/library";

export function BorrowingActions({ record }: { record: BorrowRecordEntity }) {
  const t = useTranslations("library");
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [renewDays, setRenewDays] = useState(7);
  const [showRenewPanel, setShowRenewPanel] = useState(false);

  const returnMutation = useReturnBook();
  const renewMutation = useRenewBook();

  const canAct = record.status === "borrowed" || record.status === "overdue";
  if (!canAct) {
    return <span className="text-xs text-text-muted">—</span>;
  }

  return (
    <>
      <div className="flex items-center justify-center gap-1">
        {/* Return */}
        <DataTableActionButton
          icon={<RotateCcw className="h-3.5 w-3.5" />}
          label={t("actions.return")}
          tone="success"
          onClick={() => setConfirmReturn(true)}
        />

        {/* Renew — only if not max renewals (3) */}
        {record.renewCount < 3 && (
          <DataTableActionButton
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            label={t("actions.renew")}
            onClick={() => setShowRenewPanel(true)}
          />
        )}
      </div>

      {/* Return confirm */}
      <ConfirmModal
        isOpen={confirmReturn}
        onClose={() => setConfirmReturn(false)}
        onConfirm={() =>
          returnMutation.mutate(
            { recordId: record.id },
            { onSuccess: () => setConfirmReturn(false) },
          )
        }
        title={t("confirm.returnTitle")}
        message={t("confirm.return")}
        confirmText={t("actions.return")}
        variant="info"
        isLoading={returnMutation.isPending}
      />

      {/* Renew panel (inline modal) */}
      {showRenewPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-lg">
            <h3 className="mb-3 text-sm font-semibold text-text-primary">{t("form.renewTitle")}</h3>
            <p className="mb-4 text-xs text-text-muted">
              {t("form.renewHint", { max: 30, current: record.renewCount })}
            </p>
            <div className="mb-4 space-y-1">
              <label className="block text-xs font-medium text-text-secondary">{t("form.additionalDays")}</label>
              <input
                type="number"
                min={1}
                max={30}
                value={renewDays}
                onChange={(e) => setRenewDays(Math.min(30, Math.max(1, Number(e.target.value))))}
                className="w-full rounded-xl border border-border-light bg-surface-elevated px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowRenewPanel(false)}
                className="flex-1 rounded-xl border border-border-light px-3 py-2 text-sm text-text-secondary hover:bg-surface-secondary"
              >
                {t("form.cancel")}
              </button>
              <button
                onClick={() => {
                  renewMutation.mutate(
                    { recordId: record.id, data: { additionalDays: renewDays } },
                    { onSuccess: () => setShowRenewPanel(false) },
                  );
                }}
                disabled={renewMutation.isPending}
                className="flex-1 rounded-xl bg-brand-500 px-3 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {renewMutation.isPending ? t("form.saving") : t("actions.renew")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
