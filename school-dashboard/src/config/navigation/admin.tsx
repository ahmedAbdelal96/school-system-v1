import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// ============================================
// ADMIN NAVIGATION (Production-safe routes only)
// For: Admin, Manager, ITSchool
// ============================================
//
// IMPORTANT:
// Keep only links that have concrete pages under src/app/[locale]/admin.
// This avoids recurring "not found" issues from partially implemented modules.
export const adminNavigation: NavigationConfig = {
  main: [
    {
      key: "dashboard",
      icon: <Icons.Dashboard />,
      path: "/dashboard",
    },
    {
      key: "students",
      icon: <Icons.Students />,
      subItems: [
        { key: "studentAdmission", path: "/students/admission" },
        { key: "studentPlacement", path: "/students/placement" },
        { key: "allStudents", path: "/students" },
      ],
    },
    {
      key: "teachers",
      icon: <Icons.Teachers />,
      subItems: [
        { key: "allTeachers", path: "/teachers" },
        { key: "addTeacher", path: "/teachers/new" },
      ],
    },
  ],

  academic: [
    {
      key: "attendance",
      icon: <Icons.Attendance />,
      subItems: [
        { key: "attendanceRecords", path: "/attendance" },
        { key: "takeAttendance", path: "/attendance/check-in" },
      ],
    },
    {
      key: "classes",
      icon: <Icons.Classes />,
      subItems: [
        { key: "allClasses", path: "/classes" },
        { key: "addClass", path: "/classes/new" },
      ],
    },
    {
      key: "subjects",
      icon: <Icons.Subjects />,
      subItems: [
        { key: "allSubjects", path: "/academics/subjects" },
        { key: "addSubject", path: "/academics/subjects/new" },
        { key: "gradeCurriculum", path: "/academics/curriculum" },
        { key: "teachingAssignments", path: "/academics/teaching-assignments" },
        { key: "classSubjects", path: "/academics/class-subjects" },
        { key: "teacherSubjects", path: "/academics/teacher-subjects" },
      ],
    },
    {
      key: "timetables",
      icon: <Icons.Timetable />,
      subItems: [
        { key: "timetableEditor", path: "/timetables/editor" },
        { key: "dayStructures", path: "/timetables/day-structures" },
        { key: "timetableViews", path: "/timetables/views" },
        { key: "classTimetables", path: "/timetables/classes" },
        { key: "teacherTimetables", path: "/timetables/teachers" },
        { key: "createTimetable", path: "/timetables/new" },
      ],
    },
    {
      key: "exams",
      icon: <Icons.Exams />,
      subItems: [
        { key: "allExams", path: "/exams" },
        { key: "createExam", path: "/exams/new" },
      ],
    },
    {
      key: "grades",
      icon: <Icons.Grades />,
      subItems: [
        { key: "assessmentPolicy", path: "/assessment/policy" },
        { key: "assessmentResults", path: "/assessment/results" },
        { key: "assessmentCertificates", path: "/assessment/certificates" },
        { key: "assessmentControl", path: "/assessment/control" },
        { key: "gradeReview", path: "/grades/review" },
        { key: "viewGrades", path: "/grades/reports" },
        { key: "gradingScales", path: "/grades/scales" },
      ],
    },
    {
      key: "homework",
      icon: <Icons.Homework />,
      subItems: [{ key: "homeworkStats", path: "/homework" }],
    },
    {
      key: "subjectMaterials",
      icon: <Icons.Materials />,
      subItems: [
        { key: "allMaterials", path: "/academics/subject-materials" },
        { key: "addMaterial", path: "/academics/subject-materials/new" },
      ],
    },
  ],

  management: [
    {
      key: "adminOperations",
      icon: <Icons.Dashboard />,
      path: "/admin-operations",
    },
    {
      key: "nfc",
      icon: <Icons.CreditCard />,
      subItems: [
        { key: "nfcTags", path: "/nfc/tags" },
        { key: "nfcUsage", path: "/nfc/usage" },
      ],
    },
    {
      key: "cafeteria",
      icon: <Icons.Cafeteria />,
      subItems: [
        { key: "cafeteriaPos", path: "/cafeteria/pos" },
      ],
    },
    {
      key: "feesFinance",
      icon: <Icons.Fees />,
      subItems: [
        { key: "feesFinanceDesk", path: "/fees-finance/desk" },
        { key: "feesFinanceOverview", path: "/fees-finance" },
        { key: "feesFinancePaymentPlans", path: "/fees-finance/payment-plans" },
        { key: "feesFinancePayments", path: "/fees-finance/payments" },
        { key: "feesFinanceAdjustments", path: "/fees-finance/adjustments" },
        { key: "feesFinanceDayClose", path: "/fees-finance/day-close" },
        { key: "feesFinanceLedger", path: "/fees-finance/ledger" },
        { key: "feesFinanceAccounting", path: "/fees-finance/accounting" },
        { key: "feesFinanceOpeningBalances", path: "/fees-finance/accounting/opening-balances" },
        { key: "feesFinanceProfitAndLoss", path: "/fees-finance/accounting/profit-and-loss" },
        { key: "feesFinanceBalanceSheet", path: "/fees-finance/accounting/balance-sheet" },
        { key: "feesFinanceHealth", path: "/fees-finance/accounting/health" },
      ],
    },
    {
      key: "transport",
      icon: <Icons.Transport />,
      subItems: [
        { key: "buses", path: "/transport/buses" },
        { key: "routes", path: "/transport/routes" },
      ],
    },
    {
      key: "events",
      icon: <Icons.Events />,
      subItems: [
        { key: "allEvents", path: "/events" },
        { key: "createEvent", path: "/events/new" },
      ],
    },
    {
      key: "announcements",
      icon: <Icons.Announcements />,
      subItems: [
        { key: "allAnnouncements", path: "/announcements" },
        { key: "createAnnouncement", path: "/announcements/new" },
      ],
    },
    {
      key: "notifications",
      icon: <Icons.Notifications />,
      subItems: [
        { key: "allNotifications", path: "/notifications" },
        { key: "sendNotification", path: "/notifications" },
      ],
    },
    {
      key: "medicalRecords",
      icon: <Icons.Medical />,
      subItems: [
        { key: "allMedicalRecords", path: "/medical-records" },
        { key: "addMedicalRecord", path: "/medical-records/new" },
      ],
    },
    {
      key: "teacherNotes",
      icon: <Icons.Homework />,
      subItems: [{ key: "allNotes", path: "/teacher-notes" }],
    },
    {
      key: "library",
      icon: <Icons.Library />,
      subItems: [
        { key: "allBooks", path: "/library/books" },
        { key: "allBorrowings", path: "/library/borrowings" },
      ],
    },
    {
      key: "activities",
      icon: <Icons.Events />,
      subItems: [
        { key: "allActivities", path: "/activities" },
        { key: "createActivity", path: "/activities/new" },
        { key: "attendanceRecords", path: "/activity-attendance" },
      ],
    },
    {
      key: "complaints",
      icon: <Icons.Announcements />,
      subItems: [
        { key: "myComplaints", path: "/complaints" },
        { key: "manageComplaints", path: "/complaints/manage" },
      ],
    },
    {
      key: "operationalRequests",
      icon: <Icons.Calendar />,
      path: "/requests",
    },
    {
      key: "partnerManagement",
      icon: <Icons.Fees />,
      path: "/partner-management",
    },
  ],

  reports: [
    {
      key: "reports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "attendanceReports", path: "/reports/attendance" },
        { key: "examsReports", path: "/reports/exams" },
        { key: "examPerformanceReports", path: "/reports/exams/performance" },
        { key: "examStudentReports", path: "/reports/exams/students" },
        { key: "homeworkReports", path: "/reports/homework" },
        { key: "academicOperationsReports", path: "/reports/academic-operations" },
        { key: "transportReports", path: "/reports/transport" },
        { key: "libraryReports", path: "/reports/library" },
        { key: "medicalReports", path: "/reports/medical" },
        { key: "engagementReports", path: "/reports/engagement" },
        { key: "securityComplianceReports", path: "/reports/security-compliance" },
        { key: "govOutputs", path: "/printing/gov" },
      ],
    },
  ],

  settings: [
    {
      key: "settings",
      icon: <Icons.Gear />,
      subItems: [
        { key: "schoolSetup", path: "/school-setup" },
        {
          key: "countryTemplate",
          path: "/school-setup/country-template",
          roles: ["Admin", "ITSchool", "Developer"],
        },
        { key: "printingIdentity", path: "/printing/identity" },
        {
          key: "taxSettings",
          path: "/printing/tax-settings",
          roles: ["Admin", "ITSchool", "Developer"],
        },
        { key: "academicYear", path: "/academic-years" },
        {
          key: "yearClose",
          path: "/academic-years/close",
          roles: ["Admin", "Manager", "Developer"],
        },
        { key: "departments", path: "/grade-levels" },
        { key: "schoolProfile", path: "/academic-calendar" },
        { key: "messages", path: "/messaging" },
        { key: "integrations", path: "/uploads-storage" },
      ],
    },
  ],
};

