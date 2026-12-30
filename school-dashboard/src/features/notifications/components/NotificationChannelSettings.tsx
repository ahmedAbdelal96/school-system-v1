"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import Button from "@/components/ui/button/Button";
import { notificationsApi, type NotificationChannelSettings as Settings } from "@/lib/api/notifications";
import { useAuth } from "@/lib/auth/context";
import Cookies from "js-cookie";
import { TOKEN_CONFIG } from "@/lib/api/config";
import { ExternalDeliveryPanel } from "./ExternalDeliveryPanel";

const channels = ["notificationInAppEnabled", "notificationEmailEnabled", "notificationSmsEnabled", "notificationPushEnabled"] as const;

export function NotificationChannelSettings() {
  const t = useTranslations("notifications.channelSettings");
  const { tenant, isLoading } = useAuth();
  const tenantId = tenant?.id ?? Cookies.get(TOKEN_CONFIG.TENANT_ID_KEY) ?? null;
  const key = ["notifications", "channel-settings", tenantId] as const;
  const client = useQueryClient();
  const query = useQuery({ queryKey: key, queryFn: () => notificationsApi.getChannelSettings().then((r) => r.data), enabled: !!tenantId });
  const save = useMutation({
    mutationFn: (data: Partial<Settings>) => notificationsApi.updateChannelSettings(data).then((r) => r.data),
    onSuccess: (data) => { client.setQueryData(key, data); toast.success(t("saved")); },
    onError: () => { toast.error(t("saveError")); void query.refetch(); },
  });

  if (isLoading) return <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-surface-secondary" />;
  if (!tenantId) return <p className="text-sm text-text-secondary">{t("selectSchool")}</p>;
  if (query.isPending) return <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-surface-secondary" />;
  if (query.isError) return <div role="alert" className="space-y-3"><p>{t("loadError")}</p><Button variant="outline" onClick={() => void query.refetch()}>{t("retry")}</Button></div>;
  return (
    <section className="max-w-3xl space-y-5">
      <div><h2 className="text-lg font-semibold text-text-primary">{t("title")}</h2><p className="mt-1 text-sm text-text-secondary">{t("description")}</p></div>
      <p className="rounded-xl border border-border-light bg-surface-secondary p-4 text-sm text-text-secondary">{t("providerNote")}</p>
      <div className="divide-y divide-border-light rounded-xl border border-border-light">
        {channels.map((channel) => <label key={channel} className="flex min-h-20 cursor-pointer items-center justify-between gap-4 p-4">
          <span><span className="block font-medium text-text-primary">{t(`${channel}.title`)}</span><span className="mt-1 block text-sm text-text-secondary">{t(`${channel}.description`)}</span></span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={query.data[channel]} disabled={save.isPending} onChange={(event) => save.mutate({ [channel]: event.target.checked })} />
        </label>)}
      </div>
      <ExternalDeliveryPanel tenantId={tenantId} />
    </section>
  );
}
