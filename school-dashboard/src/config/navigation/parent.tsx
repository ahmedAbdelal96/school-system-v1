import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// ============================================
// PARENT NAVIGATION
// For: Parent role
// Routes are relative to /{locale}/parent/
// ============================================
export const parentNavigation: NavigationConfig = {
  main: [
    {
      key: "dashboard",
      icon: <Icons.Dashboard />,
      path: "/dashboard",
    },
    {
      key: "finance",
      icon: <Icons.Fees />,
      path: "/finance",
    },
    {
      key: "walletTopUpHistory",
      icon: <Icons.Fees />,
      path: "/wallet/top-up-history",
    },
  ],

  academic: [
    {
      key: "myGrades",
      icon: <Icons.Grades />,
      path: "/grades",
    },
    {
      key: "myAttendance",
      icon: <Icons.Attendance />,
      path: "/attendance",
    },
    {
      key: "medicalRecords",
      icon: <Icons.Medical />,
      path: "/medical",
    },
  ],

  management: [
    {
      key: "announcements",
      icon: <Icons.Announcements />,
      path: "/announcements",
    },
    {
      key: "operationalRequests",
      icon: <Icons.Calendar />,
      path: "/requests",
    },
  ],

  reports: [],

  settings: [
  ],
};
