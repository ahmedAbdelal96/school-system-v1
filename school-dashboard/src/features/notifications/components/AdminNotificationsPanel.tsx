"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Send, Layout, Settings2 } from "lucide-react";
import { NotificationChannelSettings } from "./NotificationChannelSettings";
import { SendNotificationForm } from "./SendNotificationForm";
import { TemplateList } from "./TemplateList/TemplateList";

type Tab = "send" | "templates" | "settings";

interface AdminNotificationsPanelProps {
  locale: string;
}

export default function AdminNotificationsPanel({ locale }: AdminNotificationsPanelProps) {
  const t = useTranslations("notifications");
  const [activeTab, setActiveTab] = useState<Tab>("send");

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    {
      id: "send",
      label: t("adminPage.sendTab"),
      icon: <Send className="h-4 w-4" />,
    },
    {
      id: "templates",
      label: t("adminPage.templatesTab"),
      icon: <Layout className="h-4 w-4" />,
    },
    { id: "settings", label: t("adminPage.settingsTab"), icon: <Settings2 className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs overflow-hidden">
        {/* Tab Bar */}
        <div className="flex border-b border-border-light bg-surface-secondary px-1 pt-1 gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-medium transition-all duration-150 ${
                activeTab === tab.id
                  ? "bg-surface-elevated text-text-primary border-t border-s border-e border-border-light -mb-px shadow-sm"
                  : "text-text-secondary hover:text-text-primary hover:bg-surface-tertiary"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === "send" && <SendNotificationForm />}
          {activeTab === "templates" && <TemplateList locale={locale} />}
          {activeTab === "settings" && <NotificationChannelSettings />}
        </div>
      </div>
    </div>
  );
}
