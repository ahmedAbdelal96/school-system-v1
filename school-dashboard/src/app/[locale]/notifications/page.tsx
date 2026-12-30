"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bell, CheckCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  useMarkAllAsRead,
  useMarkAsRead,
  useMyNotifications,
} from "@/lib/api/hooks/use-notifications";
import { NotificationTypeIcon } from "@/features/notifications/components/NotificationTypeIcon";
import { timeAgo } from "@/features/notifications/utils/timeAgo";
import type { NotificationEntity } from "@/types/notifications";

/** Only follow internal paths; never trust an absolute actionUrl. */
function safeActionUrl(notification: NotificationEntity): string | null {
  const url = notification.actionUrl;
  if (!url || !url.startsWith("/") || url.startsWith("//")) return null;
  const oldHomework = url.match(/^\/homework\/([0-9a-f-]{36})$/i);
  if (oldHomework) return `/student/homework/${oldHomework[1]}`;
  if (/^\/homework\/submissions\/[0-9a-f-]{36}$/i.test(url)) return "/student/homework";
  return url;
}

export default function NotificationsPage() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data, isLoading, isError, refetch } = useMyNotifications(
    filter === "unread" ? { isRead: false } : undefined,
  );
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();
  const notifications = data?.data ?? [];
  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">{t("title")}</h1>
        {hasUnread && (
          <button
            type="button"
            onClick={() => markAllAsRead.mutate()}
            disabled={markAllAsRead.isPending}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-border-light bg-surface-elevated px-4 text-sm font-semibold text-text-primary hover:bg-surface-secondary disabled:opacity-60"
          >
            <CheckCheck className="h-4 w-4" aria-hidden />
            {t("markAllRead")}
          </button>
        )}
      </header>

      <div className="flex gap-2" role="tablist" aria-label={t("title")}>
        {(["all", "unread"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={filter === tab}
            onClick={() => setFilter(tab)}
            className={`min-h-11 rounded-full px-5 text-sm font-semibold ${
              filter === tab
                ? "bg-domain-people-soft text-domain-people border border-domain-people-border"
                : "border border-border-light bg-surface-elevated text-text-muted"
            }`}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-border-light bg-surface-secondary"
            />
          ))}
        </div>
      ) : isError ? (
        <section className="rounded-2xl border border-dashed border-border-light bg-surface-secondary p-8 text-center">
          <Bell className="mx-auto h-10 w-10 text-text-muted" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-text-primary">{t("emptyTitle")}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 min-h-11 rounded-xl border border-border-light bg-surface-elevated px-5 text-sm font-semibold text-text-primary"
          >
            {t("retry")}
          </button>
        </section>
      ) : notifications.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-light bg-surface-secondary p-8 text-center">
          <Bell className="mx-auto h-10 w-10 text-text-muted" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-text-primary">{t("emptyTitle")}</p>
          <p className="mt-1 text-sm text-text-muted">{t("emptySubtitle")}</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => {
            const title =
              locale === "ar" && notification.titleAr
                ? notification.titleAr
                : notification.title;
            const actionUrl = safeActionUrl(notification);
            const body = (
              <div
                className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  notification.isRead
                    ? "border-border-light bg-surface-elevated"
                    : "border-domain-people-border bg-domain-people-soft"
                }`}
              >
                <NotificationTypeIcon type={notification.type} size="sm" />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm text-text-primary ${
                      notification.isRead ? "font-normal" : "font-bold"
                    }`}
                  >
                    {title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-text-muted">
                    {notification.body}
                  </p>
                  <p className="mt-2 text-xs text-text-muted">
                    {timeAgo(notification.createdAt, locale)}
                  </p>
                </div>
                {!notification.isRead && (
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-domain-people"
                    aria-label={t("unread")}
                  />
                )}
              </div>
            );
            return (
              <li key={notification.id}>
                {actionUrl ? (
                  <Link
                    href={actionUrl as Parameters<typeof Link>[0]["href"]}
                    onClick={() => {
                      if (!notification.isRead) markAsRead.mutate(notification.id);
                    }}
                    className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    {body}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="block w-full text-start"
                    onClick={() => {
                      if (!notification.isRead) markAsRead.mutate(notification.id);
                    }}
                  >
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
