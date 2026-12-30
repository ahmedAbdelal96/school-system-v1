/**
 * ============================================================================
 * School Management System - Auth Constants
 * ============================================================================
 *
 * Central configuration for authentication system.
 * All auth-related constants in one place for easy maintenance.
 *
 * @module lib/auth/constants
 * @version 2.0.0 - Refactored for School Management System
 */

// ============================================
// Cookie Names
// ============================================

/**
 * Access Token cookie name
 * Stored as HTTP-Only for XSS protection
 */
export const ACCESS_TOKEN_COOKIE = "school_access_token";

/**
 * Refresh Token cookie name
 * Stored as HTTP-Only for XSS protection
 */
export const REFRESH_TOKEN_COOKIE = "school_refresh_token";

/**
 * User data cookie name (non-sensitive data only)
 * Accessible from JavaScript for UI rendering
 */
export const USER_DATA_COOKIE = "school_user_data";

/**
 * User role cookie name
 * Used by middleware for quick role checks
 */
export const USER_ROLE_COOKIE = "school_user_role";

// ============================================
// Cookie Expiration Times
// ============================================

/**
 * Access Token lifetime (15 minutes)
 * Short duration to minimize security risks
 */
export const ACCESS_TOKEN_MAX_AGE = 15 * 60; // 15 minutes in seconds

/**
 * Refresh Token lifetime (7 days)
 * Longer duration for better UX
 */
export const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

/**
 * User data cookie lifetime
 * Same as refresh token
 */
export const USER_DATA_MAX_AGE = REFRESH_TOKEN_MAX_AGE;

// ============================================
// Route Patterns - School Management System
// ============================================

/**
 * Protected routes that require authentication
 * Organized by module for better maintainability
 */
export const PROTECTED_ROUTES = [
  // Core
  "/dashboard",
  "/profile",
  "/notifications",
  "/settings",

  // Academic
  "/academic-years",
  "/grade-levels",
  "/classes",
  "/subjects",
  "/timetables",

  // Personnel
  "/students",
  "/teachers",
  "/parents",
  "/staff",
  "/users",

  // Assessment
  "/exams",
  "/grades",
  "/grading-scales",
  "/homework",

  // Attendance
  "/attendance",

  // Communication
  "/announcements",
  "/events",
  "/messages",

  // Services
  "/library",
  "/transport",
  "/medical-records",
  "/activities",
  "/cafeteria",

  // Admin
  "/reports",
  "/audit-logs",

  // My sections (role-specific)
  "/my-classes",
  "/my-subjects",
  "/my-grades",
  "/my-attendance",
  "/my-children",
];

/**
 * Public routes that don't require authentication
 */
export const PUBLIC_ROUTES = [
  "/signin",
  "/signup",
  "/reset-password",
  "/forgot-password",
  "/verify-email",
];

/**
 * Auth routes - redirect authenticated users away from these
 */
export const AUTH_ROUTES = ["/signin", "/signup"];

/**
 * Super Admin only routes
 * Platform-level management
 */
export const SUPER_ADMIN_ROUTES = [
  "/super-admin",
  "/super-admin/dashboard",
  "/super-admin/schools",
  "/super-admin/users",
  "/super-admin/settings",
  "/super-admin/analytics",
  "/super-admin/audit-logs",
];

/**
 * Admin routes - School administration
 * Requires Admin or Superadmin role
 */
export const ADMIN_ROUTES = [
  "/users",
  "/settings",
  "/audit-logs",
  "/academic-years",
];

/**
 * Teacher routes
 */
export const TEACHER_ROUTES = [
  "/my-classes",
  "/my-subjects",
  "/attendance",
  "/grades",
  "/homework",
  "/materials",
];

/**
 * Student routes
 */
export const STUDENT_ROUTES = [
  "/my-grades",
  "/my-attendance",
  "/homework",
  "/materials",
];

/**
 * Parent routes
 */
