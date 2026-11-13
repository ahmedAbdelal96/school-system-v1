
import React from "react";
import { UserRole } from "@/types/school";

// ============================================
// Types
// ============================================

export type NavItem = {
  key: string;
  icon?: React.ReactNode;
  path?: string;
  roles?: UserRole[]; // If specified, only these roles can see the item
  subItems?: {
    key: string;
    path: string;
    pro?: boolean;
    new?: boolean;
    roles?: UserRole[];
  }[];
};

export type NavigationConfig = {
  main: NavItem[];
  academic: NavItem[];
  management: NavItem[];
  reports: NavItem[];
  settings: NavItem[];
};
