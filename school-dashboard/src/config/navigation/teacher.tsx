
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// ============================================
// TEACHER NAVIGATION
// ============================================
export const teacherNavigation: NavigationConfig = {
  main: [
    {
      key: "dashboard",
      icon: <Icons.Dashboard />,
      path: "/dashboard",
    },
    {
      key: "myClasses",
      icon: <Icons.Classes />,
      subItems: [
        { key: "classes", path: "/my-classes" },
        { key: "students", path: "/my-classes/students" },
      ],
    },
    {
      key: "mySubjects",
      icon: <Icons.Subjects />,
      path: "/my-subjects",
    },
  ],

  academic: [
    {
      key: "attendance",
      icon: <Icons.Attendance />,
      subItems: [
        { key: "takeAttendance", path: "/attendance/take" },
        { key: "viewRecords", path: "/attendance/records" },
      ],
    },
    {
      key: "grades",
      icon: <Icons.Grades />,
      subItems: [
        { key: "gradeEntry", path: "/grades/entry" },
        { key: "viewGrades", path: "/grades" },
      ],
    },
    {
      key: "homework",
      icon: <Icons.Homework />,
      subItems: [
        { key: "allHomework", path: "/teacher/homework" },
        { key: "assignHomework", path: "/teacher/homework/new" },
        { key: "grading", path: "/teacher/homework/grading" },
      ],
    },
    {
      key: "subjectMaterials",
      icon: <Icons.Materials />,
      subItems: [
        { key: "myMaterials", path: "/teacher/subject-materials" },
        { key: "addMaterial", path: "/teacher/subject-materials/new" },
      ],
    },
    {
      key: "exams",
      icon: <Icons.Exams />,
      subItems: [
        { key: "myExams", path: "/teacher/exams" },
        { key: "createExam", path: "/teacher/exams/new" },
      ],
    },
    {
      key: "teacherNotes",
      icon: <Icons.Homework />,
      path: "/teacher/teacher-notes",
    },
  ],

  management: [
    {
      key: "operationalRequests",
      icon: <Icons.Calendar />,
      path: "/requests",
    },
    {
      key: "schedule",
      icon: <Icons.Timetable />,
      path: "/my-schedule",
    },
  ],

  reports: [],

  settings: [],
};
