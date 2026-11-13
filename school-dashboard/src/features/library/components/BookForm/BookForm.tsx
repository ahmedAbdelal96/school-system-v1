"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { bookSchema, type BookFormValues } from "../../schemas/book-schema";
import { useCreateBook, useUpdateBook } from "@/lib/api/hooks/use-library";
import type { BookEntity } from "@/types/library";

interface BookFormProps {
  initialData?: BookEntity;
  redirectPath?: string;
}

export function BookForm({ initialData, redirectPath }: BookFormProps) {
  const t = useTranslations("library");
  const router = useRouter();
  const isEdit = !!initialData;

  const createMutation = useCreateBook();
  const updateMutation = useUpdateBook(initialData?.id ?? "");
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BookFormValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      titleAr: initialData?.titleAr ?? "",
      author: initialData?.author ?? "",
      authorAr: initialData?.authorAr ?? "",
      isbn: initialData?.isbn ?? "",
      available: initialData?.available ?? true,
    },
  });

  const onSubmit = (values: BookFormValues) => {
    const payload = {
      ...values,
      titleAr: values.titleAr || undefined,
      author: values.author || undefined,
      authorAr: values.authorAr || undefined,
    };

    const options = {
      onSuccess: () => redirectPath && router.push(redirectPath),
    };

    if (isEdit) {
      updateMutation.mutate(payload, options);
    } else {
      createMutation.mutate(payload, options);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      {/* Book details section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-border-light pb-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
            <BookOpen className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-semibold text-text-primary">{t("form.sections.bookInfo")}</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Title EN */}
          <Field label={t("form.fields.title")} error={errors.title?.message ? t(errors.title.message as any) : undefined} required>
            <input {...register("title")} placeholder={t("form.placeholders.title")} className={inputCls(!!errors.title)} />
          </Field>

          {/* Title AR */}
          <Field label={t("form.fields.titleAr")}>
            <input {...register("titleAr")} dir="rtl" placeholder={t("form.placeholders.titleAr")} className={inputCls(false)} />
          </Field>

          {/* Author EN */}
          <Field label={t("form.fields.author")}>
            <input {...register("author")} placeholder={t("form.placeholders.author")} className={inputCls(false)} />
          </Field>

          {/* Author AR */}
          <Field label={t("form.fields.authorAr")}>
            <input {...register("authorAr")} dir="rtl" placeholder={t("form.placeholders.authorAr")} className={inputCls(false)} />
          </Field>
        </div>

        {/* ISBN */}
        <Field label={t("form.fields.isbn")} error={errors.isbn?.message ? t(errors.isbn.message as any) : undefined} required hint={t("form.hints.isbn")}>
          <input {...register("isbn")} placeholder={t("form.placeholders.isbn")} className={inputCls(!!errors.isbn)} />
        </Field>

        {/* Availability */}
        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input {...register("available")} type="checkbox" className="h-4 w-4 rounded border-border-light text-brand-500 focus:ring-brand-500/20" />
          <span className="text-sm font-medium text-text-primary">{t("form.fields.available")}</span>
        </label>
      </section>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 border-t border-border-light pt-6">
        <button
          type="button"
          onClick={() => redirectPath ? router.push(redirectPath) : router.back()}
          disabled={isPending}
          className="rounded-xl border border-border-light bg-surface-elevated px-5 py-2.5 text-sm font-medium text-text-secondary hover:bg-surface-secondary disabled:opacity-50"
        >
          {t("form.cancel")}
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 disabled:opacity-50"
        >
          <BookOpen className="h-4 w-4" />
          {isPending ? t("form.saving") : isEdit ? t("form.update") : t("form.submit")}
        </button>
      </div>
    </form>
  );
}

function Field({ label, hint, error, required, children }: {
  label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-text-primary">
        {label}{required && <span className="ms-1 text-error-500">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-text-muted">{hint}</p>}
      {error && <p className="text-xs text-error-500">{error}</p>}
    </div>
  );
}

function inputCls(hasError: boolean) {
  return [
    "w-full rounded-xl border px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted",
    "focus:outline-none focus:ring-2 transition-colors",
    hasError
      ? "border-error-500 bg-error-500/5 focus:border-error-500 focus:ring-error-500/20"
      : "border-border-light bg-surface-elevated focus:border-brand-500 focus:ring-brand-500/20",
  ].join(" ");
}
