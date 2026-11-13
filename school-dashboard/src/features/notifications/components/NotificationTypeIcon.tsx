"use client";

import React from "react";
import type { NotificationType } from "@/types/notifications";

interface NotificationTypeIconProps {
  type: NotificationType;
  size?: "sm" | "md";
}

const typeConfig: Record<
  NotificationType,
  { bg: string; color: string; icon: React.ReactNode }
> = {
  System: {
    bg: "bg-gray-100 dark:bg-gray-800",
    color: "text-gray-500 dark:text-gray-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Academic: {
    bg: "bg-blue-50 dark:bg-blue-900/20",
    color: "text-blue-600 dark:text-blue-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Attendance: {
    bg: "bg-green-50 dark:bg-green-900/20",
    color: "text-green-600 dark:text-green-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Payment: {
    bg: "bg-amber-50 dark:bg-amber-900/20",
    color: "text-amber-600 dark:text-amber-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Activity: {
    bg: "bg-purple-50 dark:bg-purple-900/20",
    color: "text-purple-600 dark:text-purple-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1l-5.2 2.2v4.7h2v-3.4l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Message: {
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    color: "text-indigo-600 dark:text-indigo-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Announcement: {
    bg: "bg-orange-50 dark:bg-orange-900/20",
    color: "text-orange-600 dark:text-orange-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.66 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  Alert: {
    bg: "bg-red-50 dark:bg-red-900/20",
    color: "text-red-600 dark:text-red-400",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"
          fill="currentColor"
        />
      </svg>
    ),
  },
};

export function NotificationTypeIcon({ type, size = "md" }: NotificationTypeIconProps) {
  const config = typeConfig[type] ?? typeConfig.System;
  const sizeClass = size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <span
      className={`flex items-center justify-center rounded-full flex-shrink-0 ${sizeClass} ${config.bg} ${config.color}`}
    >
      {config.icon}
    </span>
  );
}
