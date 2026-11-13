"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { BookOpen, X } from "lucide-react";
import { borrowSchema, type BorrowFormValues } from "../schemas/book-schema";
import { useBorrowBook } from "@/lib/api/hooks/use-library";

interface BorrowFormProps {
  onClose: () => void;
  defaultBookId?: string;
  defaultStudentId?: string;
}

export function BorrowForm({ onClose, defaultBookId, defaultStudentId }: BorrowFormProps) {
  const t = useTranslations("library");
  const borrowMutation = useBorrowBook();

  const [today] = React.useState(() => new Date().toISOString().split("T")[0]);
  const [defaultReturn] = React.useState(() =>
    new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BorrowFormValues>({
    resolver: zodResolver(borrowSchema),
    defaultValues: {
      bookId: defaultBookId ?? "",
      studentId: defaultStudentId ?? "",
      borrowDate: today,
      expectedReturnDate: defaultReturn,
    },
  });

  const onSubmit = (values: BorrowFormValues) => {
    const payload = {
      bookId: values.bookId,
      studentId: values.studentId || undefined,
      borrowDate: values.borrowDate || undefined,
      expectedReturnDate: values.expectedReturnDate || undefined,
    };
    borrowMutation.mutate(payload, { onSuccess: onClose });
  };

  return (
    <div className="rounded-2xl border border-brand-500/20 bg-surface-elevated p-5 shadow-theme-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10">
            <BookOpen className="h-4 w-4 text-brand-500" />
          </div>
          <h3 className="text-sm font-semibold text-text-primary">{t("form.borrowTitle")}</h3>
        </div>
        <button onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-secondary">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-text-secondary">
              {t("form.fields.bookId")} <span className="text-error-500">*</span>
            </label>
            <input
              {...register("bookId")}
              placeholder={t("form.placeholders.bookId")}
              className={inputCls(!!errors.bookId)}
            />
            {errors.bookId && <p className="text-[11px] text-error-500">{t(errors.bookId.message as any)}</p>}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-text-secondary">{t("form.fields.studentId")}</label>
            <input
              {...register("studentId")}
              placeholder={t("form.placeholders.studentId")}
              className={inputCls(!!errors.studentId)}
            />
            {errors.studentId && <p className="text-[11px] text-error-500">{t(errors.studentId.message as any)}</p>}
            <p className="text-[11px] text-text-muted">{t("form.hints.studentId")}</p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-text-secondary">{t("form.fields.borrowDate")}</label>
            <input {...register("borrowDate")} type="date" className={inputCls(false)} />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-text-secondary">{t("form.fields.returnDate")}</label>
            <input {...register("expectedReturnDate")} type="date" className={inputCls(false)} />
          </div>
        </div>

        <div className="flex gap-2 border-t border-border-light pt-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-border-light px-3 py-2 text-sm text-text-secondary hover:bg-surface-secondary"
          >
            {t("form.cancel")}
          </button>
          <button
            type="submit"
            disabled={borrowMutation.isPending}
            className="flex-1 rounded-xl bg-brand-500 px-3 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {borrowMutation.isPending ? t("form.saving") : t("actions.confirmBorrow")}
          </button>
        </div>
      </form>
    </div>
  );
}

function inputCls(hasError: boolean) {
  return [
    "w-full rounded-xl border px-3 py-2 text-sm text-text-primary placeholder:text-text-muted",
    "focus:outline-none focus:ring-2 transition-colors",
    hasError
      ? "border-error-500 bg-error-500/5 focus:border-error-500 focus:ring-error-500/20"
      : "border-border-light bg-surface-elevated focus:border-brand-500 focus:ring-brand-500/20",
  ].join(" ");
}
