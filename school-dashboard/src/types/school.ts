/**
 * ============================================================================
 * School Management System - Type Definitions
 * ============================================================================
 *
 * Core type definitions for the School Management System.
 * These types align with the backend Prisma schema and provide
 * type safety throughout the frontend application.
 *
 * @module types/school
 * @version 1.0.0
 */

// ============================================
// ENUMS - Matching Backend Prisma Schema
// ============================================

/**
 * User roles in the system.
 * Each role has specific permissions and access levels.
 *
 * @description
 * - Superadmin: Full platform access, manages all schools
 * - Admin: School administrator, full school access
 * - Manager: Department/branch manager
 * - Teacher: Teaching staff with class management
 * - Student: Student access (limited to student portal)
 * - Parent: Parent access (limited to parent portal)
 * - Staff: General school staff
 * - Librarian: Library management access
 * - Accountant: Financial management access
 * - Nurse: Medical records access
 * - Counselor: Student counseling access
 * - Receptionist: Front desk operations
 * - Security: Security operations
 * - BusDriver: Transportation management
 * - CafeteriaStaff: Cafeteria operations
 */
export type UserRole =
  | "Superadmin"
  | "ITSupport"
  | "Admin"
  | "Manager"
  | "ITSchool"
  | "HR"
  | "Teacher"
  | "Student"
  | "Parent"
  | "Staff"
  | "Guest"
  | "Librarian"
  | "Accountant"
  | "Nurse"
  | "CafeteriaStaff"
  | "BusDriver"
  | "Counselor"
  | "Receptionist"
  | "Security"
  | "Auditor"
  | "Developer"
  | "Partner"
  | "Other";

/**
 * Persona types - represents the user's role within a specific school context.
 * A user can have multiple personas across different schools.
 */
export type PersonaType =
  | "Teacher"
  | "Parent"
  | "Student"
  | "Staff"
  | "BusDriver"
  | "Librarian"
  | "Nurse";

/**
 * User account status
 */
export type UserStatus =
  | "Active"
  | "Inactive"
  | "Suspended"
  | "Pending"
  | "Locked"
  | "Deleted";

/**
 * School status
 */
export type SchoolStatus = "Active" | "Inactive" | "Deleted";

/**
 * School types
 */
export type SchoolType =
  | "Public"
  | "Private"
  | "International"
  | "Religious"
  | "Vocational"
  | "Charter";

/**
 * Student status
 */
export type StudentStatus =
  | "Active"
  | "Inactive"
  | "Graduated"
  | "Suspended"
  | "Transferred";

/**
 * Attendance status
 */
export type AttendanceStatus =
  | "Present"
  | "Absent"
  | "Late"
  | "Excused"
  | "Boarded"
  | "Left";

export type AttendanceLocationType = 
  | "SchoolGate"
  | "Class"
  | "Bus"
  | "Activity"
  | "Library"
  | "Cafeteria"
  | "Clinic"
  | "Other";

/**
 * Grade level stages
 */
export type StageType =
  | "Primary"
  | "Secondary"
  | "Tertiary"
  | "PrePrimary"
  | "Kindergarten"
  | "MiddleSchool"
  | "HighSchool"
  | "Other";

/**
 * Exam types
 */
export type ExamType = "CheckTest" | "MidTerm" | "Final" | "Quiz";

/**
 * Notification types
 */
export type NotificationType =
  | "System"
  | "Academic"
  | "Attendance"
  | "Payment"
  | "Activity"
  | "Message"
  | "Announcement"
  | "Alert";

/**
 * Notification priority levels
 */
export type NotificationPriority = "Low" | "Medium" | "High" | "Urgent";

// ============================================
// CORE ENTITIES
// ============================================

/**
 * School entity - represents a school in the system
 */
