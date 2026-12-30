import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Navigation for specialized staff roles. Absolute paths to real screens only;
// roles whose dedicated screens do not exist yet get requests/notifications
// plus the closest real operational screen their API permissions allow.

const settings = [
  { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  { key: "profile", icon: <Icons.Profile />, path: "/profile" },
];

export const cafeteriaNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    { key: "cafeteriaPos", icon: <Icons.Cafeteria />, path: "/admin/cafeteria/pos" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings,
};

export const counselorNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    { key: "students", icon: <Icons.Students />, path: "/admin/students" },
  ],
  academic: [],
  management: [
    { key: "manageComplaints", icon: <Icons.Announcements />, path: "/admin/complaints/manage" },
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings,
};

export const receptionistNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    { key: "students", icon: <Icons.Students />, path: "/admin/students" },
    { key: "checkIn", icon: <Icons.Attendance />, path: "/admin/attendance/check-in" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings,
};

export const securityNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    { key: "checkIn", icon: <Icons.Attendance />, path: "/admin/attendance/check-in" },
    { key: "students", icon: <Icons.Students />, path: "/admin/students" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings,
};

export const auditorNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
  ],
  academic: [],
  management: [],
  reports: [
    {
      key: "reports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "financialReports", path: "/admin/reports/finance" },
        { key: "attendanceReports", path: "/admin/reports/attendance" },
        { key: "libraryReports", path: "/admin/reports/library" },
        { key: "medicalReports", path: "/admin/reports/medical" },
        { key: "securityComplianceReports", path: "/admin/reports/security-compliance" },
        { key: "auditLogs", path: "/admin/audit-logs" },
      ],
    },
  ],
  settings,
};

export const staffNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings,
};
