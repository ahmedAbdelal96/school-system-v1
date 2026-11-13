
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// HR Navigation
export const hrNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
    {
      key: "employees",
      icon: <Icons.Staff />,
      subItems: [
        { key: "allEmployees", path: "/hr/employees" },
        { key: "addEmployee", path: "/hr/employees/new" },
        { key: "departments", path: "/hr/departments" },
      ],
    },
  ],
  academic: [],
  management: [
    {
      key: "operationalRequests",
      icon: <Icons.Calendar />,
      path: "/requests",
    },
    {
      key: "attendance",
      icon: <Icons.Attendance />,
      subItems: [
        { key: "employeeAttendance", path: "/hr/attendance" },
        { key: "leaveRequests", path: "/hr/leave-requests" },
        { key: "holidays", path: "/hr/holidays" },
      ],
    },
    {
      key: "payroll",
      icon: <Icons.Payroll />,
      subItems: [
        { key: "salaries", path: "/hr/payroll/salaries" },
        { key: "generatePayroll", path: "/hr/payroll/generate" },
        { key: "payslips", path: "/hr/payroll/payslips" },
      ],
    },
    {
      key: "recruitment",
      icon: <Icons.Recruitment />,
      subItems: [
        { key: "openPositions", path: "/hr/recruitment/positions" },
        { key: "applications", path: "/hr/recruitment/applications" },
      ],
    },
  ],
  reports: [
    {
      key: "hrReports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "staffReport", path: "/hr/reports/staff" },
        { key: "attendanceReport", path: "/hr/reports/attendance" },
        { key: "payrollReport", path: "/hr/reports/payroll" },
      ],
    },
  ],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
};
