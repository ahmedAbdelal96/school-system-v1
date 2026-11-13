
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Nurse / Medical Staff Navigation
export const nurseNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
    {
      key: "students",
      icon: <Icons.Students />,
      subItems: [
        { key: "allStudents", path: "/medical/students" },
        { key: "searchStudent", path: "/medical/students/search" },
      ],
    },
  ],
  academic: [],
  management: [
    {
      key: "medicalRecords",
      icon: <Icons.Medical />,
      subItems: [
        { key: "viewRecords", path: "/medical/records" },
        { key: "addRecord", path: "/medical/records/new" },
        { key: "allergies", path: "/medical/allergies" },
      ],
    },
    {
      key: "healthCheckups",
      icon: <Icons.Checkup />,
      subItems: [
        { key: "scheduleCheckup", path: "/medical/checkups/schedule" },
        { key: "checkupRecords", path: "/medical/checkups" },
      ],
    },
    {
      key: "incidents",
      icon: <Icons.Incidents />,
      subItems: [
        { key: "reportIncident", path: "/medical/incidents/new" },
        { key: "viewIncidents", path: "/medical/incidents" },
      ],
    },
  ],
  reports: [
    {
      key: "healthReports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "healthStats", path: "/medical/reports/stats" },
        { key: "incidentReport", path: "/medical/reports/incidents" },
      ],
    },
  ],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
};
