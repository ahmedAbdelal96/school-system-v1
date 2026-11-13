/**
 * ============================================================================
 * School Management System - Navigation Items Configuration
 * ============================================================================
 *
 * Dynamic navigation structure based on user roles.
 * Each role gets a customized navigation menu.
 *
 * Roles with full access: Superadmin, ITSupport, Admin
 * Roles with limited access: Teacher, Student, Parent, Staff, etc.
 *
 * @module navigation-items
 * @version 2.0.0 - Refactored for School Management System
 */

import { Icons } from "@/config/navigation";
import React from "react";
import { UserRole } from "@/types/school";
import { NavItem, NavigationConfig } from "./navigation/types";

// Import role-based navigation configs
import { adminNavigation } from "./navigation/admin";
import { teacherNavigation } from "./navigation/teacher";
import { studentNavigation } from "./navigation/student";
import { parentNavigation } from "./navigation/parent";
import { superAdminNavigation } from "./navigation/super-admin";
import { librarianNavigation } from "./navigation/librarian";
import { accountantNavigation } from "./navigation/accountant";
import { nurseNavigation } from "./navigation/nurse";
import { busDriverNavigation } from "./navigation/bus-driver";
import { hrNavigation } from "./navigation/hr";

// Re-export types
export type { NavItem, NavigationConfig };

// Re-export navigation configs
export {
  adminNavigation,
  teacherNavigation,
  studentNavigation,
  parentNavigation,
  superAdminNavigation,
  librarianNavigation,
  accountantNavigation,
  nurseNavigation,
  busDriverNavigation,
  hrNavigation,
};

// ============================================
// GET NAVIGATION BY ROLE
// ============================================
export function getNavigationByRole(role: UserRole): NavigationConfig {
  switch (role) {
    // Platform Level
    case "Superadmin":
    case "ITSupport":
      return superAdminNavigation;

    // School Admin Level
    case "Admin":
    case "Manager":
    case "ITSchool":
    case "Developer":
      return adminNavigation;

    // Teaching Staff
    case "Teacher":
      return teacherNavigation;

    // Students
    case "Student":
      return studentNavigation;

    // Parents
    case "Parent":
      return parentNavigation;

    // Specialized Staff
    case "Librarian":
      return librarianNavigation;

    case "Accountant":
      return accountantNavigation;

    case "Nurse":
      return nurseNavigation;

    case "BusDriver":
      return busDriverNavigation;

    case "HR":
      return hrNavigation;

    // Other Staff - basic navigation
    case "Counselor":
    case "Receptionist":
    case "Security":
    case "CafeteriaStaff":
    case "Staff":
    case "Auditor":
    case "Other":
    default:
      return {
        main: [
          { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
          { key: "operationalRequests", icon: <Icons.Calendar />, path: "/requests" },
        ],
        academic: [],
        management: [],
        reports: [],
        settings: [
          { key: "profile", icon: <Icons.Profile />, path: "/profile" },
          { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
        ],
      };
  }
}

/**
 * Get all navigation sections merged into a flat array
 */
export function getAllNavItems(config: NavigationConfig): NavItem[] {
  return [
    ...config.main,
    ...config.academic,
    ...config.management,
    ...config.reports,
    ...config.settings,
  ];
}

/**
 * Check if a role has access to a specific navigation item
 */
export function hasNavAccess(item: NavItem, userRole: UserRole): boolean {
  if (!item.roles || item.roles.length === 0) return true;
  return item.roles.includes(userRole);
}
