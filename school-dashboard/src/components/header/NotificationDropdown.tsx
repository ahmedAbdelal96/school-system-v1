"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { NotificationTypeIcon } from "@/features/notifications/components/NotificationTypeIcon";
import { timeAgo } from "@/features/notifications/utils/timeAgo";
import {
  useMyNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
} from "@/lib/api/hooks/use-notifications";
import type { NotificationEntity, NotificationType } from "@/types/notifications";

// ─── Priority badge ───────────────────────────────────────────────────────────

function PriorityBadge({ priority }: { priority: string }) {
  if (priority === "Low" || priority === "Medium") return null;
  const isUrgent = priority === "Urgent";
  return (
    <span
      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
        isUrgent
          ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
      }`}
    >
      {isUrgent ? "!" : "↑"}
    </span>
  );
}

// ─── Single notification item ─────────────────────────────────────────────────

interface NotificationItemProps {
  notification: NotificationEntity;
  locale: string;
  onRead: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  isDeleting: boolean;
}

function NotificationItem({
  notification,
  locale,
  onRead,
  onDelete,
  onClose,
  isDeleting,
}: NotificationItemProps) {
  const isAr = locale === "ar";
  const title = isAr && notification.titleAr ? notification.titleAr : notification.title;
  // Older homework notifications used routes that never existed in the portals.
  const oldParentHomework = notification.actionUrl?.match(/^\/parent\/children\/([0-9a-f-]{36})\/homework$/i);
  const oldStudentHomework = notification.actionUrl?.match(/^\/homework\/([0-9a-f-]{36})$/i);
  const oldSubmission = notification.actionUrl?.match(/^\/homework\/submissions\/[0-9a-f-]{36}$/i);
  const actionUrl = oldParentHomework ? '/parent/children/' + oldParentHomework[1]
    : oldStudentHomework ? '/student/homework/' + oldStudentHomework[1]
    : oldSubmission ? '/student/homework' : notification.actionUrl;

  const handleClick = () => {
    if (!notification.isRead) {
      onRead(notification.id);
    }
    if (actionUrl) {
      onClose();
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onDelete(notification.id);
  };

  const content = (
    <div
      className={`group relative flex items-start gap-3 rounded-xl px-3 py-3 transition-all duration-150 cursor-pointer
        ${
          notification.isRead
            ? "hover:bg-surface-secondary"
            : "bg-primary/5 hover:bg-primary/10 dark:bg-primary/10 dark:hover:bg-primary/15"
        }`}
      onClick={handleClick}
    >
      {/* Unread indicator dot */}
      {!notification.isRead && (
        <span className="absolute start-1.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
      )}

      {/* Type icon */}
      <div className="mt-0.5 ms-2">
        <NotificationTypeIcon type={notification.type} size="sm" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-sm leading-snug line-clamp-1 ${
              notification.isRead
                ? "text-text-secondary font-normal"
                : "text-text-primary font-semibold"
            }`}
          >
            {title}
            {" "}
            <PriorityBadge priority={notification.priority} />
          </p>
          {/* Delete button — visible on group hover */}
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded-lg text-text-muted hover:text-error-500 hover:bg-error-50 dark:hover:bg-error-900/20 transition-all duration-150"
            aria-label="Delete notification"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
            </svg>
          </button>
        </div>
        <p className="text-xs text-text-muted mt-0.5 line-clamp-2 leading-relaxed">
          {notification.body}
        </p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-[10px] font-medium text-text-muted">
            {timeAgo(notification.createdAt, locale)}
          </span>
          <span className="h-0.5 w-0.5 rounded-full bg-text-muted" />
          <span className="text-[10px] text-text-muted capitalize">
            {notification.type}
          </span>
        </div>
      </div>
    </div>
  );

  if (actionUrl) {
    return (
      <li>
        <Link href={actionUrl as Parameters<typeof Link>[0]["href"]}>
          {content}
        </Link>
      </li>
    );
  }

  return <li>{content}</li>;
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function NotificationSkeleton() {
  return (
    <li className="flex items-start gap-3 px-3 py-3">
      <div className="mt-0.5 h-8 w-8 rounded-full bg-surface-tertiary animate-pulse flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-3/4 rounded bg-surface-tertiary animate-pulse" />
        <div className="h-3 w-full rounded bg-surface-tertiary animate-pulse" />
        <div className="h-2 w-1/3 rounded bg-surface-tertiary animate-pulse" />
      </div>
    </li>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyNotifications({ t }: { t: (key: string) => string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="h-16 w-16 rounded-full bg-surface-secondary flex items-center justify-center mb-4">
        <svg
          className="text-text-muted"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-text-secondary">{t("emptyTitle")}</p>
      <p className="text-xs text-text-muted mt-1">{t("emptySubtitle")}</p>
    </div>
  );
}

// ─── Filter tabs ──────────────────────────────────────────────────────────────

type FilterTab = "all" | "unread";

// ─── Main Dropdown ────────────────────────────────────────────────────────────

export default function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<FilterTab>("all");
  const locale = useLocale();
  const t = useTranslations("notifications");

  // Lightweight poll for badge count
  const { data: countData } = useUnreadCount();
  const unreadCount = countData?.count ?? 0;

  // Full list — only fetch when dropdown is open
  const { data, isLoading, refetch } = useMyNotifications(
    filter === "unread" ? { isRead: false, limit: 20 } : { limit: 20 }
  );

  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();
  const deleteNotification = useDeleteNotification();

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    // Refetch when opened so list is always fresh
    refetch();
  }, [refetch]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleDropdown = () => {
    if (isOpen) {
      handleClose();
    } else {
      handleOpen();
    }
  };

  const handleMarkAllRead = () => {
    markAllAsRead.mutate();
  };

  const notifications = data?.data ?? [];
  const badgeCount = Math.min(unreadCount, 99);
  const showBadge = unreadCount > 0;

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        className="dropdown-toggle relative flex items-center justify-center text-text-muted transition-colors bg-surface-secondary border border-border-light rounded-xl hover:text-text-primary h-11 w-11 hover:bg-surface-tertiary"
        onClick={toggleDropdown}
        aria-label={t("title")}
        aria-expanded={isOpen}
      >
        {/* Animated badge */}
        {showBadge && (
          <span className="absolute -top-1 -end-1 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-error-500 px-1 text-[10px] font-bold text-white leading-none">
            <span className="absolute inline-flex h-full w-full rounded-full bg-error-500 opacity-60 animate-ping" />
            <span className="relative">{badgeCount > 99 ? "99+" : badgeCount}</span>
          </span>
        )}

        {/* Bell icon */}
        <svg className="fill-current" width="20" height="20" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M10.75 2.29248C10.75 1.87827 10.4143 1.54248 10 1.54248C9.58583 1.54248 9.25004 1.87827 9.25004 2.29248V2.83613C6.08266 3.20733 3.62504 5.9004 3.62504 9.16748V14.4591H3.33337C2.91916 14.4591 2.58337 14.7949 2.58337 15.2091C2.58337 15.6234 2.91916 15.9591 3.33337 15.9591H4.37504H15.625H16.6667C17.0809 15.9591 17.4167 15.6234 17.4167 15.2091C17.4167 14.7949 17.0809 14.4591 16.6667 14.4591H16.375V9.16748C16.375 5.9004 13.9174 3.20733 10.75 2.83613V2.29248ZM14.875 14.4591V9.16748C14.875 6.47509 12.6924 4.29248 10 4.29248C7.30765 4.29248 5.12504 6.47509 5.12504 9.16748V14.4591H14.875ZM8.00004 17.7085C8.00004 18.1228 8.33583 18.4585 8.75004 18.4585H11.25C11.6643 18.4585 12 18.1228 12 17.7085C12 17.2943 11.6643 16.9585 11.25 16.9585H8.75004C8.33583 16.9585 8.00004 17.2943 8.00004 17.7085Z"
          />
        </svg>
      </button>

      {/* Dropdown Panel */}
      <Dropdown
        isOpen={isOpen}
        onClose={handleClose}
        className="mt-[17px] flex w-[min(380px,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] flex-col rounded-2xl border border-border-light bg-surface-elevated shadow-theme-lg"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <h5 className="text-base font-semibold text-text-primary">{t("title")}</h5>
            {unreadCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                disabled={markAllAsRead.isPending}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
              >
                {t("markAllRead")}
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 px-4 pb-2">
          {(["all", "unread"] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                filter === tab
                  ? "bg-primary text-white shadow-sm"
                  : "text-text-secondary hover:bg-surface-secondary"
              }`}
            >
              {t(tab)}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="h-px bg-border-light mx-2" />

        {/* Notification List */}
        <ul className="flex flex-col overflow-y-auto max-h-[380px] py-2 custom-scrollbar">
          {isLoading ? (
            <>
              <NotificationSkeleton />
              <NotificationSkeleton />
              <NotificationSkeleton />
            </>
          ) : notifications.length === 0 ? (
            <EmptyNotifications t={t} />
          ) : (
            notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                locale={locale}
                onRead={(id) => markAsRead.mutate(id)}
                onDelete={(id) => deleteNotification.mutate(id)}
                onClose={handleClose}
                isDeleting={deleteNotification.isPending}
              />
            ))
          )}
        </ul>

        {/* Footer */}
        {notifications.length > 0 && (
          <>
            <div className="h-px bg-border-light mx-2" />
            <div className="p-3">
              <Link
                href="/admin/notifications"
                onClick={handleClose}
                className="flex w-full items-center justify-center rounded-xl border border-border-light bg-surface-secondary py-2.5 text-sm font-medium text-text-secondary transition-all hover:bg-surface-tertiary hover:text-text-primary"
              >
                {t("viewAll")}
                <svg
                  className="ms-1.5"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </>
        )}
      </Dropdown>
    </div>
  );
}
