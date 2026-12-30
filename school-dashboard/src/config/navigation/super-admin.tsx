import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// ============================================
// SUPER ADMIN NAVIGATION (Production-safe routes only)
// ============================================
export const superAdminNavigation: NavigationConfig = {
  main: [
    {
      key: "dashboard",
      icon: <Icons.Dashboard />,
      path: "/dashboard",
    },
    {
      key: "platformOps",
      icon: <Icons.Dashboard />,
      path: "/platform",
    },
    {
      key: "schools",
      icon: <Icons.Schools />,
      subItems: [
        { key: "allSchools", path: "/schools" },
        { key: "createSchool", path: "/schools/new" },
      ],
    },
    {
      key: "users",
      icon: <Icons.Users />,
      subItems: [
        { key: "allUsers", path: "/users" },
        { key: "createUser", path: "/users/new" },
      ],
    },
  ],
  academic: [],
  management: [],
  reports: [],
  settings: [
    {
      key: "settings",
      icon: <Icons.Gear />,
      subItems: [
        { key: "allRoles", path: "/roles" },
        { key: "allPermissions", path: "/permissions" },
        { key: "auditLogs", path: "/audit-logs" },
        { key: "security", path: "/settings/security" },
        { key: "systemHealth", path: "/rate-limits" },
      ],
    },
  ],
};
