"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { studentNavigation } from "@/config/navigation-items";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout navigation={studentNavigation}>{children}</DashboardLayout>;
}