export interface School {
  id: string;
  name: string;
  nameAr?: string;
  status: SchoolStatus;
  type?: SchoolType;
  address?: string;
  phone?: string;
  countryCode?: string;
  email?: string;
  website?: string;
  logo?: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * User entity - base user information
 */
export interface User {
  id: string;
  schoolId?: string;
  fullName: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  roleId?: string;
  status: UserStatus;
  lastLogin?: string;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * User persona - a user's role in a specific school context
 */
export interface UserPersona {
  id: string;
  userId: string;
  schoolId: string;
  type: PersonaType;
  isPrimary: boolean;
  createdAt: string;
}

/**
 * Role entity
 */
export interface Role {
  id: string;
  name: UserRole;
  description?: string;
  isSystem?: boolean;
}

/**
 * Permission entity
 */
export interface Permission {
  id: string;
  name: string;
  nameAr?: string;
  description?: string;
}

// ============================================
// ACADEMIC ENTITIES
// ============================================

/**
 * Academic year entity
 */
export interface AcademicYear {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  startDate: string;
  endDate: string;
  status: string;
}

/**
 * Grade level entity
 */
export interface GradeLevel {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  code: string;
  stage: StageType;
  displayOrder: number;
  description?: string;
}

/**
 * Class entity
 */
export interface Class {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  gradeLevelId: string;
  maxStudents?: number;
  minStudents?: number;
}

/**
 * Subject entity
 */
export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  code: string;
  description?: string;
}

/**
 * Timetable entry
 */
export interface Timetable {
  id: string;
  schoolId: string;
  academicYearId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  location?: string;
}

// ============================================
// PERSONNEL ENTITIES
// ============================================

/**
 * Teacher entity
 */
export interface Teacher {
  id: string;
  userId: string;
  schoolId: string;
  user?: User;
}

/**
 * Student entity
 */
export interface Student {
  id: string;
  schoolId: string;
  userId: string;
  gradeLevelId: string;
  classId?: string;
  status: StudentStatus;
  user?: User;
  gradeLevel?: GradeLevel;
  class?: Class;
}

/**
 * Parent entity
 */
export interface Parent {
  id: string;
  userId: string;
  schoolId: string;
  relationship?: string;
  user?: User;
}

// ============================================
// ASSESSMENT ENTITIES
// ============================================

/**
 * Exam entity
 */
export interface Exam {
  id: string;
  schoolId: string;
  subjectId: string;
  classId: string;
  academicYearId: string;
  name: string;
  nameAr?: string;
  type: ExamType;
  examDate: string;
  startTime: string;
  endTime: string;
  duration: number;
  totalMarks: number;
  passingMarks: number;
}

/**
 * Grade entity
 */
export interface Grade {
  id: string;
  schoolId: string;
  studentId: string;
  subjectId: string;
  academicYearId: string;
  teacherId?: string;
  examType?: string;
  score?: number;
  maxScore?: number;
  gradeLabel?: string;
  gpaValue?: number;
}

/**
 * Grading scale entity
 */
export interface GradingScale {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  description?: string;
  isDefault: boolean;
}

// ============================================
// ATTENDANCE ENTITIES
// ============================================

/**
 * Attendance record
 */
export interface Attendance {
  id: string;
  sessionId: string;
  schoolId: string;
  studentId: string;
  eventType: "CheckIn" | "CheckOut";
  timestamp: string;
  locationType?: string;
  locationName?: string;
  method: "NFC" | "QR" | "Manual" | "Biometric";
  status?: AttendanceStatus;
}

// ============================================
// NOTIFICATION ENTITIES
// ============================================

/**
 * User notification
 */
export interface UserNotification {
  id: string;
  schoolId: string;
  userId: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  titleAr?: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

// ============================================
// AUTH CONTEXT
// ============================================

/**
 * Authenticated user context - returned from auth endpoints
 * Contains all information needed for the frontend
 */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  nameAr?: string;
  avatar?: string;
  studentId?: string;
  roles: UserRole[];
  personas: PersonaType[];
  activePersona?: PersonaType;
  schoolId?: string;
  schoolName?: string;
  permissions?: string[];
  mustChangePassword?: boolean;
}

/**
 * Auth school context - the school the user is currently working in
 */
export interface AuthSchool {
  id: string;
  name: string;
  nameAr?: string;
  logo?: string;
  type?: SchoolType;
}

/**
 * Complete auth session
 */
export interface AuthSession {
  user: AuthUser;
  school?: AuthSchool;
}

// ============================================
// API RESPONSE TYPES
// ============================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

/**
 * Paginated API response
 */
export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/**
 * API error response
 */
export interface ApiError {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
  statusCode: number;
}

// ============================================
// DASHBOARD TYPES
// ============================================

/**
 * Dashboard summary statistics
 */
export interface DashboardSummary {
  totalStudents: number;
  totalTeachers: number;
  totalClasses?: number;
  totalSubjects?: number;
  attendanceRate?: number;
  upcomingExams?: number;
}

/**
 * Quick stats card data
 */
export interface QuickStat {
  label: string;
  labelAr: string;
  value: number | string;
  change?: number;
  changeType?: "increase" | "decrease" | "neutral";
  icon?: string;
}

// ============================================
// UTILITY TYPES
// ============================================

/**
 * Select option for dropdowns
 */
export interface SelectOption {
  value: string;
  label: string;
  labelAr?: string;
}

/**
 * Table column definition
 */
export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  labelAr?: string;
  sortable?: boolean;
  width?: string;
  render?: (value: T[keyof T], row: T) => React.ReactNode;
}

