/**
 * Quick actions per role for the role home ("بيت لكل دور").
 * Every path must be a real, API-backed route the role may open;
 * scripts/validate-navigation-paths.mjs enforces that.
 */
export type RoleHomeAction = {
  /** i18n key under navigation.roleHome.actions */
  key: string;
  path: string;
  /** primary = the one task this role does most; rendered first and larger */
  primary?: boolean;
};

export const ROLE_HOME_ACTIONS: Record<string, RoleHomeAction[]> = {
  Accountant: [
    { key: "accountantDesk", path: "/admin/fees-finance/desk", primary: true },
    { key: "collectFees", path: "/admin/fees-finance/payments" },
    { key: "wallet", path: "/admin/fees-finance/wallet" },
    { key: "dayClose", path: "/admin/fees-finance/day-close" },
    { key: "financeReports", path: "/admin/reports/finance" },
    { key: "notifications", path: "/notifications" },
  ],
  HR: [
    { key: "employees", path: "/admin/teachers", primary: true },
    { key: "requests", path: "/staff/requests" },
    { key: "notifications", path: "/notifications" },
  ],
  Librarian: [
    { key: "borrowings", path: "/admin/library/borrowings", primary: true },
    { key: "books", path: "/admin/library/books" },
    { key: "addBook", path: "/admin/library/books/new" },
    { key: "notifications", path: "/notifications" },
  ],
  Nurse: [
    { key: "addMedicalRecord", path: "/admin/medical-records/new", primary: true },
    { key: "medicalRecords", path: "/admin/medical-records" },
    { key: "students", path: "/admin/students" },
    { key: "notifications", path: "/notifications" },
  ],
  CafeteriaStaff: [
    { key: "pos", path: "/admin/cafeteria/pos", primary: true },
    { key: "requests", path: "/staff/requests" },
    { key: "notifications", path: "/notifications" },
  ],
  Counselor: [
    { key: "complaints", path: "/admin/complaints/manage", primary: true },
    { key: "students", path: "/admin/students" },
    { key: "requests", path: "/staff/requests" },
    { key: "notifications", path: "/notifications" },
  ],
  Receptionist: [
    { key: "checkIn", path: "/admin/attendance/check-in", primary: true },
    { key: "students", path: "/admin/students" },
    { key: "requests", path: "/staff/requests" },
    { key: "notifications", path: "/notifications" },
  ],
  Security: [
    { key: "checkIn", path: "/admin/attendance/check-in", primary: true },
    { key: "students", path: "/admin/students" },
    { key: "requests", path: "/staff/requests" },
    { key: "notifications", path: "/notifications" },
  ],
  Auditor: [
    { key: "auditLogs", path: "/admin/audit-logs", primary: true },
    { key: "reports", path: "/admin/reports/finance" },
    { key: "notifications", path: "/notifications" },
    { key: "profile", path: "/profile" },
  ],
  Partner: [
    { key: "partnerHome", path: "/partner", primary: true },
    { key: "notifications", path: "/notifications" },
    { key: "profile", path: "/profile" },
  ],
  Guest: [
    { key: "guestHome", path: "/guest", primary: true },
    { key: "notifications", path: "/notifications" },
    { key: "profile", path: "/profile" },
  ],
  Staff: [
    { key: "requests", path: "/staff/requests", primary: true },
    { key: "notifications", path: "/notifications" },
    { key: "profile", path: "/profile" },
  ],
  Student: [
    { key: "homework", path: "/student/homework", primary: true },
    { key: "timetable", path: "/student/timetable" },
    { key: "grades", path: "/student/grades" },
    { key: "exams", path: "/student/exams" },
    { key: "announcements", path: "/student/announcements" },
    { key: "materials", path: "/student/subject-materials" },
    { key: "attendance", path: "/student/reports/attendance" },
    { key: "library", path: "/student/library" },
    { key: "finance", path: "/student/finance" },
    { key: "notifications", path: "/notifications" },
  ],
};

export function roleHomeActions(role: string | undefined): RoleHomeAction[] {
  if (!role) return [];
  return ROLE_HOME_ACTIONS[role] ?? ROLE_HOME_ACTIONS.Staff;
}
