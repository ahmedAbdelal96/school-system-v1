import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// HR navigation — employees are the teachers/staff records that exist today.
// Payroll screens live under /admin/payroll; labels come from
// financeOperations.nav.* (see DynamicSidebar fallback). Leave and
// recruitment screens do not exist yet and are not linked.
export const hrNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    {
      key: "teachers",
      icon: <Icons.Teachers />,
      subItems: [{ key: "allTeachers", path: "/admin/teachers" }],
    },
  ],
  academic: [],
  management: [
    {
      key: "payroll",
      icon: <Icons.Money />,
      subItems: [
        { key: "payroll", path: "/admin/payroll" },
        { key: "financeExpenses", path: "/admin/finance-expenses" },
      ],
    },
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings: [
    { key: "myPayslips", icon: <Icons.Money />, path: "/staff/my-payslips" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