/**
 * Filter option
 */
export interface FilterOption {
  key: string;
  label: string;
  labelAr?: string;
  type: "text" | "select" | "date" | "dateRange" | "number";
  options?: SelectOption[];
}

// ============================================
// ROLE-BASED ACCESS
// ============================================

/**
 * Role permissions mapping
 * Defines which modules each role can access
 */
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  Superadmin: ["*"], // Full access
  ITSupport: ["*"], // Full access for support
  Admin: [
    "dashboard",
    "students",
    "teachers",
    "parents",
    "classes",
    "subjects",
    "timetables",
    "exams",
    "grades",
    "attendance",
    "announcements",
    "notifications",
    "reports",
    "settings",
    "users",
  ],
  Manager: [
    "dashboard",
    "students",
    "teachers",
    "classes",
    "attendance",
    "reports",
  ],
  ITSchool: ["dashboard", "settings", "users"],
  HR: ["dashboard", "teachers", "staff", "attendance", "reports"],
  Teacher: [
    "dashboard",
    "my-classes",
    "my-subjects",
    "attendance",
    "grades",
    "homework",
    "materials",
    "announcements",
  ],
  Student: ["dashboard", "my-grades", "my-attendance", "homework", "materials"],
  Parent: [
    "dashboard",
    "my-children",
    "grades",
    "attendance",
    "announcements",
    "messages",
  ],
  Staff: ["dashboard"],
  Guest: [],
  Librarian: ["dashboard", "library"],
  Accountant: ["dashboard", "fees", "payments", "reports"],
  Nurse: ["dashboard", "medical-records"],
  CafeteriaStaff: ["dashboard", "cafeteria"],
  BusDriver: ["dashboard", "transport", "attendance", "announcements"],
  Counselor: ["dashboard", "students", "counseling"],
  Receptionist: ["dashboard", "visitors", "announcements"],
  Security: ["dashboard", "visitors", "attendance"],
  Auditor: ["dashboard", "audit-logs", "reports"],
  Developer: ["*"],
  Partner: ["dashboard", "notifications"],
  Other: ["dashboard"],
};

/**
 * Check if a role has access to a specific module
 */
export function hasModuleAccess(role: UserRole, module: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes("*") || permissions.includes(module);
}

/**
 * Get allowed modules for a role
 */
export function getAllowedModules(role: UserRole): string[] {
  return ROLE_PERMISSIONS[role] || [];
}
