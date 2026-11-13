"use client";

import React from "react";
import type { MaterialType } from "@/types/subject-materials";

interface MaterialTypeIconProps {
  type: MaterialType;
  size?: "sm" | "md" | "lg";
  withBg?: boolean;
}

const typeConfig: Record<
  MaterialType,
  { bg: string; color: string; label: string; icon: React.ReactNode }
> = {
  PDF: {
    bg: "bg-red-50 dark:bg-red-900/20",
    color: "text-red-600 dark:text-red-400",
    label: "PDF",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7H20.5v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z" />
      </svg>
    ),
  },
  Video: {
    bg: "bg-purple-50 dark:bg-purple-900/20",
    color: "text-purple-600 dark:text-purple-400",
    label: "Video",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z" />
      </svg>
    ),
  },
  Image: {
    bg: "bg-green-50 dark:bg-green-900/20",
    color: "text-green-600 dark:text-green-400",
    label: "Image",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
      </svg>
    ),
  },
  Link: {
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    color: "text-indigo-600 dark:text-indigo-400",
    label: "Link",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z" />
      </svg>
    ),
  },
  Document: {
    bg: "bg-blue-50 dark:bg-blue-900/20",
    color: "text-blue-600 dark:text-blue-400",
    label: "Document",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
      </svg>
    ),
  },
};

const sizeClasses = {
  sm: "h-8 w-8 [&_svg]:h-4 [&_svg]:w-4",
  md: "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
  lg: "h-14 w-14 [&_svg]:h-7 [&_svg]:w-7",
};

export function MaterialTypeIcon({ type, size = "md", withBg = true }: MaterialTypeIconProps) {
  const config = typeConfig[type] ?? typeConfig.Document;
  const sizeClass = sizeClasses[size];

  if (!withBg) {
    return (
      <span className={`flex items-center justify-center ${config.color} [&_svg]:h-5 [&_svg]:w-5`}>
        {config.icon}
      </span>
    );
  }

  return (
    <span
      className={`flex items-center justify-center rounded-xl flex-shrink-0 ${sizeClass} ${config.bg} ${config.color}`}
    >
      {config.icon}
    </span>
  );
}

export function getMaterialTypeConfig(type: MaterialType) {
  return typeConfig[type] ?? typeConfig.Document;
}