export const PARENT_ROUTES = [
  "/my-children",
  "/grades",
  "/attendance",
  "/messages",
];

/**
 * Default redirect after login
 */
export const DEFAULT_LOGIN_REDIRECT = "/dashboard";

/**
 * Login page path
 */
export const LOGIN_PAGE = "/signin";

// ============================================
// API Endpoints
// ============================================

/**
 * Backend API Base URL
 * Uses environment variable or defaults to local development
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

/**
 * Auth API Endpoints
 * Must match the backend NestJS auth routes
 */
export const AUTH_ENDPOINTS = {
  register: `${API_BASE_URL}/auth/register`,
  login: `${API_BASE_URL}/auth/login`,
  refresh: `${API_BASE_URL}/auth/refresh`,
  logout: `${API_BASE_URL}/auth/logout`,
  me: `${API_BASE_URL}/auth/me`,
  switchPersona: `${API_BASE_URL}/auth/switch-persona`,
  sessions: `${API_BASE_URL}/auth/sessions`,
  revokeAll: `${API_BASE_URL}/auth/revoke-all`,
} as const;

// ============================================
// Security Settings
// ============================================

/**
 * Secure cookie options for sensitive data (tokens)
 * HTTP-Only prevents JavaScript access
 */
export const SECURE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/**
 * Public cookie options for UI data
 * Accessible from JavaScript for client-side rendering
 */
export const PUBLIC_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

// ============================================
// Role-based Route Access
// ============================================

/**
 * Maps roles to their allowed route patterns
 * Used by middleware for access control
 */
export const ROLE_ROUTE_ACCESS: Record<string, string[]> = {
  Superadmin: ["*"], // Full access
  ITSupport: ["*"],
  Admin: PROTECTED_ROUTES,
  Manager: [
    "/dashboard",
    "/students",
    "/teachers",
    "/classes",
    "/attendance",
    "/reports",
  ],
  Teacher: [
    "/dashboard",
    "/my-classes",
    "/my-subjects",
    "/attendance",
    "/grades",
    "/homework",
    "/materials",
    "/announcements",
    "/notifications",
    "/profile",
    "/settings",
  ],
  Student: [
    "/dashboard",
    "/my-grades",
    "/my-attendance",
    "/homework",
    "/materials",
    "/announcements",
    "/notifications",
    "/profile",
  ],
  Parent: [
    "/dashboard",
    "/my-children",
    "/grades",
    "/attendance",
    "/announcements",
    "/messages",
    "/notifications",
    "/profile",
  ],
  Librarian: ["/dashboard", "/library", "/notifications", "/profile"],
  Accountant: [
    "/dashboard",
    "/fees",
    "/payments",
    "/reports",
    "/notifications",
    "/profile",
  ],
  Nurse: [
    "/dashboard",
    "/medical-records",
    "/students",
    "/notifications",
    "/profile",
  ],
  BusDriver: ["/dashboard", "/transport", "/attendance", "/notifications", "/profile"],
  CafeteriaStaff: ["/dashboard", "/cafeteria", "/notifications", "/profile"],
  Counselor: ["/dashboard", "/students", "/counseling", "/notifications", "/profile"],
  Receptionist: [
    "/dashboard",
    "/visitors",
    "/announcements",
    "/notifications",
    "/profile",
  ],
  Security: ["/dashboard", "/visitors", "/attendance", "/notifications", "/profile"],
  Staff: ["/dashboard", "/notifications", "/profile"],
  Guest: ["/guest", "/notifications", "/profile"],
  Partner: ["/partner", "/notifications", "/profile"],
  HR: ["/dashboard", "/teachers", "/staff", "/attendance", "/reports", "/profile"],
  ITSchool: ["/dashboard", "/settings", "/users", "/profile"],
  Auditor: ["/dashboard", "/audit-logs", "/reports", "/profile"],
  Developer: ["*"],
  Other: ["/dashboard", "/profile"],
};
