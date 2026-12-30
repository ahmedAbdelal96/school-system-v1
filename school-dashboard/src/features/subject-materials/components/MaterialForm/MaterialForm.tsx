"use client";

import { useCallback, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useCreateSubjectMaterial, useUpdateSubjectMaterial } from "@/lib/api/hooks/use-subject-materials";
import { materialSchema, MATERIAL_TYPES, MaterialFormValues } from "../../schemas/material-schema";
import type { SubjectMaterialEntity } from "@/types/subject-materials";
import Button from "@/components/ui/button/Button";
import AsyncFilterCombobox from "@/components/form/AsyncFilterCombobox";
import { SearchableCombobox, type ComboboxOption } from "@/components/ui/searchable-combobox";
import { searchSubjectOptions } from "@/lib/api/entity-lookups";
import { teacherSubjectsApi } from "@/lib/api/teacher-subjects";
import { useMe } from "@/lib/api/hooks/use-me";
import Input from "@/components/form/input/InputField";
import {
  FormSection,
  FormSectionContent,
  FormSectionHeader,
  FormSectionTitle,
  FormSectionDescription,
  FormActions,
} from "@/components/ui/form";

interface MaterialFormProps {
  initialData?: SubjectMaterialEntity;
  redirectPath?: string; // where to go after save
}

