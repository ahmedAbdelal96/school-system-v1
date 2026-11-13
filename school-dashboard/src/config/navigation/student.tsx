
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// ============================================
// STUDENT NAVIGATION
// ============================================
export const studentNavigation: NavigationConfig = {
  main: [
    {
      key: "dashboard",
      icon: <Icons.Dashboard />,
      path: "/dashboard",
    },
    {
      key: "myClasses",
      icon: <Icons.Classes />,
      path: "/my-classes",
    },
  ],

  academic: [
    {
      key: "myGrades",
      icon: <Icons.Grades />,
      subItems: [
        { key: "currentGrades", path: "/my-grades" },
        { key: "reportCard", path: "/my-grades/report-card" },
      ],
    },
    {
      key: "myAttendance",
      icon: <Icons.Attendance />,
      path: "/my-attendance",
    },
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
      key: "subjectMaterials",
      icon: <Icons.Materials />,
      path: "/student/subject-materials",
    },
    {
      key: "exams",
      icon: <Icons.Exams />,
      subItems: [
        { key: "upcomingExams", path: "/student/exams" },
        { key: "examResults", path: "/student/exams?tab=history" },
      ],
    },
    {
      key: "events",
      icon: <Icons.Events />,
      path: "/events",
    },
  ],

  management: [
    {
      key: "schedule",
      icon: <Icons.Timetable />,
      path: "/my-schedule",
    },
    {
      key: "library",
      icon: <Icons.Library />,
      path: "/student/library",
    },
  ],

  reports: [],

  settings: [
    {
      key: "profile",
      icon: <Icons.Profile />,
      path: "/profile",
    },
    {
      key: "notifications",
      icon: <Icons.Notifications />,
      path: "/notifications",
    },
    {
      key: "announcements",
      icon: <Icons.Announcements />,
      path: "/announcements",
    },
  ],
};
