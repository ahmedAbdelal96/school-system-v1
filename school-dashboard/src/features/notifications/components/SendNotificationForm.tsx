"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { DataTable } from "@/components/ui/data-table/DataTable";
import type { ColumnDef } from "@/components/ui/data-table/types";
import Select from "@/components/form/Select";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";
import {
  FormActions,
  FormSection,
  FormSectionContent,
  FormSectionDescription,
  FormSectionHeader,
  FormSectionTitle,
} from "@/components/ui/form";
import { useClassesList } from "@/lib/api/hooks/use-classes";
import { useGradeLevelList } from "@/lib/api/hooks/use-grade-levels";
import {
  useBulkSendNotification,
  useNotificationRecipients,
  useSendNotification,
  useSendTestNotification,
} from "@/lib/api/hooks/use-notifications";
import type {
  NotificationPriority,
  NotificationRecipientEntity,
  NotificationRecipientRole,
  NotificationRecipientStatus,
  NotificationType,
  QueryNotificationRecipientsDto,
} from "@/types/notifications";

const NOTIFICATION_TYPES: NotificationType[] = [
  "System",
  "Academic",
  "Attendance",
  "Payment",
  "Activity",
  "Message",
  "Announcement",
  "Alert",
];

const PRIORITIES: NotificationPriority[] = ["Low", "Medium", "High", "Urgent"];

const RECIPIENT_ROLES: NotificationRecipientRole[] = [
  "Student",
  "Parent",
  "Teacher",
  "Staff",
  "Admin",
  "Manager",
  "Accountant",
  "Receptionist",
  "Nurse",
  "Librarian",
  "BusDriver",
];

const RECIPIENT_STATUSES: NotificationRecipientStatus[] = [
  "Active",
  "Inactive",
  "Suspended",
  "Pending",
  "Locked",
];

function buildSchema(t: (k: string) => string) {
  return z.object({
    type: z.enum(
      ["System", "Academic", "Attendance", "Payment", "Activity", "Message", "Announcement", "Alert"] as const,
    ),
    priority: z.enum(["Low", "Medium", "High", "Urgent"] as const),
    title: z.string().min(1, t("titleRequired")).max(200),
    titleAr: z.string().optional(),
    body: z.string().min(1, t("bodyRequired")).max(1000),
    actionUrl: z.string().optional(),
    sendEmail: z.boolean(),
    sendPush: z.boolean(),
    sendSms: z.boolean(),
  });
}

type FormValues = {
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  titleAr?: string;
  body: string;
  actionUrl?: string;
  sendEmail: boolean;
  sendPush: boolean;
  sendSms: boolean;
};

function buildIdempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function SendNotificationForm() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const isAr = locale.startsWith("ar");
  const sendOne = useSendNotification();
  const sendBulk = useBulkSendNotification();
  const sendTest = useSendTestNotification();

  const [search, setSearch] = useState("");
  const [role, setRole] = useState<NotificationRecipientRole | "">("");
  const [status, setStatus] = useState<NotificationRecipientStatus | "">("");
  const [classId, setClassId] = useState("");
  const [gradeLevelId, setGradeLevelId] = useState("");
  const [requiresEmail, setRequiresEmail] = useState(false);
  const [requiresPhone, setRequiresPhone] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([]);

  const recipientsQuery: QueryNotificationRecipientsDto = {
    page,
    limit,
    search: search || undefined,
    role: role || undefined,
    status: status || undefined,
    classId: classId || undefined,
    gradeLevelId: gradeLevelId || undefined,
    requiresEmail: requiresEmail || undefined,
    requiresPhone: requiresPhone || undefined,
  };

  const { data: recipientsData, isLoading: recipientsLoading } =
    useNotificationRecipients(recipientsQuery);
  const recipients = recipientsData?.data || [];

  const { data: classesData } = useClassesList({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const { data: gradeLevelsData } = useGradeLevelList({
    page: 1,
    limit: 100,
    sortBy: "displayOrder",
    sortOrder: "asc",
  });

  const classes = classesData?.data || [];
  const gradeLevels = gradeLevelsData?.data || [];

  const schema = buildSchema(t);
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: "System",
      priority: "Medium",
      title: "",
      titleAr: "",
      body: "",
      actionUrl: "",
      sendPush: true,
      sendEmail: false,
      sendSms: false,
    },
  });

  const columns = useMemo<ColumnDef<NotificationRecipientEntity>[]>(
    () => [
      {
        id: "name",
        header: t("recipientWorkspace.columns.name"),
        accessor: (row) => (isAr ? row.nameAr || row.fullName : row.fullName),
      },
      {
        id: "role",
        header: t("recipientWorkspace.columns.role"),
        accessor: (row) => t(`recipientWorkspace.roles.${row.role}`),
      },
      {
        id: "status",
        header: t("recipientWorkspace.columns.status"),
        accessor: (row) => t(`recipientWorkspace.statuses.${row.status}`),
      },
      {
        id: "class",
        header: t("recipientWorkspace.columns.class"),
        accessor: (row) =>
          isAr ? row.classNameAr || row.className || "-" : row.className || "-",
      },
      {
        id: "email",
        header: t("recipientWorkspace.columns.email"),
        accessor: (row) => row.email || "-",
      },
      {
        id: "phone",
        header: t("recipientWorkspace.columns.phone"),
        accessor: (row) => row.phone || "-",
      },
    ],
    [isAr, t],
  );

  const resetRecipientFilters = () => {
    setSearch("");
    setRole("");
    setStatus("");
    setClassId("");
    setGradeLevelId("");
    setRequiresEmail(false);
    setRequiresPhone(false);
    setPage(1);
  };

  const onSubmit = async (values: FormValues) => {
    if (selectedRecipientIds.length === 0) {
      return;
    }

    const confirmed = window.confirm(
      t("recipientWorkspace.confirmSend", { count: selectedRecipientIds.length }),
    );
    if (!confirmed) {
      return;
    }

    if (selectedRecipientIds.length === 1) {
      await sendOne.mutateAsync({
        userId: selectedRecipientIds[0],
        type: values.type,
        priority: values.priority,
        title: values.title,
        titleAr: values.titleAr || undefined,
        body: values.body,
        actionUrl: values.actionUrl || undefined,
        sendPushEnabled: values.sendPush,
        sendEmailEnabled: values.sendEmail,
        sendSmsEnabled: values.sendSms,
        idempotencyKey: buildIdempotencyKey("notify-single"),
      });
    } else {
      await sendBulk.mutateAsync({
        userIds: selectedRecipientIds,
        type: values.type,
        priority: values.priority,
        title: values.title,
        titleAr: values.titleAr || undefined,
        body: values.body,
        actionUrl: values.actionUrl || undefined,
        sendPushEnabled: values.sendPush,
        sendEmailEnabled: values.sendEmail,
        sendSmsEnabled: values.sendSms,
        idempotencyKey: buildIdempotencyKey("notify-bulk"),
      });
    }

    setSelectedRecipientIds([]);
    reset(values);
  };

  const isBusy = sendOne.isPending || sendBulk.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t("recipientWorkspace.title")}</FormSectionTitle>
          <FormSectionDescription>{t("recipientWorkspace.subtitle")}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="col-span-2 grid gap-3 xl:grid-cols-6">
            <Input
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("recipientWorkspace.searchPlaceholder")}
            />
            <Select
              value={role}
              onChange={(value) => {
                setRole((value as NotificationRecipientRole) || "");
                setPage(1);
              }}
              options={[
                { value: "", label: t("all") },
                ...RECIPIENT_ROLES.map((item) => ({
                  value: item,
                  label: t(`recipientWorkspace.roles.${item}`),
                })),
              ]}
            />
            <Select
              value={status}
              onChange={(value) => {
                setStatus((value as NotificationRecipientStatus) || "");
                setPage(1);
              }}
              options={[
                { value: "", label: t("all") },
                ...RECIPIENT_STATUSES.map((item) => ({
                  value: item,
                  label: t(`recipientWorkspace.statuses.${item}`),
                })),
              ]}
            />
            <Select
              value={classId}
              onChange={(value) => {
                setClassId(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("all") },
                ...classes.map((item) => ({
                  value: item.id,
                  label: isAr ? item.nameAr || item.name : item.name,
                })),
              ]}
            />
            <Select
              value={gradeLevelId}
              onChange={(value) => {
                setGradeLevelId(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("all") },
                ...gradeLevels.map((item) => ({
                  value: item.id,
                  label: isAr ? item.nameAr || item.name : item.name,
                })),
              ]}
            />
            <Button type="button" variant="outline" onClick={resetRecipientFilters}>
              {t("recipientWorkspace.reset")}
            </Button>
          </div>

          <div className="col-span-2 flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={requiresEmail}
                onChange={(e) => {
                  setRequiresEmail(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-border-light accent-primary"
              />
              {t("recipientWorkspace.requiresEmail")}
            </label>
            <label className="flex items-center gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={requiresPhone}
                onChange={(e) => {
                  setRequiresPhone(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-border-light accent-primary"
              />
              {t("recipientWorkspace.requiresPhone")}
            </label>
            <p className="text-sm font-medium text-text-secondary">
              {t("recipientWorkspace.selectedCount", {
                selected: selectedRecipientIds.length,
                total: recipientsData?.totalItems || 0,
              })}
            </p>
          </div>

          <div className="col-span-2">
            <DataTable
              data={recipients}
              columns={columns}
              getRowId={(row) => row.id}
              loading={recipientsLoading}
              selectable
              selectedRows={selectedRecipientIds}
              onSelectionChange={setSelectedRecipientIds}
              pagination={{
                page: recipientsData?.page || page,
                limit: recipientsData?.limit || limit,
                total: recipientsData?.totalItems || 0,
                totalPages: recipientsData?.totalPages || 1,
              }}
              onPageChange={setPage}
              onPageSizeChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
              emptyState={{
                title: t("recipientWorkspace.emptyTitle"),
                description: t("recipientWorkspace.emptyDescription"),
              }}
            />
          </div>
        </FormSectionContent>
      </FormSection>

      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t("content")}</FormSectionTitle>
          <FormSectionDescription>{t("contentHint")}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("type")}</label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  options={NOTIFICATION_TYPES.map((type) => ({
                    value: type,
                    label: t(`types.${type}`),
                  }))}
                />
              )}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("priority")}</label>
            <Controller
              name="priority"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  options={PRIORITIES.map((item) => ({
                    value: item,
                    label: t(`priorities.${item}`),
                  }))}
                />
              )}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("titleEn")}
              <span className="text-error-500 ms-0.5">*</span>
            </label>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("titleEnPlaceholder")}
                  error={!!errors.title}
                  hint={errors.title?.message}
                />
              )}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("titleAr")}</label>
            <Controller
              name="titleAr"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  placeholder={t("titleArPlaceholder")}
                  dir="rtl"
                />
              )}
            />
          </div>

          <div className="col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              {t("body")}
              <span className="text-error-500 ms-0.5">*</span>
            </label>
            <Controller
              name="body"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  rows={4}
                  placeholder={t("bodyPlaceholder")}
                  className="w-full rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
                />
              )}
            />
            {errors.body ? (
              <p className="mt-1.5 text-xs text-error-500">{errors.body.message}</p>
            ) : null}
          </div>

          <div className="col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-text-primary">{t("actionUrl")}</label>
            <Controller
              name="actionUrl"
              control={control}
              render={({ field }) => (
                <Input {...field} placeholder={t("actionUrlPlaceholder")} />
              )}
            />
          </div>

          <div className="col-span-2">
            <label className="mb-2 block text-sm font-medium text-text-primary">{t("channels")}</label>
            <div className="flex flex-wrap items-center gap-6">
              <Controller
                name="sendPush"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={field.onChange}
                      className="h-4 w-4 rounded border-border-light accent-primary"
                    />
                    <span className="text-sm text-text-primary">{t("pushNotification")}</span>
                  </label>
                )}
              />
              <Controller
                name="sendEmail"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={field.onChange}
                      className="h-4 w-4 rounded border-border-light accent-primary"
                    />
                    <span className="text-sm text-text-primary">{t("emailNotification")}</span>
                  </label>
                )}
              />
              <Controller
                name="sendSms"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={field.onChange}
                      className="h-4 w-4 rounded border-border-light accent-primary"
                    />
                    <span className="text-sm text-text-primary">{t("smsNotification")}</span>
                  </label>
                )}
              />
            </div>
          </div>
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => sendTest.mutate()}
          disabled={sendTest.isPending}
        >
          {t("sendTest")}
        </Button>
        <Button type="submit" size="sm" disabled={isBusy || selectedRecipientIds.length === 0}>
          {isBusy ? t("sending") : t("send")}
        </Button>
      </FormActions>
    </form>
  );
}