export function MaterialForm({ initialData, redirectPath }: MaterialFormProps) {
  const t = useTranslations("subjectMaterials");
  const router = useRouter();
  const locale = useLocale();
  const isAr = locale === "ar";
  const isEdit = !!initialData;
  const { data: me } = useMe();
  const isTeacher = (me?.user?.roles ?? []).includes("Teacher" as never);
  const [subjectLabel, setSubjectLabel] = useState(
    (isAr ? initialData?.subjectNameAr || initialData?.subjectName : initialData?.subjectName || initialData?.subjectNameAr) || "",
  );

  // A teacher may only add materials for subjects assigned to them (enforced
  // server-side), so offer exactly those; other roles search all subjects.
  const mySubjectsQuery = useQuery({
    queryKey: ["teacher-subjects", "me"],
    queryFn: async () => {
      const response: any = await teacherSubjectsApi.getMyTeacherSubjects();
      const payload = response?.data ?? response;
      return (Array.isArray(payload) ? payload : payload?.data ?? []) as any[];
    },
    enabled: isTeacher,
    retry: false,
  });
  const assignedSubjectOptions = useMemo<ComboboxOption[]>(() => {
    const seen = new Set<string>();
    const options: ComboboxOption[] = [];
    for (const assignment of mySubjectsQuery.data ?? []) {
      const subject = assignment.subjects;
      const subjectId = assignment.subjectId || subject?.id;
      if (!subjectId || seen.has(subjectId)) continue;
      seen.add(subjectId);
      options.push({
        value: subjectId,
        label:
          (isAr ? subject?.nameAr || subject?.name : subject?.name || subject?.nameAr) ||
          subjectId,
        description: subject?.code,
      });
    }
    return options;
  }, [mySubjectsQuery.data, isAr]);
  const useAssignedSubjects = isTeacher && !mySubjectsQuery.isError;

  const loadSubjectOptions = useCallback(
    (search: string) => searchSubjectOptions(search, isAr),
    [isAr],
  );

  const teacherDisplayName =
    (isAr
      ? initialData?.teacherNameAr || initialData?.teacherName || me?.user?.nameAr || me?.user?.fullName
      : initialData?.teacherName || initialData?.teacherNameAr || me?.user?.fullName || me?.user?.nameAr) ||
    t("form.teacherCurrentUser");

  const createMutation = useCreateSubjectMaterial();
  const updateMutation = useUpdateSubjectMaterial();

  const schema = materialSchema(t);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<MaterialFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subjectId: initialData?.subjectId ?? "",
      title: initialData?.title ?? "",
      titleAr: initialData?.titleAr ?? "",
      description: initialData?.description ?? "",
      materialType: initialData?.materialType ?? "Document",
      fileUrl: initialData?.fileUrl ?? "",
      externalUrl: initialData?.externalUrl ?? "",
      fileSize: initialData?.fileSize,
      isVisible: initialData?.isVisible ?? true,
    },
  });

  const selectedType = watch("materialType");
  const isLink = selectedType === "Link";

  const onSubmit = async (data: MaterialFormValues) => {
    // teacherId is derived server-side from the signed-in teacher.
    const payload = {
      subjectId: data.subjectId,
      title: data.title,
      titleAr: data.titleAr || undefined,
      description: data.description || undefined,
      materialType: data.materialType,
      fileUrl: data.fileUrl || undefined,
      externalUrl: data.externalUrl || undefined,
      fileSize: data.fileSize,
      isVisible: data.isVisible,
    };

    if (isEdit) {
      await updateMutation.mutateAsync({ id: initialData!.id, data: payload });
    } else {
      await createMutation.mutateAsync(payload);
    }

    const target = redirectPath ?? `/${locale}/admin/academics/subject-materials`;
    router.push(target);
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

      {/* IDs Section */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t("form.ids")}</FormSectionTitle>
          <FormSectionDescription>{t("form.idsHint")}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.subject")} <span className="text-error-500">*</span>
            </label>
            {useAssignedSubjects ? (
              <>
                <SearchableCombobox
                  value={watch("subjectId")}
                  valueLabel={subjectLabel}
                  options={assignedSubjectOptions}
                  placeholder={t("form.subjectPlaceholder")}
                  searchPlaceholder={t("form.subjectSearch")}
                  emptyText={
                    mySubjectsQuery.isLoading ? t("form.subjectLoading") : t("form.noAssignedSubjects")
                  }
                  loading={mySubjectsQuery.isLoading}
                  loadingText={t("form.subjectLoading")}
                  onChange={(value, option) => {
                    setValue("subjectId", value, { shouldValidate: true });
                    setSubjectLabel(value ? option?.label || "" : "");
                  }}
                  allowClear
                />
                {!mySubjectsQuery.isLoading && assignedSubjectOptions.length === 0 && (
                  <p className="mt-1 text-xs text-warning-600">{t("form.noAssignedSubjectsHint")}</p>
                )}
              </>
            ) : (
              <AsyncFilterCombobox
                value={watch("subjectId")}
                valueLabel={subjectLabel}
                placeholder={t("form.subjectPlaceholder")}
                searchPlaceholder={t("form.subjectSearch")}
                loadOptions={loadSubjectOptions}
                onChange={(value, option) => {
                  setValue("subjectId", value, { shouldValidate: true });
                  setSubjectLabel(value ? option?.label || "" : "");
                }}
                allowClear
              />
            )}
            {errors.subjectId?.message && (
              <p className="mt-1 text-xs text-error-500">{errors.subjectId.message}</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.teacher")}
            </label>
            <div className="flex h-11 items-center rounded-md border border-dashed border-border-light bg-surface-secondary px-3 text-sm text-text-secondary">
              {teacherDisplayName}
            </div>
            <p className="mt-1 text-xs text-text-muted">{t("form.teacherHint")}</p>
          </div>
        </FormSectionContent>
      </FormSection>

      {/* Content Section */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t("form.content")}</FormSectionTitle>
          <FormSectionDescription>{t("form.contentHint")}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          {/* Title EN */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.title")} <span className="text-error-500">*</span>
            </label>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("form.titlePlaceholder")}
                  error={!!errors.title}
                  hint={errors.title?.message}
                />
              )}
            />
          </div>

          {/* Title AR */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.titleAr")}
            </label>
            <Controller
              name="titleAr"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("form.titleArPlaceholder")}
                  dir="rtl"
                />
              )}
            />
          </div>

          {/* Description */}
          <div className="col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.description")}
            </label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  rows={3}
                  placeholder={t("form.descriptionPlaceholder")}
                  className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
                />
              )}
            />
          </div>
        </FormSectionContent>
      </FormSection>

      {/* File Section */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t("form.file")}</FormSectionTitle>
          <FormSectionDescription>{t("form.fileHint")}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          {/* Material Type */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.type")} <span className="text-error-500">*</span>
            </label>
            <Controller
              name="materialType"
              control={control}
              render={({ field }) => (
                <select
                  {...field}
                  className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                >
                  {MATERIAL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`types.${type}`)}
                    </option>
                  ))}
                </select>
              )}
            />
          </div>

          {/* Visibility */}
          <div className="flex items-center pt-7">
            <Controller
              name="isVisible"
              control={control}
              render={({ field }) => (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={field.value}
                    onChange={field.onChange}
                    className="h-4 w-4 rounded border-border-light accent-primary"
                  />
                  <span className="text-sm font-medium text-text-primary">
                    {t("form.visibleToStudents")}
                  </span>
                </label>
              )}
            />
          </div>

          {/* External URL (required for Link, optional for others) */}
          <div className="col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {isLink ? (
                <>{t("form.externalUrl")} <span className="text-error-500">*</span></>
              ) : (
                t("form.externalUrl")
              )}
            </label>
            <Controller
              name="externalUrl"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("form.externalUrlPlaceholder")}
                  error={!!errors.externalUrl}
                  hint={errors.externalUrl?.message}
                />
              )}
            />
            {isLink && (
              <p className="mt-1 text-xs text-text-muted">{t("form.externalUrlHint")}</p>
            )}
          </div>

          {/* File URL (for uploaded files) */}
          {!isLink && (
            <div className="col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                {t("form.fileUrl")}
              </label>
              <Controller
                name="fileUrl"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    placeholder={t("form.fileUrlPlaceholder")}
                    error={!!errors.fileUrl}
                    hint={errors.fileUrl?.message}
                  />
                )}
              />
              <p className="mt-1 text-xs text-text-muted">{t("form.fileUrlHint")}</p>
            </div>
          )}
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => router.back()}
        >
          {t("form.cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={isBusy}>
          {isBusy
            ? t("form.saving")
            : isEdit
            ? t("form.update")
            : t("form.create")}
        </Button>
      </FormActions>
    </form>
  );
}
