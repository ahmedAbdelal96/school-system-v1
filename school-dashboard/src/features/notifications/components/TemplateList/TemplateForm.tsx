"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { useCreateNotificationTemplate, useUpdateNotificationTemplate } from "@/lib/api/hooks/use-notifications";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import type { NotificationTemplateEntity, NotificationType } from "@/types/notifications";

const NOTIFICATION_TYPES: NotificationType[] = [
  "System","Academic","Attendance","Payment","Activity","Message","Announcement","Alert",
];

function buildSchema(t: (k: string) => string) {
  return z.object({
    type: z.enum(["System","Academic","Attendance","Payment","Activity","Message","Announcement","Alert"] as const),
    titleEn: z.string().min(1, t("titleRequired")).max(200),
    titleAr: z.string().min(1, t("titleRequired")).max(200),
    bodyEn: z.string().min(1, t("bodyRequired")).max(1000),
    bodyAr: z.string().min(1, t("bodyRequired")).max(1000),
    variables: z.string().optional(),
    isActive: z.boolean(),
  });
}

type FormValues = {
  type: NotificationType;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  variables?: string;
  isActive: boolean;
};

interface TemplateFormProps {
  initialData?: NotificationTemplateEntity;
  onSuccess: () => void;
  onCancel: () => void;
}

export function TemplateForm({ initialData, onSuccess, onCancel }: TemplateFormProps) {
  const t = useTranslations("notifications");
  const isEdit = !!initialData;

  const createMutation = useCreateNotificationTemplate();
  const updateMutation = useUpdateNotificationTemplate();

  const schema = buildSchema(t);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: initialData?.type ?? "System",
      titleEn: initialData?.titleEn ?? "",
      titleAr: initialData?.titleAr ?? "",
      bodyEn: initialData?.bodyEn ?? "",
      bodyAr: initialData?.bodyAr ?? "",
      variables: initialData?.variables?.join(", ") ?? "",
      isActive: initialData?.isActive ?? true,
    },
  });

  const onSubmit = async (data: FormValues) => {
    const variables = data.variables
      ? data.variables.split(",").map((v) => v.trim()).filter(Boolean)
      : [];

    if (isEdit) {
      await updateMutation.mutateAsync({
        id: initialData!.id,
        data: { ...data, variables },
      });
    } else {
      await createMutation.mutateAsync({ ...data, variables });
    }
    onSuccess();
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Type */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("type")}</label>
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <select
                {...field}
                className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                {NOTIFICATION_TYPES.map((type) => (
                  <option key={type} value={type}>{t(`types.${type}`)}</option>
                ))}
              </select>
            )}
          />
        </div>

        {/* isActive */}
        <div className="flex items-center pt-7">
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={field.value}
                  onChange={field.onChange}
                  className="h-4 w-4 rounded border-border-light accent-primary"
                />
                <span className="text-sm text-text-primary font-medium">{t("active")}</span>
              </label>
            )}
          />
        </div>

        {/* Title EN */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text-primary">
            {t("template.titleEn")} <span className="text-error-500">*</span>
          </label>
          <Controller
            name="titleEn"
            control={control}
            render={({ field }) => (
              <Input {...field} placeholder={t("titleEnPlaceholder")} error={!!errors.titleEn} hint={errors.titleEn?.message} />
            )}
          />
        </div>

        {/* Title AR */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text-primary">
            {t("template.titleAr")} <span className="text-error-500">*</span>
          </label>
          <Controller
            name="titleAr"
            control={control}
            render={({ field }) => (
              <Input {...field} placeholder={t("titleArPlaceholder")} dir="rtl" error={!!errors.titleAr} hint={errors.titleAr?.message} />
            )}
          />
        </div>

        {/* Body EN */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text-primary">
            {t("template.bodyEn")} <span className="text-error-500">*</span>
          </label>
          <Controller
            name="bodyEn"
            control={control}
            render={({ field }) => (
              <textarea
                {...field}
                rows={3}
                placeholder={t("bodyEnPlaceholder")}
                className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
              />
            )}
          />
          {errors.bodyEn && <p className="mt-1 text-xs text-error-500">{errors.bodyEn.message}</p>}
          <p className="mt-1 text-xs text-text-muted">{t("template.variablesHint")}</p>
        </div>

        {/* Body AR */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text-primary">
            {t("template.bodyAr")} <span className="text-error-500">*</span>
          </label>
          <Controller
            name="bodyAr"
            control={control}
            render={({ field }) => (
              <textarea
                {...field}
                rows={3}
                dir="rtl"
                placeholder={t("bodyArPlaceholder")}
                className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
              />
            )}
          />
          {errors.bodyAr && <p className="mt-1 text-xs text-error-500">{errors.bodyAr.message}</p>}
        </div>

        {/* Variables */}
        <div className="col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("template.variables")}</label>
          <Controller
            name="variables"
            control={control}
            render={({ field }) => (
              <Input {...field} placeholder={t("template.variablesPlaceholder")} />
            )}
          />
          <p className="mt-1 text-xs text-text-muted">{t("template.variablesCommaHint")}</p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={isBusy}>
          {isBusy ? t("saving") : isEdit ? t("update") : t("create")}
        </Button>
      </div>
    </form>
  );
}
