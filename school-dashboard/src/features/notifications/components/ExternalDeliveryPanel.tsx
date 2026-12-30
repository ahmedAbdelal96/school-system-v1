"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Button from "@/components/ui/button/Button";
import { ParentChannelSetup } from "./ParentChannelSetup";
import {
  notificationsApi,
  type ExternalMessageState,
  type ReminderSettings,
} from "@/lib/api/notifications";

const STATE_LABELS: Record<ExternalMessageState, string> = {
  pending: "قيد الإرسال",
  sent: "تم الإرسال",
  failed: "فشل الإرسال",
  "not-configured": "المزوّد غير مهيأ",
  suppressed: "موقوفة بسياسة المدرسة",
};

const STATE_STYLES: Record<ExternalMessageState, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  sent: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  "not-configured": "bg-surface-secondary text-text-secondary border-border-light",
  suppressed: "bg-surface-secondary text-text-secondary border-border-light",
};

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "واتساب",
  sms: "رسالة نصية",
  email: "بريد إلكتروني",
};

const KIND_LABELS: Record<string, string> = {
  "absence-alert": "تنبيه غياب",
  "fee-reminder": "تذكير قسط",
  "result-published": "نتيجة منشورة",
  announcement: "إعلان",
  "test-send": "رسالة اختبار",
};

/**
 * حالة الإرسال الخارجي وإعدادات التذكير التلقائي لإدارة المدرسة.
 * «المزوّد غير مهيأ» حالة صريحة: الرسالة مسجلة ولم تُرسل.
 */
