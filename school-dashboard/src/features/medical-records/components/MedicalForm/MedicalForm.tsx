"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { HeartPulse, User, Stethoscope, Pill, UserRound, Calendar } from "lucide-react";
import { medicalRecordSchema, type MedicalRecordFormValues } from "../../schemas/medical-record-schema";
import {
  useCreateMedicalRecord,
  useStudentMedicalSummary,
  useUpdateMedicalRecord,
} from "@/lib/api/hooks/use-medical-records";
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import { searchStudentOptions, studentOption } from "@/lib/api/entity-lookups";
import { studentsApi } from "@/lib/api/students";
import { medicalRecordsApi } from "@/lib/api/medical-records";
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
  const locale = useLocale();
  const isAr = locale === "ar";
  const router = useRouter();
  const isEdit = !!initialData;

  const createMutation = useCreateMedicalRecord();
  const updateMutation = useUpdateMedicalRecord(initialData?.id ?? "");
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [studentLabel, setStudentLabel] = useState("");
  const [recentDoctors, setRecentDoctors] = useState<
    Array<{ doctorName?: string; doctorNameAr?: string }>
  >([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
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

  const studentId = watch("studentId") ?? "";
  const summaryQuery = useStudentMedicalSummary(isEdit ? "" : studentId);
  const summaryPayload: any = (summaryQuery.data as any)?.data ?? summaryQuery.data;
  const summary = summaryPayload?.data ?? summaryPayload;

  const loadStudentOptions = useCallback(
    (search: string) => searchStudentOptions(search, isAr),
    [isAr],
  );

  // Resolve the label for a pre-selected student so no UUID is ever shown.
  useEffect(() => {
    if (!defaultStudentId) return;
    let cancelled = false;
    studentsApi
      .getById(defaultStudentId)
      .then((response: any) => {
        if (cancelled) return;
        const student = response?.data?.data ?? response?.data ?? response;
        if (student?.id) setStudentLabel(studentOption(student, isAr).label);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [defaultStudentId, isAr]);

  // Doctor: offer the doctors from recent visits and prefill the last one,
  // so the nurse does not retype the same name in both languages every visit.
  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    medicalRecordsApi
      .getAll({ page: 1, limit: 20, sortBy: "date", sortOrder: "desc" })
      .then((response: any) => {
        if (cancelled) return;
        const payload = response?.data ?? response;
        const records: any[] = payload?.data ?? [];
        const seen = new Set<string>();
        const doctors: Array<{ doctorName?: string; doctorNameAr?: string }> = [];
        for (const record of records) {
          const key = `${record.doctorName || ""}|${record.doctorNameAr || ""}`;
          if (key === "|" || seen.has(key)) continue;
          seen.add(key);
          doctors.push({ doctorName: record.doctorName, doctorNameAr: record.doctorNameAr });
          if (doctors.length >= 5) break;
        }
        setRecentDoctors(doctors);
        if (doctors.length && !getValues("doctorName") && !getValues("doctorNameAr")) {
          if (doctors[0].doctorName) setValue("doctorName", doctors[0].doctorName);
          if (doctors[0].doctorNameAr) setValue("doctorNameAr", doctors[0].doctorNameAr);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit]);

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
            label={t("form.fields.student")}
            hint={t("form.hints.student")}
            error={errors.studentId?.message ? t(errors.studentId.message as any) : undefined}
            required
          >
            <AsyncFilterCombobox
              value={studentId}
              valueLabel={studentLabel}
              placeholder={t("form.placeholders.student")}
              searchPlaceholder={t("form.placeholders.studentSearch")}
              loadOptions={loadStudentOptions}
              onChange={(value, option) => {
                setValue("studentId", value, { shouldValidate: true });
                setStudentLabel(value ? option?.label || "" : "");
              }}
              allowClear
            />
          </FormField>

          {studentId && (
            <div className="rounded-xl border border-border-light bg-surface-secondary p-3 text-xs text-text-secondary">
              {summaryQuery.isLoading ? (
                <p>{t("form.overview.loading")}</p>
              ) : summaryQuery.isError ? (
                <p className="text-error-500">{t("form.overview.error")}</p>
              ) : summary ? (
                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                  <span>
                    {t("summary.totalRecords")}:{" "}
                    <strong className="text-text-primary">{summary.totalRecords ?? 0}</strong>
                  </span>
                  <span>
                    {t("summary.lastVisit")}:{" "}
                    <strong className="text-text-primary">
                      {summary.lastVisitDate
                        ? new Date(summary.lastVisitDate).toLocaleDateString(
                            isAr ? "ar-EG" : "en-US",
                          )
                        : t("summary.never")}
                    </strong>
                  </span>
                  <span>
                    {t("form.overview.allergies")}:{" "}
                    <strong className="text-text-primary">
                      {summary.emergencyInfo?.allergies?.length
                        ? summary.emergencyInfo.allergies.join(isAr ? "، " : ", ")
                        : t("summary.unavailable")}
                    </strong>
                  </span>
                  <span>
                    {t("form.overview.bloodType")}:{" "}
                    <strong className="text-text-primary">
                      {summary.emergencyInfo?.bloodType || t("summary.unavailable")}
                    </strong>
                  </span>
                  <span>
                    {t("summary.chronicConditions")}:{" "}
                    <strong className="text-text-primary">
                      {summary.chronicConditions?.length
                        ? summary.chronicConditions.join(isAr ? "، " : ", ")
                        : summary.chronicConditions === null
                          ? t("summary.unavailable")
                          : t("summary.none")}
                    </strong>
                  </span>
                </div>
              ) : null}
            </div>
          )}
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
        {recentDoctors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-text-muted">{t("form.doctorRecent")}:</span>
            {recentDoctors.map((doctor, index) => (
              <button
                key={`${doctor.doctorName || ""}-${doctor.doctorNameAr || ""}-${index}`}
                type="button"
                onClick={() => {
                  setValue("doctorName", doctor.doctorName || "");
                  setValue("doctorNameAr", doctor.doctorNameAr || "");
                }}
                className="rounded-full border border-border-light bg-surface-secondary px-2.5 py-1 text-xs text-text-secondary transition-colors hover:bg-surface-tertiary"
              >
                {(isAr ? doctor.doctorNameAr || doctor.doctorName : doctor.doctorName || doctor.doctorNameAr)}
              </button>
            ))}
          </div>
        )}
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
