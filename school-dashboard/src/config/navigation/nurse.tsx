import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Nurse navigation — absolute paths to real, API-backed screens only.
export const nurseNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    {
      key: "medicalRecords",
      icon: <Icons.Medical />,
      subItems: [
        { key: "allMedicalRecords", path: "/admin/medical-records" },
        { key: "addMedicalRecord", path: "/admin/medical-records/new" },
      ],
    },
    { key: "students", icon: <Icons.Students />, path: "/admin/students" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [
    {
      key: "medicalReports",
      icon: <Icons.Reports />,
      subItems: [{ key: "medicalReports", path: "/admin/reports/medical" }],
    },
  ],
  settings: [
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