export function ExternalDeliveryPanel({ tenantId }: { tenantId: string }) {
  const client = useQueryClient();
  const outboxKey = ["notifications", "external-outbox", tenantId] as const;
  const settingsKey = ["notifications", "reminder-settings", tenantId] as const;

  const outbox = useQuery({
    queryKey: outboxKey,
    queryFn: () => notificationsApi.getExternalOutbox().then((r) => r.data),
  });
  const settings = useQuery({
    queryKey: settingsKey,
    queryFn: () => notificationsApi.getReminderSettings().then((r) => r.data),
  });

  const retry = useMutation({
    mutationFn: (id: string) => notificationsApi.retryExternalMessage(id),
    onSuccess: () => {
      toast.success("أُعيدت الرسالة لقائمة الإرسال");
      void client.invalidateQueries({ queryKey: outboxKey });
    },
    onError: () => toast.error("تعذّرت إعادة المحاولة"),
  });

  const saveSettings = useMutation({
    mutationFn: (data: Partial<ReminderSettings>) =>
      notificationsApi.updateReminderSettings(data).then((r) => r.data),
    onSuccess: (data) => {
      client.setQueryData(settingsKey, data);
      toast.success("تم حفظ إعدادات التذكير");
    },
    onError: () => {
      toast.error("تعذّر حفظ الإعدادات");
      void settings.refetch();
    },
  });

  const toggleChannel = (channel: ReminderSettings["channels"][number], enabled: boolean) => {
    if (!settings.data) return;
    const channels = enabled
      ? [...settings.data.channels, channel]
      : settings.data.channels.filter((c) => c !== channel);
    if (!channels.length) {
      toast.error("اختر قناة إرسال واحدة على الأقل");
      return;
    }
    saveSettings.mutate({ channels });
  };

  return (
    <section className="max-w-3xl space-y-8">
      <ParentChannelSetup tenantId={tenantId} />
      <div>
        <h3 className="text-base font-semibold text-text-primary">التنبيهات التلقائية لولي الأمر</h3>
        <p className="mt-1 text-sm text-text-secondary">
          تنبيه غياب بعد تسجيل الحضور، وتذكير رسوم قبل الاستحقاق وبعده، على القناة الأولى المتاحة.
        </p>
      </div>

      {settings.isPending ? (
        <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-surface-secondary" />
      ) : settings.isError ? (
        <div role="alert" className="space-y-3">
          <p className="text-sm">تعذّر تحميل إعدادات التذكير.</p>
          <Button variant="outline" onClick={() => void settings.refetch()}>إعادة المحاولة</Button>
        </div>
      ) : (
        <div className="divide-y divide-border-light rounded-xl border border-border-light">
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 p-4">
            <span>
              <span className="block font-medium text-text-primary">تنبيه الغياب</span>
              <span className="mt-1 block text-sm text-text-secondary">يُرسل لولي الأمر في يوم الغياب</span>
            </span>
            <span className="flex items-center gap-3">
              <input
                type="time"
                aria-label="وقت تنبيه الغياب"
                className="rounded-lg border border-border-light bg-transparent px-2 py-1 text-sm"
                value={settings.data.absenceTime}
                disabled={saveSettings.isPending}
                onChange={(e) => saveSettings.mutate({ absenceTime: e.target.value })}
              />
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={settings.data.absenceEnabled}
                disabled={saveSettings.isPending}
                onChange={(e) => saveSettings.mutate({ absenceEnabled: e.target.checked })}
              />
            </span>
          </label>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 p-4">
            <span>
              <span className="block font-medium text-text-primary">تذكير الرسوم</span>
              <span className="mt-1 block text-sm text-text-secondary">
                قبل الاستحقاق بـ{settings.data.feeDaysBefore} أيام وبعده بـ{settings.data.feeDaysAfter} يوم
              </span>
            </span>
            <span className="flex items-center gap-3">
              <input
                type="time"
                aria-label="وقت تذكير الرسوم"
                className="rounded-lg border border-border-light bg-transparent px-2 py-1 text-sm"
                value={settings.data.feeTime}
                disabled={saveSettings.isPending}
                onChange={(e) => saveSettings.mutate({ feeTime: e.target.value })}
              />
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={settings.data.feeEnabled}
                disabled={saveSettings.isPending}
                onChange={(e) => saveSettings.mutate({ feeEnabled: e.target.checked })}
              />
            </span>
          </label>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 p-4">
            <span>
              <span className="block font-medium text-text-primary">نتيجة منشورة</span>
              <span className="mt-1 block text-sm text-text-secondary">
                تصل ولي الأمر تلقائيًا عند نشر الدرجة، مرة واحدة لكل درجة
              </span>
            </span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-primary"
              checked={settings.data.resultEnabled}
              disabled={saveSettings.isPending}
              onChange={(e) => saveSettings.mutate({ resultEnabled: e.target.checked })}
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 p-4">
            <span className="font-medium text-text-primary">قنوات الإرسال بالترتيب</span>
            {(["whatsapp", "sms", "email"] as const).map((channel) => (
              <label key={channel} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-primary"
                  checked={settings.data.channels.includes(channel)}
                  disabled={saveSettings.isPending}
                  onChange={(e) => toggleChannel(channel, e.target.checked)}
                />
                {CHANNEL_LABELS[channel]}
              </label>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-base font-semibold text-text-primary">حالة إرسال الرسائل الخارجية</h3>
        <p className="mt-1 text-sm text-text-secondary">
          آخر الرسائل لولياء الأمور. «المزوّد غير مهيأ» تعني أن الرسالة مسجلة هنا ولم تصل بعد.
        </p>
      </div>

      {outbox.isPending ? (
        <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-surface-secondary" />
      ) : outbox.isError ? (
        <div role="alert" className="space-y-3">
          <p className="text-sm">تعذّر تحميل حالة الإرسال.</p>
          <Button variant="outline" onClick={() => void outbox.refetch()}>إعادة المحاولة</Button>
        </div>
      ) : outbox.data.length === 0 ? (
        <p className="rounded-xl border border-border-light bg-surface-secondary p-4 text-sm text-text-secondary">
          لا توجد رسائل خارجية بعد. ستظهر هنا تنبيهات الغياب وتذكيرات الرسوم عند إرسالها.
        </p>
      ) : (
        <ul className="divide-y divide-border-light rounded-xl border border-border-light">
          {outbox.data.map((message) => (
            <li key={message.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="min-w-0">
                <span className="block font-medium text-text-primary">
                  {(message.kind && KIND_LABELS[message.kind]) || "رسالة خارجية"} ·{" "}
                  {CHANNEL_LABELS[message.channel] ?? message.channel} ·{" "}
                  {message.recipientName ? `${message.recipientName} · ` : ""}
                  <span dir="ltr">{message.recipient}</span>
                  {message.sentAt
                    ? ` · ${new Date(message.sentAt).toLocaleString("ar-EG")}`
                    : ""}
                </span>
                <span className="mt-1 block truncate text-sm text-text-secondary">
                  {message.body ?? message.subject ?? ""}
                </span>
                {message.lastError && message.state !== "sent" ? (
                  <span className="mt-1 block text-xs text-text-secondary">{message.lastError}</span>
                ) : null}
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${STATE_STYLES[message.state]}`}>
                  {STATE_LABELS[message.state]}
                </span>
                {(message.state === "failed" || message.state === "not-configured") && (
                  <Button
                    variant="outline"
                    disabled={retry.isPending}
                    onClick={() => retry.mutate(message.id)}
                  >
                    إعادة المحاولة
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
