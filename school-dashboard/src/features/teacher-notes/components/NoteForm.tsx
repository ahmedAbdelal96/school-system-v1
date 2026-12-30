"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Lock, Globe, FileText, X } from "lucide-react";
import { teacherNoteSchema, type TeacherNoteFormValues } from "../schemas/teacher-note-schema";
import { useCreateTeacherNote, useUpdateTeacherNote } from "@/lib/api/hooks/use-teacher-notes";
import type { TeacherNoteEntity } from "@/types/teacher-notes";
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import { searchStudentOptions, studentOption } from "@/lib/api/entity-lookups";
import { studentsApi } from "@/lib/api/students";
import { useMe } from "@/lib/api/hooks/use-me";

interface NoteFormProps {
  /** Pre-populated when editing */
  initialData?: TeacherNoteEntity;
  /** Called when form is submitted or cancelled */
  onClose: () => void;
  /** Pre-fill studentId (e.g. from student profile page) */
  defaultStudentId?: string;
  /** Pre-fill teacherId (e.g. auto-filled from auth context) */
  defaultTeacherId?: string;
}

export function NoteForm({ initialData, onClose, defaultStudentId, defaultTeacherId }: NoteFormProps) {
  const t = useTranslations("teacherNotes");
  const locale = useLocale();
  const isAr = locale === "ar";
  const { data: me } = useMe();
  const [studentLabel, setStudentLabel] = useState("");
  const isEdit = !!initialData;

  const createMutation = useCreateTeacherNote();
  const updateMutation = useUpdateTeacherNote(initialData?.id ?? "");
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<TeacherNoteFormValues>({
    resolver: zodResolver(teacherNoteSchema),
    defaultValues: {
      studentId: defaultStudentId ?? initialData?.studentId ?? "",
      teacherId: defaultTeacherId ?? initialData?.teacherId ?? "",
      note: initialData?.note ?? "",
      isPrivate: initialData?.isPrivate ?? true,
      date: initialData?.date
        ? initialData.date.split("T")[0]
        : new Date().toISOString().split("T")[0],
    },
  });

  // Sync defaultStudentId / defaultTeacherId when they change (e.g. parent passes prop late)
  useEffect(() => {
    if (defaultStudentId) setValue("studentId", defaultStudentId);
  }, [defaultStudentId, setValue]);

  useEffect(() => {
    if (defaultTeacherId) setValue("teacherId", defaultTeacherId);
  }, [defaultTeacherId, setValue]);

  // The note author is the signed-in user; never ask for a teacher UUID.
  useEffect(() => {
    if (!defaultTeacherId && !initialData?.teacherId && me?.user?.id) {
      setValue("teacherId", me.user.id);
    }
  }, [defaultTeacherId, initialData?.teacherId, me?.user?.id, setValue]);

  const studentId = watch("studentId");
  const loadStudentOptions = useCallback(
    (search: string) => searchStudentOptions(search, isAr),
    [isAr],
  );

  // Resolve labels for pre-selected / existing students (name, never UUID).
  useEffect(() => {
    const presetId = defaultStudentId ?? initialData?.studentId;
    if (!presetId) return;
    let cancelled = false;
    studentsApi
      .getById(presetId)
      .then((response: any) => {
        if (cancelled) return;
        const student = response?.data?.data ?? response?.data ?? response;
        if (student?.id) setStudentLabel(studentOption(student, isAr).label);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [defaultStudentId, initialData?.studentId, isAr]);

  const isPrivate = watch("isPrivate");

  const onSubmit = (values: TeacherNoteFormValues) => {
    const payload = {
      ...values,
      isPrivate: values.isPrivate ?? true,
    };

    if (isEdit) {
      updateMutation.mutate(payload, { onSuccess: () => { reset(); onClose(); } });
    } else {
      createMutation.mutate(payload, { onSuccess: () => { reset(); onClose(); } });
    }
  };

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-sm">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10">
            <FileText className="h-4 w-4 text-brand-500" />
          </div>
          <h3 className="text-sm font-semibold text-text-primary">
            {isEdit ? t("form.editTitle") : t("form.createTitle")}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-secondary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* IDs row */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <AsyncFilterCombobox
              label={`${t("form.fields.student")} *`}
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
            {errors.studentId && (
              <p className="text-[11px] text-error-500">{t(errors.studentId.message as any)}</p>
            )}
          </div>

          <input type="hidden" {...register("teacherId")} />
          <div className="space-y-1 rounded-xl border border-dashed border-border-light bg-surface-secondary px-3 py-2 text-xs text-text-muted">
            {locale === "ar"
              ? "سيتم ربط الملاحظة بالحساب الحالي تلقائياً"
              : "This note will be linked automatically to your signed-in account"}
            {errors.teacherId && (
              <p className="mt-1 text-[11px] text-error-500">{t(errors.teacherId.message as any)}</p>
            )}
          </div>
        </div>

        {/* Note content */}
        <div className="space-y-1">
          <label className="block text-xs font-medium text-text-secondary">
            {t("form.fields.note")} <span className="text-error-500">*</span>
          </label>
          <textarea
            {...register("note")}
            rows={4}
            placeholder={t("form.placeholders.note")}
            className={`${inputCls(!!errors.note)} resize-none`}
          />
          {errors.note && (
            <p className="text-[11px] text-error-500">{t(errors.note.message as any)}</p>
          )}
        </div>

        {/* Date + Privacy row */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[140px] space-y-1">
            <label className="block text-xs font-medium text-text-secondary">
              {t("form.fields.date")}
            </label>
            <input
              {...register("date")}
              type="date"
              className={inputCls(false)}
            />
          </div>

          {/* Privacy toggle */}
          <div className="flex items-center gap-2 rounded-xl border border-border-light bg-surface-secondary p-1">
            <button
              type="button"
              onClick={() => setValue("isPrivate", true)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isPrivate
                  ? "bg-warning-500/15 text-warning-600 shadow-sm"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              <Lock className="h-3 w-3" />
              {t("privacy.private")}
            </button>
            <button
              type="button"
              onClick={() => setValue("isPrivate", false)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                !isPrivate
                  ? "bg-success-500/15 text-success-600 shadow-sm"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              <Globe className="h-3 w-3" />
              {t("privacy.public")}
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-border-light pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-xl border border-border-light px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-secondary disabled:opacity-50"
          >
            {t("form.cancel")}
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600 disabled:opacity-50"
          >
            {isPending ? t("form.saving") : isEdit ? t("form.update") : t("form.submit")}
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
