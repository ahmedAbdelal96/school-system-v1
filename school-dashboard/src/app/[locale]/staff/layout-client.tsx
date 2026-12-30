"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { getNavigationByRole } from "@/config/navigation-items";
import { useAuthStore } from "@/stores/auth-store";
import type { UserRole } from "@/types/school";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const role = useAuthStore((state) => state.user?.roles?.[0]) as UserRole | undefined;
  // Absolute nav paths: no base prefix, so cross-namespace links stay correct.
  return (
    <DashboardLayout navigation={getNavigationByRole(role ?? "Staff")}>
      {children}
    </DashboardLayout>
  );
}
