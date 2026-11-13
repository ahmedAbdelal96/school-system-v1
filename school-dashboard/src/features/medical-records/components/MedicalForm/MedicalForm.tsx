"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { HeartPulse, User, Stethoscope, Pill, UserRound, Calendar } from "lucide-react";
import { medicalRecordSchema, type MedicalRecordFormValues } from "../../schemas/medical-record-schema";
import { useCreateMedicalRecord, useUpdateMedicalRecord } from "@/lib/api/hooks/use-medical-records";
import type { MedicalRecordEntity } from "@/types/medical-records";

interface MedicalFormProps {
  /** Pre-populated data when editing */
  initialData?: MedicalRecordEntity;
  /** Where to navigate after save */
  redirectPath?: string;
  /** Pre-set studentId (e.g. when creating from a student's profile) */
  defaultStudentId?: string;
}

export function MedicalForm({ initialData, redirectPath, defaultStudentId }: MedicalFormProps) {
  const t = useTranslations("medicalRecords");
  const router = useRouter();
  const isEdit = !!initialData;

  const createMutation = useCreateMedicalRecord();
  const updateMutation = useUpdateMedicalRecord(initialData?.id ?? "");
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MedicalRecordFormValues>({
    resolver: zodResolver(medicalRecordSchema),
    defaultValues: {
      studentId: defaultStudentId ?? initialData?.studentId ?? "",
      diagnosis: initialData?.diagnosis ?? "",
      treatment: initialData?.treatment ?? "",
      doctorName: initialData?.doctorName ?? "",
      doctorNameAr: initialData?.doctorNameAr ?? "",
      // Format date to YYYY-MM-DD for <input type="date">
      date: initialData?.date
        ? initialData.date.split("T")[0]
        : new Date().toISOString().split("T")[0],
    },
  });

  const onSubmit = (values: MedicalRecordFormValues) => {
    const payload = {
      ...values,
      // Send undefined instead of empty strings to avoid backend rejecting empty optionals
      treatment: values.treatment || undefined,
      doctorName: values.doctorName || undefined,
      doctorNameAr: values.doctorNameAr || undefined,
    };

    if (isEdit) {
      // PUT — omit studentId (backend ignores it on update)
      const { studentId: _skip, ...updatePayload } = payload;
      updateMutation.mutate(updatePayload, {
        onSuccess: () => redirectPath && router.push(redirectPath),
      });
    } else {
      createMutation.mutate(payload as Required<Pick<typeof payload, "studentId">> & typeof payload, {
        onSuccess: () => redirectPath && router.push(redirectPath),
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      {/* ── Section: Patient ────────────────────────────────────────────── */}
      {!isEdit && (
        <FormSection
          icon={<User className="h-4 w-4" />}
          title={t("form.sections.patient")}
        >
          <FormField
            label={t("form.fields.studentId")}
            hint={t("form.hints.studentId")}
            error={errors.studentId?.message ? t(errors.studentId.message as any) : undefined}
            required
          >
            <input
              {...register("studentId")}
              placeholder={t("form.placeholders.studentId")}
              className={inputCls(!!errors.studentId)}
            />
          </FormField>
        </FormSection>
      )}

      {/* ── Section: Medical Info ────────────────────────────────────────── */}
      <FormSection
        icon={<Stethoscope className="h-4 w-4" />}
        title={t("form.sections.medicalInfo")}
      >
        {/* Diagnosis */}
        <FormField
          label={t("form.fields.diagnosis")}
          error={errors.diagnosis?.message ? t(errors.diagnosis.message as any) : undefined}
          required
        >
          <textarea
            {...register("diagnosis")}
            rows={3}
            placeholder={t("form.placeholders.diagnosis")}
            className={`${inputCls(!!errors.diagnosis)} resize-none`}
          />
        </FormField>

        {/* Treatment */}
        <FormField label={t("form.fields.treatment")}>
          <textarea
            {...register("treatment")}
            rows={3}
            placeholder={t("form.placeholders.treatment")}
            className={`${inputCls(false)} resize-none`}
          />
        </FormField>
      </FormSection>

      {/* ── Section: Doctor & Date ───────────────────────────────────────── */}
      <FormSection
        icon={<UserRound className="h-4 w-4" />}
        title={t("form.sections.doctor")}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label={t("form.fields.doctorName")}>
            <input
              {...register("doctorName")}
              placeholder={t("form.placeholders.doctorName")}
              className={inputCls(false)}
            />
          </FormField>

          <FormField label={t("form.fields.doctorNameAr")}>
            <input
              {...register("doctorNameAr")}
              dir="rtl"
              placeholder={t("form.placeholders.doctorNameAr")}
              className={inputCls(false)}
            />
          </FormField>
        </div>

        <FormField
          label={t("form.fields.date")}
          hint={t("form.hints.date")}
        >
          <div className="relative">
            <Calendar className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              {...register("date")}
              type="date"
              className={`${inputCls(false)} ps-9`}
            />
          </div>
        </FormField>
      </FormSection>

      {/* ── Actions ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-end gap-3 border-t border-border-light pt-6">
        <button
          type="button"
          onClick={() => redirectPath ? router.push(redirectPath) : router.back()}
          disabled={isPending}
          className="rounded-xl border border-border-light bg-surface-elevated px-5 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-secondary disabled:opacity-50"
        >
          {t("form.cancel")}
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600 disabled:opacity-50"
        >
          <HeartPulse className="h-4 w-4" />
          {isPending
            ? t("form.saving")
            : isEdit
            ? t("form.update")
            : t("form.submit")}
        </button>
      </div>
    </form>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function FormSection({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-border-light pb-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
          {icon}
        </span>
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function FormField({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-text-primary">
        {label}
        {required && <span className="ms-1 text-error-500">*</span>}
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
