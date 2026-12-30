import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Student portal navigation — only screens that exist and are API-backed.
export const studentNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/student" },
  ],
  academic: [
    {
      key: "homework",
      icon: <Icons.Homework />,
      subItems: [
        { key: "myHomework", path: "/student/homework" },
        { key: "upcoming", path: "/student/homework?tab=upcoming" },
        { key: "overdue", path: "/student/homework?tab=overdue" },
      ],
    },
    {
      key: "exams",
      icon: <Icons.Exams />,
      subItems: [
        { key: "upcomingExams", path: "/student/exams" },
        { key: "examResults", path: "/student/exams?tab=history" },
      ],
    },
    { key: "myGrades", icon: <Icons.Grades />, path: "/student/grades" },
    { key: "myTimetable", icon: <Icons.Timetable />, path: "/student/timetable" },
    { key: "subjectMaterials", icon: <Icons.Materials />, path: "/student/subject-materials" },
    { key: "myAttendance", icon: <Icons.Attendance />, path: "/student/reports/attendance" },
  ],
  management: [
    { key: "announcements", icon: <Icons.Announcements />, path: "/student/announcements" },
    { key: "library", icon: <Icons.Library />, path: "/student/library" },
    { key: "finance", icon: <Icons.Fees />, path: "/student/finance" },
  ],
  reports: [],
  settings: [
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
