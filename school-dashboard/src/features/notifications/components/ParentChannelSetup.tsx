"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Button from "@/components/ui/button/Button";
import { notificationsApi } from "@/lib/api/notifications";

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "واتساب",
  sms: "رسالة نصية",
  email: "بريد إلكتروني",
};

const PROVIDER_LABELS: Record<string, string> = {
  meta: "Meta WhatsApp Business",
  twilio: "Twilio",
  http: "بوابة SMS إقليمية",
  sendgrid: "SendGrid",
  smtp: "SMTP",
};

/**
 * تهيئة قناة ولي الأمر في شاشة واحدة: حالة صادقة لكل قناة
 * (جاهزة / غير مهيأة مع أسماء المفاتيح الناقصة)، رسالة اختبار
 * لرقم المدير نفسه، والقوالب العربية الجاهزة لاعتماد واتساب.
 * الأسرار لا تظهر ولا تُدخل هنا؛ تُضبط في بيئة الخادم.
 */
export function ParentChannelSetup({ tenantId }: { tenantId: string }) {
  const client = useQueryClient();
  const setupKey = ["notifications", "channel-setup", tenantId] as const;
  const [testChannel, setTestChannel] = useState("whatsapp");
  const [testRecipient, setTestRecipient] = useState("");
  const [openTemplate, setOpenTemplate] = useState<string | null>(null);

  const setup = useQuery({
    queryKey: setupKey,
    queryFn: () => notificationsApi.getChannelSetup().then((r) => r.data),
  });

  const testSend = useMutation({
    mutationFn: () =>
      notificationsApi
        .testSend({ channel: testChannel, recipient: testRecipient.trim() })
        .then((r) => r.data),
    onSuccess: (message) => {
      if (message.state === "sent") toast.success("وصلت رسالة الاختبار بنجاح");
      else if (message.state === "not-configured")
        toast.error("القناة غير مهيأة بعد؛ الرسالة مسجلة ولم تُرسل");
      else toast.error("فشل إرسال رسالة الاختبار؛ راجع سجل الإرسال بالأسفل");
      void client.invalidateQueries({ queryKey: ["notifications", "external-outbox", tenantId] });
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message || "تعذّر إرسال رسالة الاختبار"),
  });

  if (setup.isPending) {
    return <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-surface-secondary" />;
  }
  if (setup.isError) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-sm">تعذّر تحميل حالة قنوات التواصل.</p>
        <Button variant="outline" onClick={() => void setup.refetch()}>
          إعادة المحاولة
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-text-primary">قناة تواصل ولي الأمر</h3>
        <p className="mt-1 text-sm text-text-secondary">
          حالة كل قناة كما هي فعلًا. «غير مهيأة» تعني أن حساب المزوّد لم يُربط بعد،
          والرسائل تُسجل ولا تُرسل حتى يكتمل الربط في إعدادات الخادم.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {setup.data.channels.map((channel) => (
          <div key={channel.channel} className="rounded-xl border border-border-light p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-text-primary">
                {CHANNEL_LABELS[channel.channel]}
              </span>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                  channel.configured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-border-light bg-surface-secondary text-text-secondary"
                }`}
              >
                {channel.configured ? "جاهزة" : "غير مهيأة"}
              </span>
            </div>
            <p className="mt-2 text-sm text-text-secondary">
              {channel.provider
                ? `المزوّد: ${PROVIDER_LABELS[channel.provider] ?? channel.provider}`
                : `المزوّدات المدعومة: ${channel.supportedProviders
                    .map((p) => PROVIDER_LABELS[p] ?? p)
                    .join("، ")}`}
            </p>
            {!channel.configured && channel.missingEnvKeys.length ? (
              <p className="mt-1 text-xs text-text-secondary">
                ينقص ضبط: <span dir="ltr">{channel.missingEnvKeys.join(", ")}</span>
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border-light p-4">
        <h4 className="font-medium text-text-primary">رسالة اختبار لرقمك</h4>
        <p className="mt-1 text-sm text-text-secondary">
          جرّب القناة على رقمك أو بريدك قبل أن تصل الرسائل لأولياء الأمور.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-text-secondary">القناة</span>
            <select
              className="min-h-11 rounded-lg border border-border-light bg-transparent px-3"
              value={testChannel}
              onChange={(e) => setTestChannel(e.target.value)}
            >
              {setup.data.channels.map((c) => (
                <option key={c.channel} value={c.channel}>
                  {CHANNEL_LABELS[c.channel]}
                  {c.configured ? "" : " (غير مهيأة)"}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-56 flex-1 text-sm">
            <span className="mb-1 block text-text-secondary">
              {testChannel === "email" ? "بريدك الإلكتروني" : "رقم هاتفك بكود الدولة"}
            </span>
            <input
              className="min-h-11 w-full rounded-lg border border-border-light bg-transparent px-3"
              dir="ltr"
              placeholder={testChannel === "email" ? "you@school.edu" : "+2010xxxxxxxx"}
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
            />
          </label>
          <Button
            disabled={!testRecipient.trim() || testSend.isPending}
            onClick={() => testSend.mutate()}
          >
            {testSend.isPending ? "جارٍ الإرسال…" : "إرسال اختبار"}
          </Button>
        </div>
      </div>

      <div>
        <h4 className="font-medium text-text-primary">القوالب العربية الجاهزة للاعتماد</h4>
        <p className="mt-1 text-sm text-text-secondary">
          رسائل واتساب الاستباقية تحتاج قالبًا معتمدًا في حساب المدرسة لدى Meta.
          هذه القوالب جاهزة للإنشاء والاعتماد كما هي، وتُستخدم نفس الصياغة للرسائل النصية والبريد.
        </p>
        <ul className="mt-3 divide-y divide-border-light rounded-xl border border-border-light">
          {setup.data.templates.map((template) => (
            <li key={template.kind} className="p-4">
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-3 text-start"
                onClick={() =>
                  setOpenTemplate(openTemplate === template.kind ? null : template.kind)
                }
                aria-expanded={openTemplate === template.kind}
              >
                <span className="font-medium text-text-primary">{template.titleAr}</span>
                <span className="text-xs text-text-secondary" dir="ltr">
                  {template.whatsappName}
                </span>
              </button>
              {openTemplate === template.kind ? (
                <div className="mt-2 space-y-2 text-sm">
                  <p className="rounded-lg bg-surface-secondary p-3 text-text-primary">
                    {template.previewAr}
                  </p>
                  <p className="text-xs text-text-secondary">
                    المتغيرات بالترتيب:{" "}
                    {template.variables.map((v, i) => `{{${i + 1}}} ${v.labelAr}`).join(" · ")}
                  </p>
                  <p className="text-xs text-text-secondary" dir="ltr">
                    {template.bodyAr}
                  </p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
