"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useCreateSubjectMaterial, useUpdateSubjectMaterial } from "@/lib/api/hooks/use-subject-materials";
import { materialSchema, MATERIAL_TYPES, MaterialFormValues } from "../../schemas/material-schema";
import type { SubjectMaterialEntity } from "@/types/subject-materials";
import Button from "@/components/ui/button/Button";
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
  const isEdit = !!initialData;

  const createMutation = useCreateSubjectMaterial();
  const updateMutation = useUpdateSubjectMaterial();

  const schema = materialSchema(t);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<MaterialFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subjectId: initialData?.subjectId ?? "",
      teacherId: initialData?.teacherId ?? "",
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
    const payload = {
      subjectId: data.subjectId,
      teacherId: data.teacherId,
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
              {t("form.subjectId")} <span className="text-error-500">*</span>
            </label>
            <Controller
              name="subjectId"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("form.subjectIdPlaceholder")}
                  error={!!errors.subjectId}
                  hint={errors.subjectId?.message}
                />
              )}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("form.teacherId")} <span className="text-error-500">*</span>
            </label>
            <Controller
              name="teacherId"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("form.teacherIdPlaceholder")}
                  error={!!errors.teacherId}
                  hint={errors.teacherId?.message}
                />
              )}
            />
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
