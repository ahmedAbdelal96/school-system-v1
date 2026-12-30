"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { getNavigationByRole } from "@/config/navigation-items";
import { useAuthStore } from "@/stores/auth-store";
import type { UserRole } from "@/types/school";

export default function PortalLayoutClient({ children }: { children: React.ReactNode }) {
  const role = useAuthStore((state) => state.user?.roles?.[0]) as UserRole | undefined;
  return (
    <DashboardLayout navigation={getNavigationByRole(role ?? "Guest")}>
      {children}
    </DashboardLayout>
  );
}
