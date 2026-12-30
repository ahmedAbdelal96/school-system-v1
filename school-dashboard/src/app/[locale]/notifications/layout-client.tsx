"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { getNavigationByRole } from "@/config/navigation-items";
import { useAuthStore } from "@/stores/auth-store";
import type { UserRole } from "@/types/school";

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  const role = useAuthStore((state) => state.user?.roles?.[0]) as UserRole | undefined;
  const navigation = getNavigationByRole(role ?? "Staff");
  // Teacher/Parent navs use relative paths with a base prefix in their own
  // layouts; here absolute-path roles render as-is, others get their prefix.
  const basePathPrefix =
    role === "Teacher"
      ? "/teacher"
      : role === "Parent"
        ? "/parent"
        : role === "Superadmin" || role === "ITSupport"
          ? "/super-admin"
          : role === "Admin" || role === "Manager" || role === "ITSchool" || role === "Developer"
            ? "/admin"
            : "";
  return (
    <DashboardLayout navigation={navigation} basePathPrefix={basePathPrefix}>
      {children}
    </DashboardLayout>
  );
}
